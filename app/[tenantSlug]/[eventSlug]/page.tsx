import Link from "next/link";
import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import {
  CalendarDays,
  CircleAlert,
  Clock,
  ImageDown,
  MapPin,
  Ticket,
  Users,
  Video,
} from "lucide-react";

import { EventStatusBadge } from "@/components/events/status-badge";
import { MarkdownContent } from "@/components/events/markdown-content";
import { MeetingAccessPanel } from "@/components/events/meeting-access-panel";
import { VirtualBackgroundButton } from "@/components/events/virtual-background-button";
import { PublicRegistrationForm } from "@/components/registration/public-registration-form";
import { SelfCheckInPanel } from "@/components/attendance/self-check-in-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import { isAppError } from "@/lib/errors";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getSelfCheckInState } from "@/services/attendance";
import { getConfirmedAttendeeAccess } from "@/services/attendee";
import { getPublicEventBySlug, type PublicEventDetail } from "@/services/event";
import { getMeetingAccess } from "@/services/meeting-access";

const TYPE_LABELS: Record<PublicEventDetail["type"], string> = {
  ONLINE: "Online",
  OFFLINE: "Offline",
  HYBRID: "Hybrid",
};

const PLATFORM_LABELS: Record<string, string> = {
  ZOOM: "Zoom",
  GOOGLE_MEET: "Google Meet",
  MICROSOFT_TEAMS: "Microsoft Teams",
  WEBEX: "Cisco Webex",
  YOUTUBE_LIVE: "YouTube Live",
  OTHER: "Platform online",
};

