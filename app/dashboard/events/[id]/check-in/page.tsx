import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ChevronLeft, CircleAlert, ExternalLink, QrCode } from "lucide-react";

import { getCheckInOverviewAction } from "@/actions/attendance";
import { CheckInScanner } from "@/components/attendance/check-in-scanner";
import { SessionControls } from "@/components/attendance/session-controls";
import { EventStatusBadge } from "@/components/events/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { requireDashboardViewer } from "@/lib/auth/access";
import { formatDateTime } from "@/lib/format";
import type {
  AttendanceSessionMode,
  EventType,
  TenantRole,
} from "@/lib/generated/prisma/enums";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Check-in Event",
};

const EVENT_TYPE_MODES: Record<EventType, AttendanceSessionMode> = {
  ONLINE: "ONLINE_SELF",
  OFFLINE: "OFFLINE_QR",
  HYBRID: "HYBRID",
};

/**
 * Check-in is meaningful before, during, and after the event, but "Hari-H"
 * would be wrong for an event that has not started yet. The phase is derived
 * from the event window at request time.
 */
function getEventPhase(startAt: string, endAt: string): {
  label: string;
  tone: string;
} {
  const start = new Date(startAt).getTime();
  const end = new Date(endAt).getTime();
  const now = Date.now();

  if (Number.isNaN(start) || Number.isNaN(end)) {
    return { label: "Hari-H", tone: "border-slate-200 bg-white text-slate-600" };
  }

  if (now < start) {
    return { label: "Pra-acara", tone: "border-slate-200 bg-white text-slate-600" };
  }
  if (now > end) {
    return {
      label: "Pasca-acara",
      tone: "border-slate-200 bg-slate-50 text-slate-600",
    };
  }

  return {
    label: "Hari-H",
    tone: "border-success-border bg-success-soft text-success",
  };
}

export default function CheckInPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Suspense fallback={<CheckInSkeleton />}>
        <CheckInSection params={params} />
      </Suspense>
    </div>
  );
}

async function CheckInSection({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Session checks and scanner stats must always be request-time values.
  await connection();

  await requireDashboardViewer();

  const result = await getCheckInOverviewAction({ eventId: id });

  if (!result.success) {
    return (
      <div className="space-y-4">
        <BackLink eventId={id} />
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Check-in tidak dapat dibuka</AlertTitle>
          <AlertDescription>{result.error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const overview = result.data;
  const { event, activeSession, totals, recentCheckIns } = overview;

  const canManage = (EVENT_MANAGER_ROLES as readonly TenantRole[]).includes(
    overview.actorRole,
  );

  const defaultMode = EVENT_TYPE_MODES[event.type];
  const defaultSessionName = `${event.title} — Check-in`.slice(0, 120);
  const publicHref = `/${event.tenantSlug}/${event.slug}`;
  const phase = getEventPhase(event.startAt, event.endAt);

  return (
    <div className="space-y-6">
      <BackLink eventId={event.id} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Check-in: {event.title}
            </h1>
            <EventStatusBadge status={event.status} />
            <Badge variant="outline" className={phase.tone}>
              <QrCode className="size-3" />
              {phase.label}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {formatDateTime(event.startAt, event.timezone)} —{" "}
            {formatDateTime(event.endAt, event.timezone)}
          </p>
        </div>

        {event.status === "PUBLISHED" ? (
          <Link
            href={publicHref}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            <ExternalLink className="size-4" />
            Halaman publik
          </Link>
        ) : null}
      </div>

      {event.status === "DRAFT" ? (
        <Alert>
          <CircleAlert className="size-4" />
          <AlertTitle>Event masih draft</AlertTitle>
          <AlertDescription>
            Check-in dapat diuji, tetapi belum ada peserta terdaftar karena
            halaman pendaftaran belum aktif.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <CheckInScanner
          eventId={event.id}
          sessionId={activeSession?.id ?? null}
          timeZone={event.timezone}
          initialTotals={totals}
          initialRecent={recentCheckIns}
        />

        <div className="lg:sticky lg:top-6">
          <SessionControls
            eventId={event.id}
            canManage={canManage}
            activeSession={activeSession}
            defaultName={defaultSessionName}
            defaultMode={defaultMode}
            timeZone={event.timezone}
          />
        </div>
      </div>
    </div>
  );
}

function BackLink({ eventId }: { eventId: string }) {
  return (
    <Link
      href={`/dashboard/events/${eventId}`}
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "-ml-2 text-muted-foreground",
      )}
    >
      <ChevronLeft className="size-4" />
      Kembali ke detail event
    </Link>
  );
}

function CheckInSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardContent className="space-y-4 py-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="h-16 animate-pulse rounded-lg bg-muted" />
              <div className="h-16 animate-pulse rounded-lg bg-muted" />
              <div className="h-16 animate-pulse rounded-lg bg-muted" />
            </div>
            <div className="h-32 animate-pulse rounded-lg bg-muted" />
            <div className="h-9 w-40 animate-pulse rounded-lg bg-muted" />
          </CardContent>
        </Card>
        <div className="h-72 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
