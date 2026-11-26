import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Users } from "lucide-react";

import { ParticipantCancelButton } from "@/components/events/participant-cancel-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCurrentUser } from "@/lib/auth/session";
import { formatDateTime, formatNumber } from "@/lib/format";
import { getEventParticipants, REGISTRATION_STATUS_LABELS } from "@/services/participants";
import type { RegistrationStatus } from "@/lib/generated/prisma/enums";

export const metadata: Metadata = { title: "Peserta Event" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ParticipantsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  await connection();
  const { id } = await params;
  const query = await searchParams;
  const search = typeof query.search === "string" ? query.search : "";
  const status = Object.keys(REGISTRATION_STATUS_LABELS).includes(String(query.status))
    ? (query.status as RegistrationStatus)
    : undefined;
  const page = Math.max(1, Number(query.page) || 1);
  const user = await requireCurrentUser();
  const result = await getEventParticipants(id, user.id, { search, status, page });
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    params.set("page", String(target));
    return `/dashboard/events/${id}/participants?${params.toString()}`;
  };
  const first = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const last = Math.min(result.page * result.pageSize, result.total);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href={`/dashboard/events/${id}`} className="text-sm text-deep-teal hover:underline">Kembali ke detail event</Link>
          <h1 className="mt-2 font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Peserta</h1>
          <p className="mt-1 text-sm text-lichen-gray">{result.event.title}</p>
        </div>
        <Link href={`/dashboard/events/${id}`} className={buttonVariants({ variant: "outline" })}>Detail event</Link>
      </div>

      <section className="grid gap-3 sm:grid-cols-4">
        {(["CONFIRMED", "PENDING_APPROVAL", "WAITLISTED", "CANCELLED"] as RegistrationStatus[]).map((key) => (
          <Card key={key} size="sm"><CardContent className="pt-4"><p className="text-xs text-lichen-gray">{REGISTRATION_STATUS_LABELS[key]}</p><p className="mt-1 text-2xl font-semibold text-forest-ink">{formatNumber(result.totals[key])}</p></CardContent></Card>
        ))}
      </section>

      <Card>
        <CardHeader className="border-b"><CardTitle>Daftar peserta</CardTitle><CardDescription>{formatNumber(result.total)} peserta sesuai filter.</CardDescription></CardHeader>
        <CardContent className="px-0">
          <form className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row">
            <input name="search" defaultValue={search} placeholder="Cari nama, email, atau kode tiket" className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-paper-white px-3 text-sm outline-none focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10" />
            <select name="status" defaultValue={status ?? ""} className="h-10 rounded-lg border border-line bg-paper-white px-3 text-sm"><option value="">Semua status</option>{Object.entries(REGISTRATION_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <button type="submit" className="h-10 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal">Terapkan</button>
          </form>
          {!result.items.length ? <div className="px-6 py-16 text-center"><Users className="mx-auto size-8 text-mist" /><p className="mt-3 font-medium text-forest-ink">Belum ada peserta yang sesuai</p><p className="mt-1 text-sm text-lichen-gray">Coba ubah pencarian atau filter status.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-sm"><thead className="bg-parchment/50 text-left text-xs tracking-[0.06em] text-lichen-gray uppercase"><tr><th className="px-5 py-3">Peserta</th><th className="px-3 py-3">Organisasi</th><th className="px-3 py-3">Tiket</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Kehadiran</th><th className="px-5 py-3 text-right">Aksi</th></tr></thead><tbody>{result.items.map((item) => <tr key={item.id} className="border-t border-line/60"><td className="px-5 py-4"><Link href={`/dashboard/events/${id}/participants/${item.id}`} className="font-medium text-forest-ink hover:underline">{item.attendeeName}</Link><p className="text-xs text-lichen-gray">{item.attendeeEmail}{item.attendeePhone ? ` · ${item.attendeePhone}` : ""}</p></td><td className="px-3 py-4 text-lichen-gray">{item.attendeeOrganization ?? "-"}{item.attendeeJobTitle ? ` · ${item.attendeeJobTitle}` : ""}</td><td className="px-3 py-4 font-mono text-xs">{item.registrationCode}</td><td className="px-3 py-4"><span className="rounded-full bg-meadow px-2.5 py-1 text-xs font-medium text-forest-ink">{REGISTRATION_STATUS_LABELS[item.status]}</span><p className="mt-1 text-xs text-lichen-gray">Pembayaran: {item.paymentStatus}</p></td><td className="px-3 py-4 text-lichen-gray">{item.checkedInAt ? `Hadir · ${formatDateTime(item.checkedInAt.toISOString())}` : "Belum hadir"}</td><td className="px-5 py-4 text-right">{["CONFIRMED", "PENDING_APPROVAL", "PENDING_PAYMENT", "WAITLISTED"].includes(item.status) ? <ParticipantCancelButton registrationId={item.id} /> : <span className="text-xs text-lichen-gray">-</span>}</td></tr>)}</tbody></table></div>}
          {result.items.length > 0 ? <div className="flex flex-col gap-3 border-t border-line px-6 py-4 text-sm sm:flex-row sm:items-center sm:justify-between"><p className="text-lichen-gray">Menampilkan {formatNumber(first)}–{formatNumber(last)} dari {formatNumber(result.total)} peserta</p><div className="flex items-center gap-2"><Link aria-disabled={result.page <= 1} className={`rounded-lg border border-line px-3 py-1.5 ${result.page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-parchment"}`} href={pageHref(Math.max(1, result.page - 1))}>Sebelumnya</Link><span className="px-2 text-xs text-lichen-gray">Halaman {result.page} dari {totalPages}</span><Link aria-disabled={result.page >= totalPages} className={`rounded-lg border border-line px-3 py-1.5 ${result.page >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-parchment"}`} href={pageHref(Math.min(totalPages, result.page + 1))}>Berikutnya</Link></div></div> : null}
        </CardContent>
      </Card>
    </div>
  );
}