export default function PublicEventPage({
  params,
}: {
  params: Promise<{ tenantSlug: string; eventSlug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
          <Link href="/" className="font-heading text-sm font-semibold">
            Eventra
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Halaman pendaftaran event
            </span>
            <Link
              href="/my-tickets"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Ticket className="size-4" />
              Tiket Saya
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:py-12">
        <Suspense fallback={<PublicEventSkeleton />}>
          <PublicEventSection params={params} />
        </Suspense>
      </main>

      <footer className="border-t bg-background py-4">
        <p className="text-center text-xs text-muted-foreground">
          Dikelola dengan Eventra
        </p>
      </footer>
    </div>
  );
}

async function PublicEventSection({
  params,
}: {
  params: Promise<{ tenantSlug: string; eventSlug: string }>;
}) {
  const { tenantSlug, eventSlug } = await params;

  // The event page must always reflect current quota/status.
  await connection();

  let event: PublicEventDetail;

  try {
    event = await getPublicEventBySlug(tenantSlug, eventSlug);
  } catch (error) {
    if (isAppError(error) && error.code === "EVENT_NOT_FOUND") {
      return <EventNotFound />;
    }
    throw error;
  }

  const hasStarted = event.hasStarted;
  const currentUser = await getCurrentUser();
  const selfCheckIn = await getSelfCheckInState(event.id, currentUser);
  const meetingAccess = await getMeetingAccess(event.id, currentUser);
  const attendeeAccess = await getConfirmedAttendeeAccess(
    event.id,
    currentUser,
  );
  const usedPercent =
    event.quota === null || event.quota === 0
      ? null
      : Math.min(
          100,
          Math.round((event.registeredCount / event.quota) * 100),
        );

  return (
    <div className="space-y-8">
      {event.coverImageUrl ? (
        <div className="relative aspect-[16/7] w-full overflow-hidden rounded-2xl bg-muted ring-1 ring-foreground/10">
          <Image
            src={event.coverImageUrl}
            alt={`Banner ${event.title}`}
            fill
            priority
            unoptimized
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="object-cover"
          />
        </div>
      ) : null}

      <div className="space-y-4 rounded-2xl bg-background p-6 ring-1 ring-foreground/10 md:p-8">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{event.tenant.name}</span>
          <span aria-hidden>•</span>
          <Badge variant="outline">{TYPE_LABELS[event.type]}</Badge>
          <EventStatusBadge status={event.status} />
        </div>

        <div className="space-y-3">
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance md:text-4xl">
            {event.title}
          </h1>
          {event.summary ? (
            <p className="max-w-3xl text-base text-muted-foreground">
              {event.summary}
            </p>
          ) : null}
        </div>

        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <InfoChip
            icon={<CalendarDays className="size-4" />}
            label="Mulai"
            value={formatDateTime(event.startAt, event.timezone)}
          />
          <InfoChip
            icon={<Clock className="size-4" />}
            label="Selesai"
            value={formatDateTime(event.endAt, event.timezone)}
          />
          <InfoChip
            icon={
              event.type === "ONLINE" ? (
                <Video className="size-4" />
              ) : (
                <MapPin className="size-4" />
              )
            }
            label={event.type === "ONLINE" ? "Platform" : "Lokasi"}
            value={formatLocation(event)}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Tentang event</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {event.description ? (
                <MarkdownContent content={event.description} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Detail acara akan diumumkan oleh penyelenggara.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Informasi pendaftaran</CardTitle>
              <CardDescription>
                Baca ketentuan sebelum mengisi formulir.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Harga tiket</span>
                <span className="font-medium">
                  {event.isPaid
                    ? formatCurrency(event.price, event.currency)
                    : "Gratis"}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Users className="size-4" />
                    Kuota
                  </span>
                  <span className="font-medium">
                    {event.quota === null
                      ? "Tak terbatas"
                      : `${formatNumber(event.registeredCount)} / ${formatNumber(event.quota)}`}
                  </span>
                </div>
                {usedPercent !== null ? (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${usedPercent}%` }}
                    />
                  </div>
                ) : null}
                {event.remainingQuota !== null ? (
                  <p className="text-xs text-muted-foreground">
                    {event.remainingQuota > 0
                      ? `${formatNumber(event.remainingQuota)} kursi tersisa`
                      : "Tidak ada kursi tersisa"}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-muted-foreground">
                  Pendaftaran dibuka
                </span>
                <span className="text-right">
                  {event.registrationOpensAt
                    ? formatDateTime(
                        event.registrationOpensAt,
                        event.timezone,
                      )
                    : "Saat ini"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-muted-foreground">
                  Pendaftaran ditutup
                </span>
                <span className="text-right">
                  {event.registrationClosesAt
                    ? formatDateTime(
                        event.registrationClosesAt,
                        event.timezone,
                      )
                    : "Saat acara dimulai"}
                </span>
              </div>

              {event.requiresApproval ? (
                <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                  Pendaftaran memerlukan persetujuan panitia. Anda akan
                  menerima email setelah pendaftaran ditinjau.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          {attendeeAccess.virtualBackgroundUrl ? (
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2">
                  <ImageDown className="size-4 text-primary" />
                  Virtual background
                </CardTitle>
                <CardDescription>
                  Khusus peserta terkonfirmasi.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                <p className="text-sm text-muted-foreground">
                  Gunakan latar resmi acara ini saat meeting berlangsung.
                </p>
                <VirtualBackgroundButton
                  url={attendeeAccess.virtualBackgroundUrl}
                  className="w-full"
                />
                <Link
                  href="/my-tickets"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "w-full",
                  )}
                >
                  <Ticket className="size-4" />
                  Lihat tiket & QR saya
                </Link>
              </CardContent>
            </Card>
          ) : null}
          <MeetingAccessPanel
            access={meetingAccess}
            timeZone={event.timezone}
            platformLabel={
              event.onlinePlatform
                ? (PLATFORM_LABELS[event.onlinePlatform] ?? "Platform online")
                : "Platform online"
            }
            loginHref={`/login?next=${encodeURIComponent(
              `/${tenantSlug}/${eventSlug}`,
            )}`}
          />
          {selfCheckIn.eventEligible && selfCheckIn.sessionOpen ? (
            <SelfCheckInPanel
              eventId={event.id}
              state={selfCheckIn}
              timeZone={event.timezone}
              loginHref={`/login?next=${encodeURIComponent(
                `/${tenantSlug}/${eventSlug}`,
              )}`}
            />
          ) : null}
          <RegistrationPanel event={event} started={hasStarted} />
        </div>
      </div>
    </div>
  );
}

function RegistrationPanel({
  event,
  started,
}: {
  event: PublicEventDetail;
  started: boolean;
}) {
  switch (event.registrationState) {
    case "FULL":
      return (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Kuota pendaftaran sudah penuh</AlertTitle>
          <AlertDescription>
            Seluruh kursi untuk event ini telah terisi. Hubungi panitia untuk
            informasi daftar tunggu atau event berikutnya.
          </AlertDescription>
        </Alert>
      );
    case "NOT_YET":
      return (
        <Alert>
          <Ticket className="size-4" />
          <AlertTitle>Pendaftaran belum dibuka</AlertTitle>
          <AlertDescription>
            Pendaftaran dibuka pada{" "}
            {event.registrationOpensAt
              ? formatDateTime(event.registrationOpensAt, event.timezone)
              : "waktu yang akan diumumkan"}
            .
          </AlertDescription>
        </Alert>
      );
    case "CLOSED":
      return (
        <Alert>
          <CircleAlert className="size-4" />
          <AlertTitle>Pendaftaran ditutup</AlertTitle>
          <AlertDescription>
            {started
              ? "Pendaftaran ditutup karena acara sudah dimulai atau telah berakhir."
              : "Pendaftaran untuk event ini sudah ditutup."}
          </AlertDescription>
        </Alert>
      );
    case "OPEN":
    default:
      return (
        <PublicRegistrationForm
          eventId={event.id}
          requiresApproval={event.requiresApproval}
          isPaid={event.isPaid}
        />
      );
  }
}

function InfoChip({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg border bg-card p-3">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-medium">{value}</p>
      </div>
    </div>
  );
}

function formatLocation(event: PublicEventDetail): string {
  if (event.type === "ONLINE") {
    return event.onlinePlatform
      ? (PLATFORM_LABELS[event.onlinePlatform] ?? "Online")
      : "Online";
  }

  return (
    [event.venueName, event.venueCity, event.venueProvince]
      .filter(Boolean)
      .join(", ") || "Lokasi akan diumumkan"
  );
}

function EventNotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md text-center">
        <CardHeader>
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
            <CircleAlert className="size-6 text-muted-foreground" />
          </div>
          <CardTitle>Event tidak ditemukan</CardTitle>
          <CardDescription>
            Event ini mungkin belum dipublikasikan, sudah diarsipkan, atau
            tautannya tidak valid.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Kembali ke beranda
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

function PublicEventSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <div className="h-48 animate-pulse rounded-xl bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
        <div className="h-96 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
