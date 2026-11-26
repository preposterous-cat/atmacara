import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, CheckCircle2, CircleUserRound } from "lucide-react";

import { ParticipantCancelButton } from "@/components/events/participant-cancel-button";
import { PaymentProofReview } from "@/components/events/payment-proof-review";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireCurrentUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { getEventParticipant, REGISTRATION_STATUS_LABELS } from "@/services/participants";

export const metadata: Metadata = { title: "Detail Peserta" };

export default async function ParticipantDetailPage({
  params,
}: {
  params: Promise<{ id: string; registrationId: string }>;
}) {
  await connection();
  const { id, registrationId } = await params;
  const user = await requireCurrentUser();
  const { event, item } = await getEventParticipant(id, registrationId, user.id);
  const canCancel = ["CONFIRMED", "PENDING_APPROVAL", "PENDING_PAYMENT", "WAITLISTED"].includes(item.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href={`/dashboard/events/${id}/participants`} className="inline-flex items-center gap-2 text-sm text-deep-teal hover:underline"><ArrowLeft className="size-4" />Kembali ke peserta</Link>
        <h1 className="mt-3 font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Detail peserta</h1>
        <p className="mt-1 text-sm text-lichen-gray">{event.title}</p>
      </div>

      {item.paymentProofs.length ? <Card><CardHeader><CardTitle>Bukti pembayaran</CardTitle><CardDescription>Periksa bukti sebelum mengonfirmasi tiket.</CardDescription></CardHeader><CardContent className="space-y-3">{item.paymentProofs.map((proof) => <PaymentProofReview key={proof.id} proof={proof} />)}</CardContent></Card> : null}
      <Card>
        <CardHeader className="border-b"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-meadow"><CircleUserRound className="size-5 text-forest-ink" /></span><div><CardTitle>{item.attendeeName}</CardTitle><CardDescription>{item.attendeeEmail}</CardDescription></div></div><span className="rounded-full bg-meadow px-2.5 py-1 text-xs font-medium text-forest-ink">{REGISTRATION_STATUS_LABELS[item.status]}</span></div></CardHeader>
        <CardContent className="grid gap-5 p-5 sm:grid-cols-2">
          <Detail label="Kode tiket" value={item.registrationCode} mono />
          <Detail label="Terdaftar" value={formatDateTime(item.createdAt.toISOString())} />
          <Detail label="Telepon" value={item.attendeePhone ?? "-"} />
          <Detail label="Organisasi" value={item.attendeeOrganization ?? "-"} />
          <Detail label="Jabatan" value={item.attendeeJobTitle ?? "-"} />
          <Detail label="Status pembayaran" value={item.paymentStatus} />
          <Detail label="Kehadiran" value={item.checkedInAt ? `Hadir · ${formatDateTime(item.checkedInAt.toISOString())}` : "Belum hadir"} />
        </CardContent>
      </Card>

      <Card><CardHeader><CardTitle>Operasi</CardTitle><CardDescription>Pembatalan akan mengubah status tiket dan melepas kuota event jika berlaku.</CardDescription></CardHeader><CardContent className="flex items-center gap-3">{canCancel ? <ParticipantCancelButton registrationId={item.id} /> : <span className="inline-flex items-center gap-2 text-sm text-lichen-gray"><CheckCircle2 className="size-4" />Tidak ada tindakan yang tersedia untuk status ini.</span>}<Link href={`/dashboard/events/${id}`} className={buttonVariants({ variant: "outline" })}>Detail event</Link></CardContent></Card>
    </div>
  );
}

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div><p className="text-xs text-lichen-gray">{label}</p><p className={`mt-1 text-sm text-forest-ink ${mono ? "font-mono" : ""}`}>{value}</p></div>;
}
