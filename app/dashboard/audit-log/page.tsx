import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ChevronLeft, ClipboardList } from "lucide-react";

import { requireDashboardViewer } from "@/lib/auth/access";
import { auditActionLabel } from "@/lib/audit";
import { AUDIT_ACTIONS, getTenantAuditLogs, type AuditAction } from "@/services/audit";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Audit Log" };

function stringParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<AuditLogSkeleton />}>
      <AuditLogContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AuditLogContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const { tenant, user } = await requireDashboardViewer();
  const params = await searchParams;
  const rawAction = stringParam(params.action);
  const action = AUDIT_ACTIONS.includes(rawAction as AuditAction)
    ? (rawAction as AuditAction)
    : undefined;
  const actorId = stringParam(params.actorId) || undefined;
  const parsedPage = Number.parseInt(stringParam(params.page), 10);
  const page = Number.isFinite(parsedPage) ? parsedPage : 1;
  const result = await getTenantAuditLogs({ tenantId: tenant.id, viewerId: user.id, action, actorId, page });

  function href(nextPage: number) {
    const query = new URLSearchParams();
    if (action) query.set("action", action);
    if (actorId) query.set("actorId", actorId);
    if (nextPage > 1) query.set("page", String(nextPage));
    const queryString = query.toString();
    return `/dashboard/audit-log${queryString ? `?${queryString}` : ""}`;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-lichen-gray hover:text-deep-teal">
        <ChevronLeft className="size-4" /> Kembali ke dashboard
      </Link>
      <div>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-sage-glow text-deep-teal"><ClipboardList className="size-5" /></span>
          <div><h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Audit Log</h1><p className="mt-1 text-sm text-lichen-gray">Riwayat perubahan dan aktivitas penting di workspace ini.</p></div>
        </div>
      </div>
      <form className="flex flex-col gap-3 rounded-xl border border-line bg-paper-white p-4 shadow-paper sm:flex-row">
        <select name="action" defaultValue={action ?? ""} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm text-forest-ink sm:flex-1">
          <option value="">Semua aktivitas</option>
          {AUDIT_ACTIONS.map((item) => <option key={item} value={item}>{auditActionLabel(item)}</option>)}
        </select>
        <select name="actorId" defaultValue={actorId ?? ""} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm text-forest-ink sm:flex-1">
          <option value="">Semua pelaku</option>
          {result.actors.map((actor) => <option key={actor.id} value={actor.id}>{actor.name}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal">Terapkan filter</button>
      </form>
      <section className="overflow-hidden rounded-xl bg-paper-white shadow-paper">
        {result.logs.length === 0 ? <div className="px-6 py-14 text-center text-sm text-lichen-gray">Belum ada aktivitas yang sesuai filter.</div> : <div className="divide-y divide-line/60">{result.logs.map((log) => <div key={log.id} className="flex items-start gap-4 px-5 py-4 sm:px-6"><span className="mt-2 size-2 shrink-0 rounded-full bg-deep-teal" /><div className="min-w-0 flex-1"><p className="text-sm text-forest-ink"><span className="font-medium">{log.actor?.name ?? log.actorEmail ?? "Sistem"}</span>{" "}{auditActionLabel(log.action)}</p><p className="mt-1 text-xs text-lichen-gray">{log.entityType}{log.entityId ? ` · ${log.entityId}` : ""} · {formatDateTime(log.createdAt.toISOString())}</p></div></div>)}</div>}
      </section>
      <div className="flex items-center justify-between text-sm text-lichen-gray"><span>{result.total} aktivitas</span><div className="flex gap-2">{result.page > 1 ? <Link href={href(result.page - 1)} className="rounded-lg border border-line px-3 py-2 hover:bg-parchment">Sebelumnya</Link> : null}{result.page < result.totalPages ? <Link href={href(result.page + 1)} className="rounded-lg border border-line px-3 py-2 hover:bg-parchment">Berikutnya</Link> : null}</div></div>
    </div>
  );
}

function AuditLogSkeleton() {
  return <div className="mx-auto max-w-5xl space-y-6"><div className="h-10 w-48 animate-pulse rounded-lg bg-paper-white/70" /><div className="h-20 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-96 animate-pulse rounded-xl bg-paper-white/70" /></div>;
}
