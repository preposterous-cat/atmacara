import "server-only";

import { prisma } from "@/lib/prisma";
import { classifyProviderStatus } from "@/lib/email-worker-policy";

const MAX_JOBS_PER_RUN = 10;
const MAX_RECIPIENTS_PER_CAMPAIGN = 100;
const MAX_ATTEMPTS = 3;
const STALE_AFTER_MS = 15 * 60 * 1000;
type CampaignPayload = { campaignId?: unknown; eventId?: unknown };

/** Processes queued campaigns. Dry-run remains the default and never calls a provider. */
export async function processEmailCampaignJobs() {
  await recoverStaleJobs();
  const jobs = await prisma.backgroundJob.findMany({
    where: { type: "EMAIL_CAMPAIGN", status: "QUEUED", scheduledAt: { lte: new Date() } },
    orderBy: [{ priority: "desc" }, { scheduledAt: "asc" }],
    take: MAX_JOBS_PER_RUN,
    select: { id: true },
  });
  const results = [];
  for (const job of jobs) results.push(await processEmailCampaignJob(job.id));
  return { processed: results.length, results };
}

async function recoverStaleJobs() {
  const cutoff = new Date(Date.now() - STALE_AFTER_MS);
  await prisma.backgroundJob.updateMany({
    where: { type: "EMAIL_CAMPAIGN", status: "RUNNING", startedAt: { lt: cutoff }, attempts: { lt: MAX_ATTEMPTS } },
    data: { status: "QUEUED", scheduledAt: new Date(), lastError: "Worker terhenti; job dikembalikan ke antrean." },
  });
  await prisma.backgroundJob.updateMany({
    where: { type: "EMAIL_CAMPAIGN", status: "RUNNING", startedAt: { lt: cutoff }, attempts: { gte: MAX_ATTEMPTS } },
    data: { status: "DEAD_LETTER", completedAt: new Date(), lastError: "Batas percobaan worker tercapai setelah job stale." },
  });
}

