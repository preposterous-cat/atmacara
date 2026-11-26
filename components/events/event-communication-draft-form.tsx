"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createEventCommunicationDraftAction } from "@/actions/event-communication";
const STATUS_OPTIONS = [["CONFIRMED", "Terkonfirmasi"], ["PENDING_APPROVAL", "Menunggu persetujuan"], ["WAITLISTED", "Daftar tunggu"]] as const;
type AudienceStatus = (typeof STATUS_OPTIONS)[number][0];

export function EventCommunicationDraftForm({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [statuses, setStatuses] = useState<AudienceStatus[]>(["CONFIRMED"]);
  const [message, setMessage] = useState<string | null>(null);
  async function save() {
    const result = await createEventCommunicationDraftAction({ eventId, name, subject, body, statuses });
    if (!result.success) return setMessage(result.error);
    setMessage(`Draft tersimpan dengan ${result.data.campaign.totalRecipients} penerima. Tidak ada email yang dikirim.`);
    setName(""); setSubject(""); setBody(""); router.refresh();
  }
  return <div className="space-y-4 rounded-xl border border-line bg-paper-white p-5"><div><h2 className="font-medium text-forest-ink">Buat draft broadcast</h2><p className="mt-1 text-xs text-lichen-gray">Tahap ini hanya membuat draft dan snapshot penerima.</p></div><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama draft" className="h-10 w-full rounded-lg border border-line px-3 text-sm" /><input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subjek email" className="h-10 w-full rounded-lg border border-line px-3 text-sm" /><textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Isi pesan" rows={6} className="w-full rounded-lg border border-line px-3 py-2 text-sm" /><div className="space-y-2"><p className="text-sm font-medium">Penerima</p>{STATUS_OPTIONS.map(([value, label]) => <label key={value} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={statuses.includes(value)} onChange={(e) => setStatuses((current) => e.target.checked ? [...current, value] : current.filter((item) => item !== value))} />{label}</label>)}</div><section aria-label="Preview email" className="space-y-2 rounded-lg border border-line bg-parchment/40 p-4"><p className="text-xs font-medium uppercase tracking-wide text-lichen-gray">Preview</p><p className="font-medium text-forest-ink">{subject || "Subjek email"}</p><p className="whitespace-pre-wrap text-sm text-lichen-gray">{body || "Isi pesan akan tampil di sini."}</p></section>{message ? <p className="text-sm text-lichen-gray">{message}</p> : null}<button type="button" onClick={save} className="h-10 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white">Simpan draft</button></div>;
}
