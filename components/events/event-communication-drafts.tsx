"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteEventCommunicationDraftAction, queueEventCommunicationDraftAction } from "@/actions/event-communication";

type Campaign = {
  id: string;
  name: string;
  subject: string;
  bodyText: string | null;
  audience: unknown;
  status: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  recipients: { id: string; name: string | null; email: string; status: string; attempts: number; error: string | null; sentAt: Date | null }[];
  job: { status: string; attempts: number; lastError: string | null; result: unknown; scheduledAt: Date; completedAt: Date | null; createdAt: Date } | null;
};

const CAMPAIGN_STATUS_LABELS: Record<string, string> = { DRAFT: "Draft", QUEUED: "Dalam antrean", RUNNING: "Diproses", COMPLETED: "Selesai", PARTIALLY_FAILED: "Sebagian gagal", FAILED: "Gagal", CANCELLED: "Dibatalkan" };
const JOB_STATUS_LABELS: Record<string, string> = { QUEUED: "Menunggu worker", RUNNING: "Worker memproses", SUCCEEDED: "Worker selesai", FAILED: "Worker gagal", CANCELLED: "Dibatalkan", DEAD_LETTER: "Perlu perhatian" };

export function EventCommunicationDrafts({ eventId, campaigns }: { eventId: string; campaigns: Campaign[] }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(campaignId: string) {
    if (!window.confirm("Hapus draft ini beserta daftar penerimanya?")) return;
    const result = await deleteEventCommunicationDraftAction({ eventId, campaignId });
    if (!result.success) return setError(result.error);
    setError(null);
    router.refresh();
  }

  async function queue(campaignId: string) {
    if (!window.confirm("Konfirmasi draft ini untuk masuk antrean pengiriman? Email belum akan dikirim sampai worker diaktifkan.")) return;
    const result = await queueEventCommunicationDraftAction({ eventId, campaignId });
    if (!result.success) return setError(result.error);
    setError(null);
    router.refresh();
  }

  return <section className="rounded-xl border border-line bg-paper-white p-5"><h2 className="font-medium text-forest-ink">Kampanye komunikasi</h2><p className="mt-1 text-xs text-lichen-gray">Status antrean dan hasil worker bersifat read-only. Pengiriman tetap dinonaktifkan sampai provider disiapkan.</p>{error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}{campaigns.length ? <ul className="mt-3 divide-y divide-line">{campaigns.map((campaign) => <li key={campaign.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{campaign.name}</p><p className="text-xs text-lichen-gray">{campaign.subject} · {campaign.totalRecipients} penerima · {CAMPAIGN_STATUS_LABELS[campaign.status] ?? campaign.status}</p>{campaign.status !== "DRAFT" ? <p className="mt-1 text-xs text-lichen-gray">Terkirim {campaign.sentCount} · Gagal {campaign.failedCount}{campaign.job ? ` · Job: ${JOB_STATUS_LABELS[campaign.job.status] ?? campaign.job.status}` : " · Job belum ditemukan"}</p> : null}</div><div className="flex flex-wrap gap-3"><button type="button" onClick={() => setExpanded((current) => current === campaign.id ? null : campaign.id)} className="text-sm font-medium text-deep-teal underline underline-offset-2">{expanded === campaign.id ? "Tutup detail" : "Lihat detail"}</button>{campaign.status === "DRAFT" ? <><button type="button" onClick={() => queue(campaign.id)} className="text-sm font-medium text-forest-ink underline underline-offset-2">Konfirmasi antrean</button><button type="button" onClick={() => remove(campaign.id)} className="text-sm text-destructive underline underline-offset-2">Hapus</button></> : null}</div></div>{expanded === campaign.id ? <div className="mt-3 space-y-3 rounded-lg border border-line bg-parchment/40 p-4"><p className="font-medium">{campaign.subject}</p><p className="whitespace-pre-wrap text-sm">{campaign.bodyText}</p>{campaign.job?.lastError ? <p role="alert" className="text-sm text-destructive">Worker: {campaign.job.lastError}</p> : null}<div><p className="text-sm font-medium">Penerima ({campaign.recipients.length})</p><ul className="mt-1 max-h-48 overflow-auto text-sm text-lichen-gray">{campaign.recipients.map((recipient) => <li key={recipient.id}>{recipient.name ? `${recipient.name} · ` : ""}{recipient.email} · {recipient.status}{recipient.attempts ? ` · ${recipient.attempts} percobaan` : ""}{recipient.error ? ` · ${recipient.error}` : ""}</li>)}</ul></div></div> : null}</li>)}</ul> : <p className="mt-3 text-sm text-lichen-gray">Belum ada draft komunikasi.</p>}</section>;
}
