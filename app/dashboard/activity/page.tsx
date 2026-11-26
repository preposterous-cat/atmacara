import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Activity, ChevronLeft } from "lucide-react";

import { requireDashboardViewer } from "@/lib/auth/access";
import { getTenantActivity, type ActivityKind } from "@/services/activity";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Aktivitas" };

function getKind(value: string | string[] | undefined): ActivityKind | undefined {
  const kind = Array.isArray(value) ? value[0] : value;
  return kind === "event" || kind === "registration" || kind === "payment" ? kind : undefined;
}

export default function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Suspense fallback={<ActivitySkeleton />}><ActivityContent searchParams={searchParams} /></Suspense>;
}

async function ActivityContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const { tenant, user } = await requireDashboardViewer();
  const params = await searchParams;
  const kind = getKind(params.kind);
  const items = await getTenantActivity({ tenantId: tenant.id, userId: user.id, limit: 100, kind });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-lichen-gray hover:text-deep-teal"><ChevronLeft className="size-4" /> Kembali ke dashboard</Link>
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-sage-glow text-deep-teal"><Activity className="size-5" /></span>
        <div><h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Aktivitas</h1><p className="mt-1 text-sm text-lichen-gray">Aktivitas operasional terbaru di workspace ini.</p></div>
      </div>
      <form className="flex flex-col gap-3 rounded-xl border border-line bg-paper-white p-4 shadow-paper sm:flex-row sm:items-center">
        <label htmlFor="activity-kind" className="text-sm font-medium text-forest-ink">Tampilkan</label>
        <select id="activity-kind" name="kind" defaultValue={kind ?? ""} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm text-forest-ink sm:w-64"><option value="">Semua aktivitas</option><option value="event">Event dibuat</option><option value="registration">Pendaftaran</option><option value="payment">Pembayaran</option></select>
        <button type="submit" className="h-10 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal">Terapkan filter</button>
      </form>
      {items.length === 0 ? <div className="rounded-xl border border-dashed border-line bg-paper-white px-6 py-16 text-center"><p className="font-medium text-forest-ink">Belum ada aktivitas</p><p className="mt-1 text-sm text-lichen-gray">Aktivitas event, pendaftaran, dan pembayaran akan muncul di sini.</p></div> : <ActivityList items={items} />}
    </div>
  );
}

function ActivityList({ items }: { items: Awaited<ReturnType<typeof getTenantActivity>> }) {
  return <div className="overflow-hidden rounded-xl bg-paper-white shadow-paper"><div className="divide-y divide-line/60">{items.map((item) => <div key={item.id} className="flex items-start gap-3 px-5 py-4 sm:px-6">{item.avatarUrl ? <img src={item.avatarUrl} alt="" className="size-9 shrink-0 rounded-full object-cover" /> : <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sage-glow text-xs font-semibold text-deep-forest">{item.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span>}<div className="min-w-0 flex-1"><p className="text-sm text-forest-ink"><span className="font-medium">{item.name}</span>{" "}<span className="text-lichen-gray">{item.action}</span></p><p className="mt-1 text-xs text-stone">{formatDateTime(item.timestamp)}</p></div></div>)}</div><p className="border-t border-line px-5 py-3 text-xs text-lichen-gray sm:px-6">Menampilkan maksimal 100 aktivitas terbaru.</p></div>;
}

function ActivitySkeleton() {
  return <div className="mx-auto max-w-4xl space-y-6"><div className="h-10 w-48 animate-pulse rounded-lg bg-paper-white/70" /><div className="h-20 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-96 animate-pulse rounded-xl bg-paper-white/70" /></div>;
}
