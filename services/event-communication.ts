import "server-only";

import { assertTenantRole, EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import type { CampaignType, RegistrationStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const AUDIENCE_STATUSES = ["CONFIRMED", "PENDING_APPROVAL", "WAITLISTED"] as const satisfies readonly RegistrationStatus[];
type AudienceStatus = (typeof AUDIENCE_STATUSES)[number];

export type CreateEventCommunicationInput = {
  eventId: string;
  name: string;
  subject: string;
  body: string;
  statuses: RegistrationStatus[];
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

export async function createEventCommunicationDraft(input: CreateEventCommunicationInput, userId: string) {
  const event = await prisma.event.findFirst({
    where: { id: input.eventId, deletedAt: null },
    select: { id: true, tenantId: true, title: true },
  });
  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  await assertTenantRole(prisma, { tenantId: event.tenantId, userId, roles: EVENT_MANAGER_ROLES });

  const statuses = [...new Set(input.statuses)].filter((status): status is AudienceStatus => AUDIENCE_STATUSES.includes(status as AudienceStatus));
  if (!statuses.length) throw new AppError("VALIDATION", "Pilih minimal satu status peserta.");

  const registrations = await prisma.registration.findMany({
    where: { eventId: event.id, tenantId: event.tenantId, status: { in: statuses } },
    select: { id: true, userId: true, attendeeName: true, attendeeEmail: true },
    orderBy: { createdAt: "asc" },
  });
  const recipients = [...new Map(registrations.map((item) => [item.attendeeEmail.toLowerCase(), item])).values()];
  if (!recipients.length) throw new AppError("VALIDATION", "Tidak ada peserta yang sesuai dengan filter.");

  const campaign = await prisma.emailCampaign.create({
    data: {
      tenantId: event.tenantId,
      eventId: event.id,
      type: "CUSTOM" satisfies CampaignType,
      status: "DRAFT",
      name: input.name.trim(),
      subject: input.subject.trim(),
      bodyText: input.body.trim(),
      bodyHtml: `<p>${escapeHtml(input.body.trim()).replace(/\n/g, "</p><p>")}</p>`,
      audience: { statuses },
      totalRecipients: recipients.length,
      createdById: userId,
      recipients: {
        create: recipients.map((recipient) => ({
          tenantId: event.tenantId,
          registrationId: recipient.id,
          userId: recipient.userId,
          email: recipient.attendeeEmail.toLowerCase(),
          name: recipient.attendeeName,
        })),
      },
    },
    select: { id: true, name: true, subject: true, status: true, totalRecipients: true, createdAt: true },
  });

  return { event, campaign };
}

export async function listEventCommunicationDrafts(eventId: string, userId: string) {
  const event = await prisma.event.findFirst({ where: { id: eventId, deletedAt: null }, select: { id: true, tenantId: true, title: true } });
  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  await assertTenantRole(prisma, { tenantId: event.tenantId, userId, roles: EVENT_MANAGER_ROLES });
  const campaigns = await prisma.emailCampaign.findMany({
      where: { eventId: event.id, tenantId: event.tenantId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, name: true, subject: true, bodyText: true, audience: true,
        status: true, totalRecipients: true, sentCount: true, failedCount: true, createdAt: true,
        recipients: { select: { id: true, name: true, email: true, status: true, attempts: true, error: true, sentAt: true }, orderBy: { createdAt: "asc" } },
      },
    });
  const jobs = await prisma.backgroundJob.findMany({
    where: { tenantId: event.tenantId, type: "EMAIL_CAMPAIGN" },
    orderBy: { createdAt: "desc" },
    select: { status: true, attempts: true, lastError: true, result: true, scheduledAt: true, completedAt: true, createdAt: true, payload: true },
  });
  return {
    event,
    campaigns: campaigns.map((campaign) => ({
      ...campaign,
      job: jobs.find((job) => (job.payload as { campaignId?: unknown }).campaignId === campaign.id) ?? null,
    })),
  };
}

export async function deleteEventCommunicationDraft(eventId: string, campaignId: string, userId: string) {
  const event = await prisma.event.findFirst({ where: { id: eventId, deletedAt: null }, select: { id: true, tenantId: true } });
  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  await assertTenantRole(prisma, { tenantId: event.tenantId, userId, roles: EVENT_MANAGER_ROLES });

  const deleted = await prisma.emailCampaign.deleteMany({
    where: { id: campaignId, eventId: event.id, tenantId: event.tenantId, status: "DRAFT" },
  });
  if (!deleted.count) throw new AppError("NOT_FOUND", "Draft tidak ditemukan atau sudah tidak dapat dihapus.");
}

/** Queues a reviewed draft for a future worker; this does not contact an email provider. */
export async function queueEventCommunicationDraft(eventId: string, campaignId: string, userId: string) {
  const event = await prisma.event.findFirst({ where: { id: eventId, deletedAt: null }, select: { id: true, tenantId: true } });
  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  await assertTenantRole(prisma, { tenantId: event.tenantId, userId, roles: EVENT_MANAGER_ROLES });

  return prisma.$transaction(async (tx) => {
    const campaign = await tx.emailCampaign.findFirst({
      where: { id: campaignId, eventId: event.id, tenantId: event.tenantId },
      select: { id: true, status: true, totalRecipients: true },
    });
    if (!campaign) throw new AppError("NOT_FOUND", "Draft komunikasi tidak ditemukan.");
    if (campaign.status !== "DRAFT") throw new AppError("CONFLICT", "Draft ini sudah diajukan atau tidak dapat diajukan ulang.");
    if (!campaign.totalRecipients) throw new AppError("VALIDATION", "Draft tidak memiliki penerima.");

    const updated = await tx.emailCampaign.updateMany({
      where: { id: campaign.id, tenantId: event.tenantId, status: "DRAFT" },
      data: { status: "QUEUED" },
    });
    if (updated.count !== 1) throw new AppError("CONFLICT", "Status draft berubah. Muat ulang halaman lalu coba lagi.");

    try {
      await tx.backgroundJob.create({
        data: {
          tenantId: event.tenantId,
          type: "EMAIL_CAMPAIGN",
          status: "QUEUED",
          payload: { campaignId: campaign.id, eventId: event.id },
          idempotencyKey: `email-campaign:${campaign.id}`,
        },
      });
    } catch {
      throw new AppError("CONFLICT", "Draft sudah masuk antrean atau gagal membuat antrean.");
    }

    return { campaignId: campaign.id };
  });
}
