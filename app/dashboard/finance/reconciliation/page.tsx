import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AlertCircle, ArrowLeft, CircleHelp, RefreshCw } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canViewFinance } from "@/lib/auth/authorize";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type { PaymentStatus } from "@/lib/generated/prisma/enums";
import { getReconciliationOverview } from "@/services/finance";

export const metadata: Metadata = { title: "Rekonsiliasi Pembayaran" };
const labels: Record<PaymentStatus, string> = { NOT_REQUIRED: "Tidak perlu", PENDING: "Menunggu", PAID: "Lunas", FAILED: "Gagal", EXPIRED: "Kedaluwarsa", REFUNDED: "Refund", PARTIALLY_REFUNDED: "Refund sebagian", CHALLENGE: "Perlu ditinjau" };

export default async function ReconciliationPage() {
  await connection();
  const { tenant, user } = await requireDashboardViewer();
  if (!canViewFinance(tenant.role)) return <div className="mx-auto max-w-2xl rounded-xl border border-line bg-paper-white p-8 text-center"><h1 className="font-heading text-2xl font-medium">Akses keuangan terbatas</h1><p className="mt-2 text-sm text-lichen-gray">Halaman ini hanya tersedia untuk Owner, Admin, dan Finance.</p><Link href="/dashboard/finance" className="mt-4 inline-flex text-sm font-medium text-deep-teal">Kembali ke ringkasan</Link></div>;
  const report = await getReconciliationOverview({ tenantId: tenant.id, userId: user.id });
  return <div className="mx-auto max-w-6xl space-y-6">
    <div><Link href="/dashboard/finance" className="inline-flex items-center gap-2 text-sm text-deep-teal hover:underline"><ArrowLeft className="size-4" />Kembali ke Keuangan</Link><h1 className="mt-3 font-heading text-3xl font-medium text-forest-ink">Rekonsiliasi Pembayaran</h1><p className="mt-1 text-sm text-lichen-gray">Tinjau transaksi yang belum lunas atau membutuhkan pemeriksaan.</p></div>
    <div className="flex gap-3 rounded-xl border border-saffron/20 bg-buttercream p-4 text-saffron"><CircleHelp className="mt-0.5 size-5 shrink-0" /><div><p className="text-sm font-semibold">Pencocokan dengan provider belum tersedia</p><p className="mt-1 text-xs leading-relaxed">Daftar ini membantu meninjau status yang tercatat di Atmacara. Belum ada impor laporan provider atau tindakan “sudah direkonsiliasi”, jadi halaman ini tidak menandai transaksi sebagai cocok secara otomatis.</p></div></div>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{report.byStatus.map(({ status, count, amount }) => <Card key={status}><CardContent className="p-5"><p className="text-sm text-lichen-gray">{labels[status]}</p><p className="mt-2 font-heading text-2xl font-medium text-forest-ink">{count.toLocaleString("id-ID")}</p><p className="mt-1 text-xs text-lichen-gray">Nominal tercatat: {formatCurrency(String(amount))}</p></CardContent></Card>)}</section>
    <Card><CardHeader className="border-b"><CardTitle>Perlu ditinjau</CardTitle><CardDescription>{report.total} transaksi berstatus pending, perlu ditinjau, gagal, atau kedaluwarsa · menampilkan maksimal 50 terbaru.</CardDescription></CardHeader><CardContent className="p-0">{report.items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead><tr className="border-b text-left text-xs uppercase tracking-wide text-lichen-gray"><th className="px-5 py-3">Transaksi / peserta</th><th className="px-3 py-3">Event</th><th className="px-3 py-3">Provider</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Nominal</th><th className="px-5 py-3 text-right">Diperbarui</th></tr></thead><tbody>{report.items.map((item) => <tr key={item.id} className="border-b border-line/60 last:border-0"><td className="px-5 py-4"><p className="font-medium text-forest-ink">{item.attendee.name}</p><p className="mt-0.5 text-xs text-lichen-gray">{item.orderId}</p><p className="mt-1 inline-flex items-center gap-1 text-[11px] text-saffron"><AlertCircle className="size-3" />{item.reason}</p></td><td className="max-w-44 truncate px-3 py-4 text-lichen-gray">{item.event.title}</td><td className="px-3 py-4 text-xs">{item.provider}{item.paymentMethod ? ` · ${item.paymentMethod}` : ""}</td><td className="px-3 py-4"><span className="rounded-full bg-buttercream px-2.5 py-1 text-xs font-medium text-saffron">{labels[item.status]}</span></td><td className="px-3 py-4 text-right font-medium">{formatCurrency(String(item.amount), item.currency)}</td><td className="px-5 py-4 text-right text-xs text-lichen-gray">{formatDateTime(item.createdAt)}</td></tr>)}</tbody></table></div> : <div className="px-6 py-12 text-center"><RefreshCw className="mx-auto size-8 text-mist" /><p className="mt-3 text-sm font-medium text-forest-ink">Tidak ada transaksi yang perlu ditinjau</p><p className="mt-1 text-xs text-lichen-gray">Belum ada transaksi pending, perlu ditinjau, gagal, atau kedaluwarsa.</p></div>}</CardContent></Card>
  </div>;
}
