import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import {
  CalendarPlus,
  CalendarRange,
  CircleAlert,
  Plus,
  Users,
} from "lucide-react";

import { EventStatusBadge } from "@/components/events/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDashboardTenant } from "@/lib/auth/tenant";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { EventSummary } from "@/services/event";
import { listEventsAction } from "@/actions/event";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Event
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola event, kuota, dan pendaftaran tenant Anda.
          </p>
        </div>
        <Link
          href="/dashboard/events/new"
          className={buttonVariants({ size: "lg" })}
        >
          <Plus className="size-4" />
          Buat Event
        </Link>
      </div>

      <Suspense fallback={<EventsSkeleton />}>
        <EventsSection />
      </Suspense>
    </div>
  );
}

async function EventsSection() {
  await connection();

  const tenant = await getDashboardTenant();

  if (!tenant) {
    return (
      <Alert>
        <CircleAlert className="size-4" />
        <AlertTitle>Belum ada tenant aktif</AlertTitle>
        <AlertDescription>
          Akun Anda belum tergabung sebagai anggota tenant mana pun. Hubungi
          administrator platform untuk mendapatkan akses organizer.
        </AlertDescription>
      </Alert>
    );
  }

  const result = await listEventsAction({ tenantId: tenant.id, pageSize: 50 });

  if (!result.success) {
    return (
      <Alert variant="destructive">
        <CircleAlert className="size-4" />
        <AlertTitle>Gagal memuat event</AlertTitle>
        <AlertDescription>{result.error}</AlertDescription>
      </Alert>
    );
  }

  const { items, total } = result.data;
  const publishedCount = items.filter(
    (event) => event.status === "PUBLISHED",
  ).length;
  const draftCount = items.filter((event) => event.status === "DRAFT").length;
  const registrationCount = items.reduce(
    (sum, event) => sum + event.registeredCount,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total event"
          value={formatNumber(total)}
          description="Termasuk draft"
          icon={<CalendarRange className="size-4" />}
        />
        <StatCard
          title="Terbit"
          value={formatNumber(publishedCount)}
          description={`${formatNumber(draftCount)} masih draft`}
          icon={<CalendarPlus className="size-4" />}
        />
        <StatCard
          title="Pendaftar"
          value={formatNumber(registrationCount)}
          description="Pada halaman ini"
          icon={<Users className="size-4" />}
        />
        <StatCard
          title="Tenant"
          value={tenant.name}
          description={`/${tenant.slug}`}
          icon={<CalendarRange className="size-4" />}
        />
      </div>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Daftar event</CardTitle>
          <CardDescription>
            {total === 0
              ? "Belum ada event yang dibuat."
              : `${formatNumber(total)} event ditemukan.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {items.length === 0 ? (
            <EmptyState />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Event</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Jadwal</TableHead>
                  <TableHead>Kuota</TableHead>
                  <TableHead>Pendaftar</TableHead>
                  <TableHead className="pr-6 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function EventRow({ event }: { event: EventSummary }) {
  return (
    <TableRow>
      <TableCell className="max-w-[22rem] pl-6 whitespace-normal">
        <Link
          href={`/dashboard/events/${event.id}`}
          className="font-medium hover:underline"
        >
          {event.title}
        </Link>
        <p className="truncate text-xs text-muted-foreground">/{event.slug}</p>
      </TableCell>
      <TableCell>
        <EventStatusBadge status={event.status} />
      </TableCell>
      <TableCell className="text-muted-foreground">
        {formatDateTime(event.startAt)}
      </TableCell>
      <TableCell>
        {event.quota === null
          ? "Tak terbatas"
          : `${formatNumber(event.registeredCount)}/${formatNumber(event.quota)}`}
      </TableCell>
      <TableCell>{formatNumber(event.registeredCount)}</TableCell>
      <TableCell className="pr-6 text-right">
        <Link
          href={`/dashboard/events/${event.id}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Detail
        </Link>
      </TableCell>
    </TableRow>
  );
}

function StatCard({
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

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <CalendarRange className="size-6 text-muted-foreground" />
      </div>
      <div>
        <p className="font-medium">Belum ada event</p>
        <p className="text-sm text-muted-foreground">
          Buat event pertama Anda dan mulai terima pendaftaran.
        </p>
      </div>
      <Link
        href="/dashboard/events/new"
        className={buttonVariants({ variant: "outline" })}
      >
        <Plus className="size-4" />
        Buat Event
      </Link>
    </div>
  );
}

function EventsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl bg-muted"
          />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
