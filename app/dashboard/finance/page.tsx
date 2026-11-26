import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowDownToLine, CircleDollarSign, Clock3, ReceiptText, RotateCcw } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canViewFinance } from "@/lib/auth/authorize";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { getFinanceEvents, getFinanceOverview, getFinanceTransactions, type FinanceTransaction } from "@/services/finance";
import type { PaymentStatus } from "@/lib/generated/prisma/enums";

export const metadata: Metadata = { title: "Keuangan" };

const STATUS_LABELS: Record<PaymentStatus, string> = {
  NOT_REQUIRED: "Tidak diperlukan", PENDING: "Menunggu", PAID: "Lunas", FAILED: "Gagal",
  EXPIRED: "Kedaluwarsa", REFUNDED: "Dikembalikan", PARTIALLY_REFUNDED: "Sebagian dikembalikan", CHALLENGE: "Perlu ditinjau",
};
const STATUS_TONE: Record<PaymentStatus, string> = {
  NOT_REQUIRED: "bg-slate-100 text-slate-600", PENDING: "bg-buttercream text-saffron", PAID: "bg-mint-surface text-deep-teal", FAILED: "bg-blush-surface text-plum",
  EXPIRED: "bg-slate-100 text-slate-600", REFUNDED: "bg-lavender-surface text-iris", PARTIALLY_REFUNDED: "bg-lavender-surface text-iris", CHALLENGE: "bg-buttercream text-saffron",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
function one(value: string | string[] | undefined): string { return Array.isArray(value) ? value[0] ?? "" : value ?? ""; }
function validStatus(value: string): PaymentStatus | undefined {
  return ["PENDING", "PAID", "FAILED", "EXPIRED", "REFUNDED", "PARTIALLY_REFUNDED", "CHALLENGE"].includes(value) ? value as PaymentStatus : undefined;
}

export default function FinancePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<FinanceSkeleton />}>
      <FinanceContent searchParams={searchParams} />
    </Suspense>
  );
}

