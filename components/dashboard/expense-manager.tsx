"use client";

import { useState, type FormEvent } from "react";
import { Check, FileUp, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";

import { createExpenseAction, reviewExpenseAction } from "@/actions/expenses";
import { uploadExpenseReceiptAction } from "@/actions/storage";
import { Button } from "@/components/ui/button";
import { EXPENSE_CATEGORIES, type ExpenseInput } from "@/lib/expense-schema";
import type { getExpenseOverview } from "@/services/expenses";
import { formatCurrency, formatDate } from "@/lib/format";
import type { TenantRole } from "@/lib/generated/prisma/enums";

type Overview = Awaited<ReturnType<typeof getExpenseOverview>>;
const CATEGORY_LABELS: Record<(typeof EXPENSE_CATEGORIES)[number], string> = { VENUE: "Tempat", CATERING: "Konsumsi", PRODUCTION: "Produksi", MARKETING: "Pemasaran", TRANSPORT: "Transportasi", ACCOMMODATION: "Akomodasi", EQUIPMENT: "Peralatan", SPEAKER: "Narasumber", ADMINISTRATION: "Administrasi", OTHER: "Lainnya" };
const STATUS_LABELS = { PENDING: "Menunggu", APPROVED: "Disetujui", REJECTED: "Ditolak" } as const;

export function ExpenseManager({ initial, tenantId, role }: { initial: Overview; tenantId: string; role: TenantRole }) {
  const [items, setItems] = useState(initial.items);
  const [selectedEvent, setSelectedEvent] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = Object.fromEntries(form.entries()) as unknown as ExpenseInput;
    setBusy(true);
    try {
      const result = await createExpenseAction(input);
      if (!result.success) { toast.error(result.error); return; }
      if (receiptFile) {
        const upload = await uploadExpenseReceiptAction({ tenantId, expenseId: result.data.id, file: receiptFile });
        if (!upload.success) toast.error(`Pengeluaran tersimpan, tetapi bukti gagal diunggah: ${upload.error}`);
        else toast.success("Pengeluaran dan bukti berhasil diajukan.");
      } else toast.success("Pengeluaran berhasil diajukan.");
      setDialogOpen(false);
      window.location.reload();
    } catch { toast.error("Pengeluaran belum dapat disimpan. Coba lagi."); }
    finally { setBusy(false); }
  }

  async function review(id: string, decision: "APPROVED" | "REJECTED") {
    const note = decision === "REJECTED" ? window.prompt("Catatan penolakan (wajib):") : "";
    if (decision === "REJECTED" && !note?.trim()) return;
    setBusy(true);
    try {
      const result = await reviewExpenseAction({ expenseId: id, decision, reviewNote: note ?? "" });
      if (!result.success) { toast.error(result.error); return; }
      setItems((current) => current.map((item) => item.id === id ? { ...item, status: decision, reviewNote: note || null } : item));
      toast.success(decision === "APPROVED" ? "Pengeluaran disetujui." : "Pengeluaran ditolak.");
      window.location.reload();
    } catch { toast.error("Status pengeluaran belum dapat diperbarui."); }
    finally { setBusy(false); }
  }

  const filtered = selectedEvent ? items.filter((item) => item.eventId === selectedEvent) : items;
  return <div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><label className="sr-only" htmlFor="expense-event-filter">Filter event</label><select id="expense-event-filter" value={selectedEvent} onChange={(event) => setSelectedEvent(event.target.value)} className="h-10 w-full rounded-lg border border-line bg-paper-white px-3 text-sm sm:max-w-xs"><option value="">Semua event</option>{initial.events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select><Button type="button" onClick={() => setDialogOpen(true)}><Plus className="size-4" />Catat pengeluaran</Button></div>
    <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[900px] text-sm"><thead><tr className="border-b bg-parchment/50 text-left text-xs uppercase tracking-wide text-lichen-gray"><th className="px-4 py-3">Pengeluaran</th><th className="px-3 py-3">Event</th><th className="px-3 py-3">Diajukan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Nominal</th><th className="px-4 py-3 text-right">Tindakan</th></tr></thead><tbody>{filtered.map((item) => { const canReview = item.status === "PENDING" && (role === "OWNER" || role === "ADMIN" || role === "FINANCE") && item.createdBy.name !== initial.currentUserName; return <tr key={item.id} className="border-b border-line/60 last:border-0"><td className="px-4 py-4"><p className="font-medium text-forest-ink">{item.description}</p><p className="mt-0.5 text-xs text-lichen-gray">{CATEGORY_LABELS[item.category]} · {formatDate(item.incurredAt)}</p>{item.reviewNote ? <p className="mt-1 text-xs text-plum">Catatan: {item.reviewNote}</p> : null}{item.receiptUrl ? <a href={item.receiptUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-medium text-deep-teal underline">Lihat bukti</a> : null}</td><td className="max-w-44 truncate px-3 py-4 text-lichen-gray">{item.event.title}</td><td className="px-3 py-4 text-xs text-lichen-gray">{item.createdBy.name}{item.createdBy.name === initial.currentUserName ? " (Anda)" : ""}</td><td className="px-3 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.status === "APPROVED" ? "bg-mint-surface text-deep-teal" : item.status === "REJECTED" ? "bg-blush-surface text-plum" : "bg-buttercream text-saffron"}`}>{STATUS_LABELS[item.status]}</span></td><td className="px-3 py-4 text-right font-medium">{formatCurrency(String(item.amount), item.currency)}</td><td className="px-4 py-4 text-right">{canReview ? <div className="inline-flex gap-1"><button type="button" disabled={busy} onClick={() => void review(item.id, "APPROVED")} aria-label="Setujui pengeluaran" className="rounded-md p-2 text-deep-teal hover:bg-mint-surface disabled:opacity-40"><Check className="size-4" /></button><button type="button" disabled={busy} onClick={() => void review(item.id, "REJECTED")} aria-label="Tolak pengeluaran" className="rounded-md p-2 text-plum hover:bg-blush-surface disabled:opacity-40"><X className="size-4" /></button></div> : <span className="text-xs text-lichen-gray">{item.status === "PENDING" && item.createdBy.name === initial.currentUserName ? "Pengaju" : "—"}</span>}</td></tr>; })}{!filtered.length ? <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-lichen-gray">Belum ada pengeluaran untuk filter ini.</td></tr> : null}</tbody></table></div>
    {dialogOpen ? <div role="presentation" className="fixed inset-0 z-50 flex items-center justify-center bg-forest-ink/40 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setDialogOpen(false); }}><div role="dialog" aria-modal="true" aria-labelledby="expense-dialog-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-paper-white shadow-paper"><div className="flex items-start justify-between border-b border-line px-5 py-4"><div><h2 id="expense-dialog-title" className="font-heading text-xl font-medium text-forest-ink">Catat pengeluaran</h2><p className="mt-1 text-xs text-lichen-gray">Pengeluaran baru menunggu persetujuan Finance/Owner/Admin.</p></div><button type="button" disabled={busy} onClick={() => setDialogOpen(false)} aria-label="Tutup" className="rounded-full p-2 hover:bg-parchment"><X className="size-4" /></button></div><form onSubmit={create} className="grid gap-4 p-5"><label className="grid gap-1.5 text-sm font-medium">Event<select name="eventId" required defaultValue="" className="h-10 rounded-lg border border-line px-3"><option value="" disabled>Pilih event</option>{initial.events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label><div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">Kategori<select name="category" defaultValue="VENUE" className="h-10 rounded-lg border border-line px-3">{EXPENSE_CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium">Tanggal<select aria-label="Mata uang" name="currency" defaultValue="IDR" className="hidden"><option value="IDR">IDR</option></select><input required type="date" name="incurredAt" defaultValue={new Date().toISOString().slice(0, 10)} className="h-10 rounded-lg border border-line px-3" /></label></div><label className="grid gap-1.5 text-sm font-medium">Deskripsi<input name="description" required minLength={3} maxLength={500} placeholder="Contoh: Sewa ruang acara" className="h-10 rounded-lg border border-line px-3" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">Nominal<input name="amount" type="number" required min="0.01" step="0.01" placeholder="0" className="h-10 rounded-lg border border-line px-3" /></label><label className="grid gap-1.5 text-sm font-medium">Bukti (opsional)<span className="flex h-10 items-center gap-2 rounded-lg border border-line px-3 text-xs text-lichen-gray"><FileUp className="size-4" /><input type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(event) => setReceiptFile(event.target.files?.[0] ?? null)} className="min-w-0 text-xs" /></span></label></div><p className="-mt-2 text-[11px] text-lichen-gray">Bukti berupa PDF/JPG/PNG, maksimal 5 MB. Mata uang pengeluaran saat ini IDR.</p><div className="flex justify-end gap-2 border-t border-line pt-4"><Button type="button" variant="outline" disabled={busy} onClick={() => setDialogOpen(false)}>Batal</Button><Button type="submit" disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : null}Ajukan pengeluaran</Button></div></form></div></div> : null}
  </div>;
}
