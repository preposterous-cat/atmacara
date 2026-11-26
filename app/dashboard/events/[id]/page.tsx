import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import {
  Award,
  CalendarClock,
  ChevronLeft,
  CircleAlert,
  ExternalLink,
  MapPin,
  Pencil,
  QrCode,
  Users,
} from "lucide-react";

import { getEventAction } from "@/actions/event";
import { EventStatusBadge } from "@/components/events/status-badge";
import { ExportAttendeesButton } from "@/components/events/export-attendees-button";
import { PublishEventButton } from "@/components/events/publish-event-button";
import { EventStatusActions } from "@/components/events/event-status-actions";
import { MarkdownContent } from "@/components/events/markdown-content";
import { EventPublicSections } from "@/components/events/event-public-sections";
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
import { requireDashboardViewer } from "@/lib/auth/access";
import { canManageEvents } from "@/lib/auth/authorize";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EventSummary } from "@/services/event";

export const metadata: Metadata = {
  title: "Detail Event",
};

const TYPE_LABELS: Record<EventSummary["type"], string> = {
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
  OTHER: "Lainnya",
};

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Suspense fallback={<DetailSkeleton />}>
        <EventDetailSection params={params} />
      </Suspense>
    </div>
  );
}

async function EventDetailSection({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connection();

  const { tenant } = await requireDashboardViewer();

  const result = await getEventAction({ eventId: id });

  if (!result.success) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Event tidak dapat dibuka</AlertTitle>
          <AlertDescription>{result.error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const event = result.data;
  const publicHref = `/${event.tenantSlug}/${event.slug}`;

  return (
    <div className="space-y-6">
      <BackLink />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {event.title}
            </h1>
            <EventStatusBadge status={event.status} />
            <Badge variant="outline">{TYPE_LABELS[event.type]}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">/{event.slug}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageEvents(tenant.role) ? (
            <Link
              href={`/dashboard/events/${event.id}/edit`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Pencil className="size-4" />
              Edit
            </Link>
          ) : null}
           <Link
             href={`/dashboard/events/${event.id}/check-in`}
            className={buttonVariants({ variant: "secondary" })}
          >
            <QrCode className="size-4" />
            Check-in
           </Link>
          {canManageEvents(tenant.role) ? (
            <Link
              href={`/dashboard/events/${event.id}/participants`}
              className={buttonVariants({ variant: "secondary" })}
            >
              <Users className="size-4" />
              Peserta
            </Link>
          ) : null}
          {canManageEvents(tenant.role) ? (
            <Link
              href={`/dashboard/events/${event.id}/staff`}
              className={buttonVariants({ variant: "outline" })}
            >
              Event staff
            </Link>
          ) : null}
          {canManageEvents(tenant.role) ? (
            <Link
              href={`/dashboard/events/${event.id}/communication`}
              className={buttonVariants({ variant: "outline" })}
            >
              Komunikasi
            </Link>
          ) : null}
          {canManageEvents(tenant.role) ? (
            <>
              <Link
                href={`/dashboard/events/${event.id}/certificate`}
                className={buttonVariants({ variant: "outline" })}
              >
                <Award className="size-4" />
                Sertifikat & Survei
              </Link>
              <ExportAttendeesButton eventId={event.id} />
            </>
          ) : null}
          {event.status === "PUBLISHED" ? (
            <Link
              href={publicHref}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              <ExternalLink className="size-4" />
              Lihat halaman publik
            </Link>
          ) : null}
          {event.status === "DRAFT" ? (
            <PublishEventButton eventId={event.id} />
          ) : null}
          {canManageEvents(tenant.role) ? (
            <EventStatusActions eventId={event.id} status={event.status} />
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          title="Kapasitas"
          value={event.quota === null ? "Tak terbatas" : formatNumber(event.quota)}
          description={
            event.remainingQuota === null
              ? "Tanpa batas kuota"
              : `${formatNumber(event.remainingQuota)} slot tersisa`
          }
          icon={<Users className="size-4" />}
        />
        <MetricCard
          title="Terdaftar"
          value={formatNumber(event.registeredCount)}
          description="Pendaftar aktif"
          icon={<Users className="size-4" />}
        />
        <MetricCard
          title="Harga tiket"
          value={
            event.isPaid
              ? formatCurrency(event.price, event.currency)
              : "Gratis"
          }
          description={event.isPaid ? "Berbayar" : "Tanpa biaya"}
          icon={<CalendarClock className="size-4" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b">
            <CardTitle>Detail event</CardTitle>
            <CardDescription>
              Informasi jadwal dan pengaturan pendaftaran.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-2">
            <DetailItem
              label="Waktu mulai"
              value={formatDateTime(event.startAt)}
            />
            <DetailItem
              label="Waktu selesai"
              value={formatDateTime(event.endAt)}
            />
            <DetailItem
              label="Pendaftaran dibuka"
              value={
                event.registrationOpensAt
                  ? formatDateTime(event.registrationOpensAt)
                  : "Mengikuti publikasi"
              }
            />
            <DetailItem
              label="Pendaftaran ditutup"
              value={
                event.registrationClosesAt
                  ? formatDateTime(event.registrationClosesAt)
                  : "Saat event dimulai"
              }
            />
            <DetailItem
              label="Perlu persetujuan"
              value={event.requiresApproval ? "Ya" : "Tidak"}
            />
            <DetailItem
              label="Daftar tunggu"
              value={event.waitlistEnabled ? "Aktif" : "Nonaktif"}
            />
            <DetailItem
              label="Visibilitas"
              value={event.isPublic ? "Publik" : "Privat (via URL)"}
            />
            <DetailItem
              label="Platform online"
              value={
                event.onlinePlatform
                  ? (PLATFORM_LABELS[event.onlinePlatform] ?? event.onlinePlatform)
                  : event.type === "OFFLINE"
                    ? "Tidak berlaku"
                    : "Belum ditentukan"
              }
            />
            <DetailItem
              label="Zona waktu"
              value={event.timezone}
              className="sm:col-span-2"
            />
            {event.description ? (
              <div className="border-t pt-4 sm:col-span-2">
                <p className="mb-2 text-xs text-muted-foreground">Deskripsi</p>
                <MarkdownContent content={event.description} />
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Status</span>
              <EventStatusBadge status={event.status} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Publikasi</span>
              <span className="text-right">
                {event.publishedAt
                  ? formatDateTime(event.publishedAt)
                  : "Belum diterbitkan"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Terakhir diubah</span>
              <span className="text-right">
                {formatDateTime(event.updatedAt)}
              </span>
            </div>

            {event.status === "DRAFT" ? (
              <div className="rounded-lg bg-muted p-3 text-muted-foreground">
                Event masih draft. Setelah dipublikasikan, halaman pendaftaran
                publik akan aktif dan tautan berikut dapat dibagikan:
                <span className="mt-1 block break-all font-mono text-xs">
                  {publicHref}
                </span>
              </div>
            ) : null}

            {event.venueCity || event.venueName ? (
              <div className="flex items-start gap-2 text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span>
                  {[event.venueName, event.venueCity]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
      <EventPublicSections eventPeople={event.eventPeople} agenda={event.agenda} organizerContact={event.organizerContact} eventPartners={event.eventPartners} />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/dashboard"
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "-ml-2 text-muted-foreground",
      )}
    >
      <ChevronLeft className="size-4" />
      Kembali ke dashboard
    </Link>
  );
}

function MetricCard({
  title,
  value,
  description,
  icon,
}: {
  title: string;
  value: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription className="flex items-center gap-2">
          {icon}
          {title}
        </CardDescription>
        <CardTitle className="truncate text-xl">{value}</CardTitle>
        <CardDescription className="truncate">{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}

function DetailItem({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