async function processEmailCampaignJob(jobId: string) {
  const claimed = await prisma.backgroundJob.updateMany({
    where: { id: jobId, type: "EMAIL_CAMPAIGN", status: "QUEUED" },
    data: { status: "RUNNING", startedAt: new Date(), attempts: { increment: 1 } },
  });
  if (claimed.count !== 1) return { jobId, status: "SKIPPED", reason: "already_claimed" } as const;

  try {
    const job = await prisma.backgroundJob.findUniqueOrThrow({ where: { id: jobId }, select: { payload: true, attempts: true } });
    const payload = job.payload as CampaignPayload;
    const campaignId = typeof payload.campaignId === "string" ? payload.campaignId : null;
    if (!campaignId) throw new Error("Payload campaignId tidak valid.");
    const campaign = await prisma.emailCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true, tenantId: true, subject: true, bodyHtml: true, bodyText: true, fromName: true, fromEmail: true, replyTo: true, recipients: { where: { status: "PENDING" }, select: { id: true, email: true }, take: MAX_RECIPIENTS_PER_CAMPAIGN + 1 } },
    });
    if (!campaign) throw new Error("Campaign tidak ditemukan.");
    if (campaign.recipients.length > MAX_RECIPIENTS_PER_CAMPAIGN) throw new Error(`Campaign melebihi batas ${MAX_RECIPIENTS_PER_CAMPAIGN} penerima per run.`);
    const live = process.env.EVENT_COMMUNICATION_WORKER_MODE === "live";
    if (!live) {
      await finishJob(jobId, { dryRun: true, sent: 0, recipients: campaign.recipients.length, message: "Dry-run selesai; tidak ada email dikirim." });
      return { jobId, status: "SUCCEEDED", dryRun: true, recipients: campaign.recipients.length } as const;
    }
    if (job.attempts > MAX_ATTEMPTS) throw new Error("Batas percobaan worker tercapai.");
    if (!campaign.recipients.length) {
      await prisma.emailCampaign.update({ where: { id: campaign.id }, data: { status: "COMPLETED", completedAt: new Date() } });
      await finishJob(jobId, { dryRun: false, sent: 0 });
      return { jobId, status: "SUCCEEDED", dryRun: false, sent: 0 } as const;
    }
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = campaign.fromEmail?.trim() || process.env.EMAIL_FROM?.trim();
    if (!apiKey || !from) throw new Error("RESEND_API_KEY dan EMAIL_FROM wajib dikonfigurasi untuk mode live.");

    let sent = 0;
    let failed = 0;
    for (const recipient of campaign.recipients) {
      const result = await sendRecipient({ campaignId: campaign.id, apiKey, from, fromName: campaign.fromName, replyTo: campaign.replyTo, subject: campaign.subject, bodyHtml: campaign.bodyHtml, bodyText: campaign.bodyText, email: recipient.email });
      if (result.ok) {
        await prisma.emailRecipient.updateMany({ where: { id: recipient.id, status: "PENDING" }, data: { status: "SENT", sentAt: new Date(), attempts: { increment: result.attempts } } });
        sent += 1;
      } else {
        await prisma.emailRecipient.update({ where: { id: recipient.id }, data: { status: "FAILED", error: result.error, attempts: { increment: result.attempts } } });
        failed += 1;
      }
    }
    const status = failed ? (sent ? "PARTIALLY_FAILED" : "FAILED") : "COMPLETED";
    await prisma.emailCampaign.update({ where: { id: campaign.id }, data: { status, sentCount: { increment: sent }, failedCount: { increment: failed }, completedAt: new Date() } });
    await finishJob(jobId, { dryRun: false, sent, failed });
    return { jobId, status: "SUCCEEDED", dryRun: false, sent, failed } as const;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Pemrosesan campaign gagal.";
    const retry = await prisma.backgroundJob.findUnique({ where: { id: jobId }, select: { attempts: true } });
    if (retry && retry.attempts < MAX_ATTEMPTS) {
      await prisma.backgroundJob.update({ where: { id: jobId }, data: { status: "QUEUED", scheduledAt: new Date(Date.now() + retry.attempts * 60_000), lastError: message } });
      return { jobId, status: "RETRYING", error: message } as const;
    }
    await prisma.backgroundJob.update({ where: { id: jobId }, data: { status: "DEAD_LETTER", completedAt: new Date(), lastError: message, result: { message } } });
    return { jobId, status: "DEAD_LETTER", error: message } as const;
  }
}

async function sendRecipient(input: { campaignId: string; apiKey: string; from: string; fromName: string | null; replyTo: string | null; subject: string; bodyHtml: string; bodyText: string | null; email: string }) {
  let lastError = "Provider email tidak dapat dihubungi.";
  let attempts = 0;
  for (let attempt = 1; attempt <= 3; attempt += 1) try {
    attempts = attempt;
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${input.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `atmacara-campaign-recipient:${input.campaignId}:${input.email}` }, body: JSON.stringify({ from: input.fromName ? `${input.fromName} <${input.from}>` : input.from, to: [input.email], subject: input.subject, html: input.bodyHtml, text: input.bodyText ?? undefined, reply_to: input.replyTo ?? undefined }), cache: "no-store" });
    const classification = classifyProviderStatus(response.status);
    if (classification === "sent") return { ok: true as const, attempts: attempt };
    lastError = classification === "retryable" ? `Provider sementara tidak tersedia (${response.status}).` : `Provider menolak pengiriman (${response.status}).`;
    if (classification === "permanent") break;
  } catch {
    lastError = "Provider email tidak dapat dihubungi.";
  }
  return { ok: false as const, error: lastError, attempts };
}

async function finishJob(jobId: string, result: { [key: string]: string | number | boolean }) {
  await prisma.backgroundJob.update({ where: { id: jobId }, data: { status: "SUCCEEDED", completedAt: new Date(), result } });
}
