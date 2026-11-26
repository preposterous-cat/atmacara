import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";

import { FinanceReportExport } from "@/components/dashboard/finance-report-export";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canViewFinance } from "@/lib/auth/authorize";
import { formatCurrency } from "@/lib/format";
import { getFinanceEvents, getFinanceReport } from "@/services/finance";

export const metadata: Metadata = { title: "Laporan Keuangan" };
type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? "";

export default async function FinanceReportsPage({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const { tenant, user } = await requireDashboardViewer();
  if (!canViewFinance(tenant.role)) return <Restricted />;
  const params = await searchParams;
  const eventId = one(params.event);
  const from = one(params.from);
  const to = one(params.to);
  const [report, events] = await Promise.all([
    getFinanceReport({ tenantId: tenant.id, userId: user.id, filters: { eventId, from, to } }),
    getFinanceEvents({ tenantId: tenant.id, userId: user.id }),
  ]);

  return <div className="mx-auto max-w-6xl space-y-6">
    <div><Link href="/dashboard/finance" className="inline-flex items-center gap-2 text-sm text-deep-teal hover:underline"><ArrowLeft className="size-4" />Kembali ke Keuangan</Link><h1 className="mt-3 font-heading text-3xl font-medium text-forest-ink">Laporan Keuangan</h1><p className="mt-1 text-sm text-lichen-gray">Rekap pembayaran peserta berdasarkan event dan periode. Data diringkas dalam satu mata uang agar total tetap sebanding.</p></div>
    <Card><CardHeader className="border-b"><CardTitle>Filter laporan</CardTitle><CardDescription>Pilih event dan periode tanggal transaksi.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4 p-5"><form method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><select name="event" defaultValue={eventId} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm"><option value="">Semua event</option>{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select><input type="date" name="from" defaultValue={from} aria-label="Dari tanggal" className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm" /><input type="date" name="to" defaultValue={to} aria-label="Sampai tanggal" className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm" /><button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-forest-ink hover:bg-parchment">Tampilkan laporan</button></form><div className="flex flex-wrap items-center gap-3 border-t border-line pt-4"><FinanceReportExport eventId={eventId} from={from} to={to} /><span className="text-xs text-lichen-gray">CSV mencakup pendapatan kotor, biaya provider, bersih, refund, dan pending.</span></div></CardContent></Card>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><Summary label="Pendapatan kotor" value={report.totals.gross} currency={report.currency} /><Summary label="Biaya provider" value={report.totals.fees} currency={report.currency} /><Summary label="Pengeluaran disetujui" value={report.totals.expenses} currency={report.currency} /><Summary label="Pendapatan bersih" value={report.totals.net} currency={report.currency} /><Summary label="Pembayaran lunas" value={report.totals.paidCount} isCount /></section>
    <Card><CardHeader className="border-b"><CardTitle>Rekap per event</CardTitle><CardDescription>{report.rows.length} event · mata uang {report.currency} · {report.from || report.to ? `${report.from || "awal"} — ${report.to || "hari ini"}` : "semua periode"}</CardDescription></CardHeader><CardContent className="p-0">{report.rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead><tr className="border-b text-left text-xs uppercase tracking-wide text-lichen-gray"><th className="px-5 py-3">Event</th><th className="px-3 py-3 text-right">Lunas</th><th className="px-3 py-3 text-right">Kotor</th><th className="px-3 py-3 text-right">Biaya</th><th className="px-3 py-3 text-right">Pengeluaran</th><th className="px-3 py-3 text-right">Bersih</th><th className="px-5 py-3 text-right">Pending / Refund</th></tr></thead><tbody>{report.rows.map((row) => <tr key={row.eventId} className="border-b border-line/60 last:border-0"><td className="px-5 py-4 font-medium text-forest-ink">{row.eventTitle}</td><td className="px-3 py-4 text-right">{row.paidCount}</td><td className="px-3 py-4 text-right">{formatCurrency(String(row.gross), row.currency)}</td><td className="px-3 py-4 text-right">{formatCurrency(String(row.fees), row.currency)}</td><td className="px-3 py-4 text-right">{formatCurrency(String(row.expenses), row.currency)}</td><td className="px-3 py-4 text-right font-semibold text-deep-teal">{formatCurrency(String(row.net), row.currency)}</td><td className="px-5 py-4 text-right text-xs text-lichen-gray">{formatCurrency(String(row.pending), row.currency)} / {formatCurrency(String(row.refunded), row.currency)}</td></tr>)}</tbody><tfoot><tr className="bg-parchment/60 font-semibold"><td className="px-5 py-4">Total</td><td className="px-3 py-4 text-right">{report.totals.paidCount}</td><td className="px-3 py-4 text-right">{formatCurrency(String(report.totals.gross), report.currency)}</td><td className="px-3 py-4 text-right">{formatCurrency(String(report.totals.fees), report.currency)}</td><td className="px-3 py-4 text-right">{formatCurrency(String(report.totals.expenses), report.currency)}</td><td className="px-3 py-4 text-right text-deep-teal">{formatCurrency(String(report.totals.net), report.currency)}</td><td className="px-5 py-4 text-right text-xs">{formatCurrency(String(report.totals.pending), report.currency)} / {formatCurrency(String(report.totals.refunded), report.currency)}</td></tr></tfoot></table></div> : <div className="px-6 py-12 text-center"><FileSpreadsheet className="mx-auto size-8 text-mist" /><p className="mt-3 text-sm font-medium text-forest-ink">Belum ada data laporan</p><p className="mt-1 text-xs text-lichen-gray">Coba ubah event atau rentang tanggal.</p></div>}</CardContent></Card>
  </div>;
}

function Summary({ label, value, currency, isCount = false }: { label: string; value: number; currency?: string; isCount?: boolean }) { return <Card><CardContent className="p-5"><p className="text-sm text-lichen-gray">{label}</p><p className="mt-2 font-heading text-xl font-medium text-forest-ink">{isCount ? value.toLocaleString("id-ID") : formatCurrency(String(value), currency)}</p></CardContent></Card>; }
function Restricted() { return <div className="mx-auto max-w-2xl rounded-xl border border-line bg-paper-white p-8 text-center"><h1 className="font-heading text-2xl font-medium text-forest-ink">Akses keuangan terbatas</h1><p className="mt-2 text-sm text-lichen-gray">Halaman ini hanya tersedia untuk Owner, Admin, dan Finance.</p><Link href="/dashboard/finance" className="mt-4 inline-flex text-sm font-medium text-deep-teal">Kembali ke ringkasan</Link></div>; }
