import Link from "next/link";
import {
  CalendarDays,
  CircleCheck,
  Clock,
  MapPin,
  Ticket as TicketIcon,
  Video,
} from "lucide-react";

import { TicketQr } from "@/components/attendee/ticket-qr";
import { PostEventPanel } from "@/components/attendee/post-event-panel";
import { VirtualBackgroundButton } from "@/components/events/virtual-background-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import type { RegistrationStatus } from "@/lib/generated/prisma/enums";
import type { MyTicket } from "@/services/attendee";

const TYPE_LABELS: Record<MyTicket["event"]["type"], string> = {
  ONLINE: "Online",
  OFFLINE: "Offline",
  HYBRID: "Hybrid",
};

const STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING_APPROVAL: "Menunggu persetujuan",
  PENDING_PAYMENT: "Menunggu pembayaran",
  WAITLISTED: "Daftar tunggu",
  CONFIRMED: "Terkonfirmasi",
  CANCELLED: "Dibatalkan",
  EXPIRED: "Kedaluwarsa",
  REFUNDED: "Dikembalikan",
  REJECTED: "Ditolak",
};

/**
 * Status tones follow the botanical operational palette: confirmed sits on
 * meadow, pending/waitlist on buttercream, cancelled/rejected on petal, and
 * inactive registrations stay quiet on parchment.
 */
const STATUS_TONES: Record<RegistrationStatus, string> = {
  PENDING_APPROVAL: "border-saffron/25 bg-buttercream text-saffron",
  PENDING_PAYMENT: "border-saffron/25 bg-buttercream text-saffron",
  WAITLISTED: "border-olive/25 bg-sage-glow text-olive",
  CONFIRMED: "border-success-border bg-success-soft text-success",
  CANCELLED: "border-danger-border bg-danger-soft text-danger",
  EXPIRED: "border-line bg-parchment text-stone",
  REFUNDED: "border-line bg-parchment text-stone",
  REJECTED: "border-danger-border bg-danger-soft text-danger",
};

/** Explains why a ticket cannot be used yet (only non-CONFIRMED statuses). */
const STATUS_HINTS: Record<
  Exclude<RegistrationStatus, "CONFIRMED">,
  string
> = {
  PENDING_APPROVAL:
    "Pendaftaran Anda masih ditinjau panitia. Tiket aktif setelah disetujui.",
  PENDING_PAYMENT:
    "Selesaikan pembayaran tiket Anda. QR check-in muncul setelah pembayaran terkonfirmasi.",
  WAITLISTED:
    "Anda berada di daftar tunggu. Tiket aktif bila kursi tersedia dan panitia mengonfirmasi.",
  CANCELLED: "Pendaftaran ini telah dibatalkan oleh Anda atau panitia.",
  EXPIRED: "Pendaftaran ini kedaluwarsa dan tidak dapat digunakan.",
  REFUNDED: "Tiket ini telah dikembalikan dan tidak berlaku lagi.",
  REJECTED: "Pendaftaran ini ditolak oleh panitia.",
};

/**
 * One ticket in the attendee portal.
 *
 * Confirmed tickets get a scannable QR + virtual background; other statuses
 * show an explanation instead of a QR so a pending/cancelled ticket can never
 * be mistaken for a valid entry pass.
 */
export function TicketCard({ ticket }: { ticket: MyTicket }) {
  const { event } = ticket;
  const isConfirmed = ticket.status === "CONFIRMED";
  const eventHref = `/${event.tenant.slug}/${event.slug}`;

  return (
    <div className="space-y-3">
      <Card className="overflow-hidden">
        <div className="grid sm:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-forest-ink/15 bg-mint-surface text-forest-ink"
              >
                {TYPE_LABELS[event.type]}
              </Badge>
              <Badge variant="outline" className={STATUS_TONES[ticket.status]}>
                {STATUS_LABELS[ticket.status]}
              </Badge>
              {ticket.checkedInAt ? (
                <Badge
                  variant="outline"
                  className="gap-1 border-success-border bg-success-soft text-success"
                >
                  <CircleCheck className="size-3" />
                  Sudah check-in
                </Badge>
              ) : null}
            </div>

            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                {event.tenant.name}
              </p>
              <h3 className="font-heading text-lg leading-snug font-medium text-balance text-forest-ink">
                <Link href={eventHref} className="hover:underline">
                  {event.title}
                </Link>
              </h3>
            </div>

            <dl className="grid gap-2 text-sm">
              <InfoRow
                icon={<CalendarDays className="size-4" />}
                label="Mulai"
                value={formatDateTime(event.startAt, event.timezone)}
              />
              <InfoRow
                icon={<Clock className="size-4" />}
                label="Selesai"
                value={formatDateTime(event.endAt, event.timezone)}
              />
              <InfoRow
                icon={
                  event.type === "ONLINE" ? (
                    <Video className="size-4" />
                  ) : (
                    <MapPin className="size-4" />
                  )
                }
                label={event.type === "ONLINE" ? "Platform" : "Lokasi"}
                value={formatLocation(ticket)}
              />
              <InfoRow
                icon={<TicketIcon className="size-4" />}
                label="Kode tiket"
                value={ticket.registrationCode}
                mono
              />
            </dl>

            {ticket.checkedInAt ? (
              <p className="text-xs text-muted-foreground">
                Check-in tercatat pada{" "}
                {formatDateTime(ticket.checkedInAt, event.timezone)}.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href={eventHref}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {event.type === "ONLINE"
                  ? "Ruang meeting & check-in"
                  : "Info acara & check-in"}
              </Link>
              <span className="text-xs text-muted-foreground">
                Link meeting dan absensi ada di halaman acara.
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 border-t border-line bg-parchment p-5 sm:border-t-0 sm:border-l">
            {isConfirmed ? (
              <>
                <TicketQr
                  value={ticket.qrToken}
                  label={`QR check-in untuk ${event.title}`}
                />
                <p className="text-center text-xs text-muted-foreground">
                  Tunjukkan QR ini ke panitia saat check-in.
                </p>
                {event.virtualBackgroundUrl ? (
                  <VirtualBackgroundButton
                    url={event.virtualBackgroundUrl}
                    variant="outline"
                    size="sm"
                    className="w-full"
                  />
                ) : null}
              </>
            ) : (
              <div className="text-center">
                <p className="text-sm font-medium">Tiket belum aktif</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {STATUS_HINTS[ticket.status as Exclude<RegistrationStatus, "CONFIRMED">]}
                </p>
                <p className="mt-3 font-mono text-xs text-muted-foreground">
                  {ticket.registrationCode}
                </p>
              </div>
            )}
          </div>
        </div>
      </Card>

      {ticket.postEvent ? (
        <PostEventPanel
          view={ticket.postEvent}
          timeZone={event.timezone}
        />
      ) : null}
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
  mono = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className={mono ? "font-mono text-xs font-medium" : "font-medium"}>
          {value}
        </dd>
      </div>
    </div>
  );
}

function formatLocation(ticket: MyTicket): string {
  const { event } = ticket;

  if (event.type === "ONLINE") return "Online";

  return (
    [event.venueName].filter(Boolean).join(", ") || "Lokasi akan diumumkan"
  );
}
