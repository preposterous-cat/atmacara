import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CalendarRange, CircleAlert, Pencil, Plus, Search } from "lucide-react";

import { listEventsAction } from "@/actions/event";
import { EventStatusBadge } from "@/components/events/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canManageEvents } from "@/lib/auth/authorize";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Semua Event" };
const PAGE_SIZE = 20;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<EventsListSkeleton />}><EventsContent searchParams={searchParams} /></Suspense>;
}

async function EventsContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const { tenant } = await requireDashboardViewer();
  const params = await searchParams;
  const search = typeof params.search === "string" ? params.search : "";
  const status = typeof params.status === "string" && params.status
    ? params.status as Parameters<typeof listEventsAction>[0]["status"]
    : undefined;
  const requestedPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const result = await listEventsAction({ tenantId: tenant.id, search, status, page, pageSize: PAGE_SIZE });
  const canCreate = canManageEvents(tenant.role);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Semua Event</h1>
          <p className="mt-1 text-sm text-lichen-gray">Kelola seluruh event di workspace Anda.</p>
        </div>
        {canCreate ? <Link href="/dashboard/events/new" className={buttonVariants({ size: "lg" })}><Plus className="size-4" />Buat Event</Link> : null}
      </div>

      <form className="flex flex-col gap-3 rounded-xl border border-line bg-paper-white p-4 shadow-paper sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mist" />
          <input name="search" defaultValue={search} placeholder="Cari judul atau slug event..." className="h-10 w-full rounded-lg border border-line bg-paper-white pl-9 pr-3 text-sm outline-none focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10" />
        </div>
        <select name="status" defaultValue={status ?? ""} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm">
          <option value="">Semua status</option><option value="DRAFT">Draft</option><option value="PUBLISHED">Dipublikasikan</option><option value="ONGOING">Berlangsung</option><option value="COMPLETED">Selesai</option><option value="CANCELLED">Dibatalkan</option>
        </select>
        <button type="submit" className="h-10 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal">Terapkan</button>
      </form>

      {!result.success ? <Alert variant="destructive"><CircleAlert className="size-4" /><AlertTitle>Gagal memuat event</AlertTitle><AlertDescription>{result.error}</AlertDescription></Alert> : (
        <Card>
          <CardHeader className="border-b"><CardTitle>Daftar event</CardTitle><CardDescription>{result.data.total === 0 ? "Belum ada event yang sesuai." : `${formatNumber(result.data.total)} event ditemukan.`}</CardDescription></CardHeader>
          <CardContent className="px-0">
            {result.data.items.length === 0 ? <EmptyEvents canCreate={canCreate} /> : <>
              <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm"><thead className="bg-parchment/50 text-left text-xs tracking-[0.06em] text-lichen-gray uppercase"><tr><th className="px-6 py-3 font-medium">Event</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Jadwal</th><th className="px-4 py-3 font-medium">Pendaftar</th><th className="px-6 py-3 text-right font-medium">Aksi</th></tr></thead><tbody>{result.data.items.map((event) => <tr key={event.id} className="border-t border-line/60 hover:bg-parchment/40"><td className="max-w-[24rem] px-6 py-4"><Link href={`/dashboard/events/${event.id}`} className="font-medium text-forest-ink hover:underline">{event.title}</Link><p className="truncate text-xs text-lichen-gray">/{event.slug}</p></td><td className="px-4 py-4"><EventStatusBadge status={event.status} /></td><td className="px-4 py-4 text-lichen-gray">{formatDateTime(event.startAt)}</td><td className="px-4 py-4">{formatNumber(event.registeredCount)}{event.quota === null ? "" : ` / ${formatNumber(event.quota)}`}</td><td className="px-6 py-4 text-right"><div className="flex justify-end gap-2"><Link href={`/dashboard/events/${event.id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>Detail</Link>{canCreate ? <Link href={`/dashboard/events/${event.id}/edit`} aria-label={`Edit ${event.title}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}><Pencil className="size-4" /></Link> : null}</div></td></tr>)}</tbody></table></div>
              <Pagination page={result.data.page} pageSize={result.data.pageSize} total={result.data.total} search={search} status={status} />
            </>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Pagination({ page, pageSize, total, search, status }: { page: number; pageSize: number; total: number; search: string; status?: string }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;
  const href = (target: number) => {
    const query = new URLSearchParams();
    if (search) query.set("search", search);
    if (status) query.set("status", status);
    query.set("page", String(target));
    return `/dashboard/events?${query.toString()}`;
  };
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return <div className="flex flex-col gap-3 border-t border-line px-6 py-4 text-sm sm:flex-row sm:items-center sm:justify-between"><p className="text-lichen-gray">Menampilkan {formatNumber(first)}–{formatNumber(last)} dari {formatNumber(total)} event</p><div className="flex gap-2"><Link aria-disabled={page <= 1} className={cn(buttonVariants({ variant: "outline", size: "sm" }), page <= 1 && "pointer-events-none opacity-40")} href={href(Math.max(1, page - 1))}>Sebelumnya</Link><span className="flex h-9 items-center px-2 text-xs text-lichen-gray">Halaman {page} dari {totalPages}</span><Link aria-disabled={page >= totalPages} className={cn(buttonVariants({ variant: "outline", size: "sm" }), page >= totalPages && "pointer-events-none opacity-40")} href={href(Math.min(totalPages, page + 1))}>Berikutnya</Link></div></div>;
}

function EmptyEvents({ canCreate }: { canCreate: boolean }) { return <div className="flex flex-col items-center gap-3 px-6 py-16 text-center"><span className="flex size-12 items-center justify-center rounded-full bg-sage-glow"><CalendarRange className="size-6 text-deep-forest" /></span><div><p className="font-medium text-forest-ink">Belum ada event</p><p className="text-sm text-lichen-gray">Event yang sesuai pencarian akan muncul di sini.</p></div>{canCreate ? <Link href="/dashboard/events/new" className={buttonVariants({ variant: "outline" })}><Plus className="size-4" />Buat Event</Link> : null}</div>; }
function EventsListSkeleton() { return <div className="mx-auto max-w-6xl space-y-6"><div className="h-16 w-64 animate-pulse rounded-lg bg-paper-white/70" /><div className="h-20 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-96 animate-pulse rounded-xl bg-paper-white/70" /></div>; }
