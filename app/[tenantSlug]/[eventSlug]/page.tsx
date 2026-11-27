import Link from "next/link";
import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  CalendarX,
  CircleAlert,
  Clock,
  FileText,
  ImageDown,
  MapPin,
  Ticket,
  Video,
  Wallet,
} from "lucide-react";

import { EventStatusBadge } from "@/components/events/status-badge";
import { MarkdownContent } from "@/components/events/markdown-content";
import { EventPublicSections } from "@/components/events/event-public-sections";
import { MeetingAccessPanel } from "@/components/events/meeting-access-panel";
import { VirtualBackgroundButton } from "@/components/events/virtual-background-button";
import { PetalMark } from "@/components/site/brand-mark";
import { PublicRegistrationForm } from "@/components/registration/public-registration-form";
import { SelfCheckInPanel } from "@/components/attendance/self-check-in-panel";
import { PostEventPanel } from "@/components/attendee/post-event-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { getAttendeePostEventView } from "@/services/post-event";

const TYPE_LABELS: Record<PublicEventDetail["type"], string> = {
  ONLINE: "Online",
  OFFLINE: "Offline",
  HYBRID: "Hybrid",
};

const TYPE_TONES: Record<PublicEventDetail["type"], string> = {
  ONLINE: "bg-lavender-surface text-iris",
  OFFLINE: "bg-buttercream text-saffron",
  HYBRID: "bg-sage-glow text-deep-forest",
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
    <div className="flex min-h-screen flex-col bg-parchment">
      <header className="border-b border-line bg-parchment/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
          <Link
            href="/"
            className="flex items-center gap-2 font-heading text-sm font-medium text-forest-ink"
          >
            <PetalMark className="size-6" />
            Atmacara
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-mist sm:inline">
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

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:py-10">
        <div className="mb-5">
          <Link
            href="/events"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-paper-white px-3.5 text-sm font-medium text-stone shadow-paper transition-colors hover:border-forest-ink/25 hover:bg-meadow hover:text-forest-ink"
          >
            <ArrowLeft className="size-4" />
            Kembali ke direktori event
          </Link>
        </div>
        <Suspense fallback={<PublicEventSkeleton />}>
          <PublicEventSection params={params} />
        </Suspense>
      </main>

      <footer className="border-t border-line py-4">
        <p className="text-center text-xs text-mist">Dikelola dengan Atmacara</p>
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
  const postEvent = await getAttendeePostEventView(event.id, currentUser);
  const usedPercent =
    event.quota === null || event.quota === 0
      ? null
      : Math.min(
          100,
          Math.round((event.registeredCount / event.quota) * 100),
        );

  return (
      <div className="space-y-8">
      <div className="halo-gradient overflow-hidden rounded-[29px] p-2 shadow-paper md:p-3">
        <div className="overflow-hidden rounded-[22px] bg-paper-white">
          {event.coverImageUrl ? (
            <div className="relative aspect-[16/7] w-full border-b border-line bg-parchment">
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

          <div className="space-y-5 p-6 md:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-surface px-3 py-1 text-xs font-medium text-deep-forest">
                <PetalMark className="size-3.5" />
                {event.tenant.name}
              </span>
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium",
                  TYPE_TONES[event.type],
                )}
              >
                {TYPE_LABELS[event.type]}
              </span>
              <EventStatusBadge status={event.status} />
            </div>

            <div className="space-y-3">
              <h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-balance text-forest-ink md:text-[47px] md:leading-[1]">
                {event.title}
              </h1>
              {event.summary ? (
                <p className="max-w-3xl text-base text-lichen-gray">
                  {event.summary}
                </p>
              ) : null}
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <InfoChip
                tone="bg-mint-surface"
                icon={<CalendarDays className="size-4" />}
                label="Mulai"
                value={formatDateTime(event.startAt, event.timezone)}
              />
              <InfoChip
                tone="bg-lime-surface"
                icon={<Clock className="size-4" />}
                label="Selesai"
                value={formatDateTime(event.endAt, event.timezone)}
              />
              <InfoChip
                tone="bg-lavender-surface"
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
        </div>
        <EventPublicSections eventPeople={event.eventPeople} agenda={event.agenda} organizerContact={event.organizerContact} eventPartners={event.eventPartners} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-mint-surface text-deep-forest">
                  <FileText className="size-4" />
                </span>
                Tentang event
              </CardTitle>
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
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-buttercream text-saffron">
                  <Wallet className="size-4" />
                </span>
                Informasi pendaftaran
              </CardTitle>
              <CardDescription>
                Harga tiket, kuota, dan jadwal pendaftaran event ini.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-buttercream p-3.5">
                  <p className="label-caps text-saffron">Harga tiket</p>
                  <p className="mt-1.5 font-heading text-xl font-medium text-forest-ink">
                    {event.isPaid
                      ? formatCurrency(event.price, event.currency)
                      : "Gratis"}
                  </p>
                </div>

                <div className="rounded-xl bg-mint-surface p-3.5">
                  <p className="label-caps text-deep-forest/70">Kuota</p>
                  <p className="mt-1.5 font-heading text-xl font-medium text-forest-ink">
                    {event.quota === null
                      ? "Tak terbatas"
                      : `${formatNumber(event.registeredCount)} / ${formatNumber(event.quota)}`}
                  </p>
                  {usedPercent !== null ? (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-paper-white">
                      <div
                        className="h-full rounded-full bg-deep-forest"
                        style={{ width: `${usedPercent}%` }}
                      />
                    </div>
                  ) : null}
                  {event.remainingQuota !== null ? (
                    <p className="mt-1.5 text-xs text-deep-forest/75">
                      {event.remainingQuota > 0
                        ? `${formatNumber(event.remainingQuota)} kursi tersisa`
                        : "Tidak ada kursi tersisa"}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl bg-parchment p-3.5">
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <CalendarClock className="size-4 text-deep-forest" />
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
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <CalendarX className="size-4 text-plum" />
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
              </div>

              {event.requiresApproval ? (
                <p className="flex items-start gap-2 rounded-xl bg-buttercream p-3 text-xs text-stone">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-saffron" />
                  Pendaftaran akan ditinjau panitia sebelum dikonfirmasi.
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
                  <ImageDown className="size-4 text-deep-forest" />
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
          {postEvent &&
          (hasStarted || postEvent.survey?.state === "SUBMITTED") ? (
            <PostEventPanel view={postEvent} timeZone={event.timezone} />
          ) : null}
          <div className="rounded-[29px] bg-meadow p-2 shadow-paper">
            <RegistrationPanel event={event} started={hasStarted} />
          </div>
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
            Seluruh kursi untuk event ini telah terisi. Silakan coba event lain
            di direktori atau hubungi panitia untuk event berikutnya.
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
          paymentInfo={{ method: event.paymentMethod, bankName: event.bankName, bankAccountNumber: event.bankAccountNumber, bankAccountName: event.bankAccountName, instructions: event.paymentInstructions, qrisImageUrl: event.qrisImageUrl }}
        />
      );
  }
}

function InfoChip({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className={cn("flex items-start gap-2.5 rounded-xl p-3", tone)}>
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-paper-white text-deep-forest">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] tracking-[0.04em] text-deep-forest/65 uppercase">
          {label}
        </p>
        <p className="font-medium leading-snug break-words text-forest-ink">
          {value}
        </p>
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
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-sage-glow">
            <CircleAlert className="size-6 text-deep-forest" />
          </div>
          <CardTitle>Event tidak ditemukan</CardTitle>
          <CardDescription>
            Event ini mungkin belum dipublikasikan, sudah diarsipkan, atau
            tautannya tidak valid.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-2">
          <Link
            href="/events"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "w-full gap-2",
            )}
          >
            <ArrowLeft className="size-4" />
            Kembali ke direktori event
          </Link>
          <Link
            href="/"
            className={buttonVariants({ variant: "ghost" })}
          >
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
      <div className="h-80 animate-pulse rounded-[29px] bg-paper-white/70" />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <div className="h-48 animate-pulse rounded-xl bg-paper-white/70" />
          <div className="h-64 animate-pulse rounded-xl bg-paper-white/70" />
        </div>
        <div className="h-96 animate-pulse rounded-xl bg-paper-white/70" />
      </div>
    </div>
  );
}
