import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, CheckCircle2, Clock3, Wallet } from "lucide-react";

import { ExpenseManager } from "@/components/dashboard/expense-manager";
import { Card, CardContent } from "@/components/ui/card";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canViewFinance } from "@/lib/auth/authorize";
import { formatCurrency } from "@/lib/format";
import { getExpenseOverview } from "@/services/expenses";

export const metadata: Metadata = { title: "Pengeluaran Event" };

export default async function ExpensesPage() {
  await connection();
  const { tenant, user } = await requireDashboardViewer();
  if (!canViewFinance(tenant.role)) return <div className="rounded-lg border border-line bg-paper-white p-8 text-center"><h1 className="text-xl font-medium">Akses keuangan terbatas</h1><p className="mt-2 text-sm text-lichen-gray">Hubungi Finance atau Owner workspace.</p></div>;
  const overview = await getExpenseOverview({ tenantId: tenant.id, userId: user.id });
  const currency = overview.primaryCurrency;
  return <div className="mx-auto max-w-6xl space-y-6">
    <div><Link href="/dashboard/finance" className="inline-flex items-center gap-2 text-sm text-deep-teal hover:underline"><ArrowLeft className="size-4" />Kembali ke Keuangan</Link><p className="mt-3 text-xs font-semibold tracking-[0.14em] text-deep-teal uppercase">Finance workspace</p><h1 className="mt-2 font-heading text-3xl font-medium text-forest-ink">Pengeluaran event</h1><p className="mt-1 text-sm text-lichen-gray">Catat biaya event dan tinjau permintaan persetujuan.</p></div>
    <section className="grid gap-3 sm:grid-cols-3"><Summary icon={<Wallet className="size-4" />} label="Disetujui" value={formatCurrency(String(overview.approved), currency)} detail="Dihitung sebagai biaya event" /><Summary icon={<Clock3 className="size-4" />} label="Menunggu" value={formatCurrency(String(overview.pending), currency)} detail="Belum mengurangi pendapatan bersih" /><Summary icon={<CheckCircle2 className="size-4" />} label="Ditolak" value={overview.rejected.toLocaleString("id-ID")} detail="Permintaan ditolak" /></section>
    <Card><CardContent className="p-5"><p className="text-sm text-lichen-gray">Pemisahan tugas aktif: pembuat pengeluaran tidak dapat menyetujui pengajuannya sendiri. Finance, Owner, atau Admin lain dapat menyetujui atau menolak; penolakan memerlukan catatan.</p></CardContent></Card>
    <ExpenseManager initial={overview} tenantId={tenant.id} role={tenant.role} />
  </div>;
}

function Summary({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) { return <Card><CardContent className="flex items-start justify-between gap-3 p-5"><div><p className="text-sm text-lichen-gray">{label}</p><p className="mt-2 font-heading text-xl font-medium text-forest-ink">{value}</p><p className="mt-1 text-xs text-lichen-gray">{detail}</p></div><span className="rounded-lg bg-mint-surface p-2 text-deep-teal">{icon}</span></CardContent></Card>; }