async function FinanceContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const { tenant, user } = await requireDashboardViewer();
  if (!canViewFinance(tenant.role)) {
    return <div className="mx-auto max-w-2xl rounded-xl border border-line bg-paper-white p-8 text-center shadow-paper"><h1 className="font-heading text-2xl font-medium text-forest-ink">Akses keuangan terbatas</h1><p className="mt-2 text-sm text-lichen-gray">Halaman ini hanya tersedia untuk Owner, Admin, dan Finance workspace.</p><Link href="/dashboard" className="mt-5 inline-flex rounded-lg bg-forest-ink px-4 py-2 text-sm font-medium text-white">Kembali ke beranda</Link></div>;
  }
  const params = await searchParams;
  const filters = { eventId: one(params.event), status: validStatus(one(params.status)), query: one(params.q), from: one(params.from), to: one(params.to), page: Math.max(1, Number(one(params.page)) || 1) };
  const [overview, transactions, events] = await Promise.all([
    getFinanceOverview({ tenantId: tenant.id, userId: user.id }),
    getFinanceTransactions({ tenantId: tenant.id, userId: user.id, filters }),
    getFinanceEvents({ tenantId: tenant.id, userId: user.id }),
  ]);
  const currency = overview.primaryCurrency;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold tracking-[0.14em] text-deep-teal uppercase">Finance workspace</p><h1 className="mt-2 font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Keuangan</h1><p className="mt-1 text-sm text-lichen-gray">Pantau pembayaran peserta dan pendapatan event di workspace ini.</p></div>
        <span className="rounded-full bg-buttercream px-3 py-1.5 text-xs font-medium text-saffron">Data pembayaran event</span>
      </header>
      {overview.hasMultipleCurrencies ? <p className="rounded-lg border border-saffron/20 bg-buttercream px-4 py-3 text-sm text-saffron">Workspace menggunakan beberapa mata uang. Ringkasan nominal ditampilkan dalam mata uang dengan pendapatan terbesar: {currency}.</p> : null}

      <div className="flex flex-wrap gap-2"><Link href="/dashboard/finance/expenses" className="rounded-lg border border-line bg-paper-white px-3 py-2 text-xs font-medium text-forest-ink hover:bg-parchment">Pengeluaran event</Link><Link href="/dashboard/finance/reports" className="rounded-lg border border-line bg-paper-white px-3 py-2 text-xs font-medium text-forest-ink hover:bg-parchment">Laporan</Link><Link href="/dashboard/finance/reconciliation" className="rounded-lg border border-line bg-paper-white px-3 py-2 text-xs font-medium text-forest-ink hover:bg-parchment">Rekonsiliasi</Link></div>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan keuangan">
        <Metric label="Pendapatan kotor" value={formatCurrency(String(overview.totals.paid), currency)} detail={`${overview.counts.paid} pembayaran lunas`} icon={<CircleDollarSign className="size-4" />} />
        <Metric label="Menunggu" value={formatCurrency(String(overview.totals.pending), currency)} detail={`${overview.counts.pending} transaksi perlu dipantau`} icon={<Clock3 className="size-4" />} />
        <Metric label="Refund" value={formatCurrency(String(overview.totals.refunded), currency)} detail={`${overview.counts.refunded} transaksi dikembalikan`} icon={<RotateCcw className="size-4" />} />
        <Metric label="Pendapatan bersih" value={formatCurrency(String(overview.totals.net), currency)} detail={`setelah biaya ${formatCurrency(String(overview.totals.fees), currency)}`} icon={<ArrowDownToLine className="size-4" />} />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
        <Card><CardHeader className="border-b"><CardTitle>Pendapatan per event</CardTitle><CardDescription>Event dengan pembayaran lunas terbanyak.</CardDescription></CardHeader><CardContent className="p-0">{overview.byEvent.length ? <div className="divide-y divide-line/60">{overview.byEvent.slice(0, 6).map((event) => <div key={`${event.eventId}-${event.currency}`} className="flex items-center gap-3 px-5 py-4"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-forest-ink">{event.title}</p><p className="mt-1 text-xs text-lichen-gray">{event.count} pembayaran lunas</p></div><p className="text-sm font-semibold text-deep-teal">{formatCurrency(String(event.paid), event.currency)}</p></div>)}</div> : <p className="px-5 py-8 text-sm text-lichen-gray">Belum ada pembayaran lunas.</p>}<div className="border-t border-line px-5 py-3"><Link href="/dashboard/finance/reports" className="text-xs font-medium text-deep-teal hover:underline">Buka laporan per event →</Link></div></CardContent></Card>
        <Card><CardHeader className="border-b"><CardTitle>Transaksi terbaru</CardTitle><CardDescription>{transactions.total} transaksi ditemukan.</CardDescription></CardHeader><CardContent className="p-0"><TransactionTable items={transactions.items} /></CardContent></Card>
      </div>

        <Card><CardHeader className="border-b"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle>Semua transaksi</CardTitle><CardDescription>Gunakan filter untuk meninjau pembayaran berdasarkan event, status, atau periode.</CardDescription></div><div className="flex gap-3 text-xs"><Link href="/dashboard/finance/reconciliation" className="font-medium text-deep-teal hover:underline">Rekonsiliasi</Link><Link href="/dashboard/finance/reports" className="font-medium text-deep-teal hover:underline">Laporan</Link></div></div></CardHeader><CardContent className="p-5"><form className="grid gap-3 md:grid-cols-2 xl:grid-cols-5" method="get"><input name="q" defaultValue={filters.query} placeholder="Cari peserta, email, order ID" className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal" /><select name="event" defaultValue={filters.eventId} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal"><option value="">Semua event</option>{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select><select name="status" defaultValue={filters.status ?? ""} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal"><option value="">Semua status</option>{Object.entries(STATUS_LABELS).filter(([status]) => status !== "NOT_REQUIRED").map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select><input type="date" name="from" defaultValue={filters.from} aria-label="Dari tanggal" className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal" /><input type="date" name="to" defaultValue={filters.to} aria-label="Sampai tanggal" className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal" /><div className="flex gap-2 md:col-span-2 xl:col-span-5"><button className="inline-flex h-10 items-center gap-2 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal" type="submit"><ReceiptText className="size-4" />Terapkan filter</button><Link href="/dashboard/finance" className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm text-lichen-gray hover:bg-parchment">Reset</Link></div></form></CardContent><CardContent className="border-t border-line p-0"><TransactionTable items={transactions.items} /><Pagination page={transactions.page} pageCount={transactions.pageCount} filters={filters} /></CardContent></Card>
    </div>
  );
}

function FinanceSkeleton() {
  return <div className="mx-auto max-w-6xl space-y-6"><div className="h-16 w-72 animate-pulse rounded-lg bg-paper-white/70" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><div className="h-28 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-28 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-28 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-28 animate-pulse rounded-xl bg-paper-white/70" /></div><div className="h-96 animate-pulse rounded-xl bg-paper-white/70" /></div>;
}

function Metric({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: ReactNode }) { return <Card><CardContent className="flex items-start justify-between gap-3 p-5"><div><p className="text-sm text-lichen-gray">{label}</p><p className="mt-2 font-heading text-xl font-medium text-forest-ink">{value}</p><p className="mt-1 text-xs text-lichen-gray">{detail}</p></div><span className="rounded-lg bg-mint-surface p-2 text-deep-teal">{icon}</span></CardContent></Card>; }

function TransactionTable({ items }: { items: FinanceTransaction[] }) {
  if (!items.length) return <p className="px-5 py-8 text-sm text-lichen-gray">Belum ada transaksi yang sesuai dengan filter.</p>;
  return <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead><tr className="border-b text-left text-xs tracking-[0.06em] text-lichen-gray uppercase"><th className="px-5 py-3">Peserta</th><th className="px-3 py-3">Event</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Nominal</th><th className="px-5 py-3 text-right">Waktu</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-b border-line/60 last:border-0"><td className="px-5 py-4"><p className="font-medium text-forest-ink">{item.attendee.name}</p><p className="mt-0.5 text-xs text-lichen-gray">{item.attendee.email} · {item.orderId}</p></td><td className="max-w-48 truncate px-3 py-4 text-lichen-gray">{item.event.title}</td><td className="px-3 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_TONE[item.status]}`}>{STATUS_LABELS[item.status]}</span></td><td className="px-3 py-4 font-medium text-forest-ink">{formatCurrency(String(item.amount), item.currency)}</td><td className="px-5 py-4 text-right text-xs text-lichen-gray">{formatDateTime(item.createdAt)}</td></tr>)}</tbody></table></div>;
}

function Pagination({ page, pageCount, filters }: { page: number; pageCount: number; filters: { eventId: string; status?: PaymentStatus; query: string; from: string; to: string } }) { if (pageCount <= 1) return null; const href = (next: number) => { const query = new URLSearchParams(); if (filters.query) query.set("q", filters.query); if (filters.eventId) query.set("event", filters.eventId); if (filters.status) query.set("status", filters.status); if (filters.from) query.set("from", filters.from); if (filters.to) query.set("to", filters.to); query.set("page", String(next)); return `/dashboard/finance?${query.toString()}`; }; return <div className="flex items-center justify-between border-t border-line px-5 py-4 text-sm"><span className="text-lichen-gray">Halaman {page} dari {pageCount}</span><div className="flex gap-2"><Link aria-disabled={page <= 1} className={`rounded-lg border border-line px-3 py-1.5 ${page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-parchment"}`} href={href(page - 1)}>Sebelumnya</Link><Link aria-disabled={page >= pageCount} className={`rounded-lg border border-line px-3 py-1.5 ${page >= pageCount ? "pointer-events-none opacity-40" : "hover:bg-parchment"}`} href={href(page + 1)}>Berikutnya</Link></div></div>; }
