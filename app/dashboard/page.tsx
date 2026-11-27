import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  Plus,
  Ticket,
  UserCheck,
  Wallet,
} from "lucide-react";

import { RevenueChart, type RevenuePoint } from "@/components/dashboard/revenue-chart";
import {
  ActivityFeed,
  type ActivityItem,
} from "@/components/dashboard/activity-feed";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { UsersDataTable } from "@/components/dashboard/users-data-table";
import { TopEvents, type TopEventRow } from "@/components/dashboard/top-events";
import { buttonVariants } from "@/components/ui/button";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canManageEvents, canManageTeam } from "@/lib/auth/authorize";
import { formatCurrency, formatNumber } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getTeamOverview } from "@/services/team";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">
            Beranda
          </h1>
          <p className="text-sm text-lichen-gray">
            Ringkasan performa event dan aktivitas ruang kerja Anda.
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

  const { tenant, user } = await requireDashboardViewer();

  const currencyInfo = await getTenantCurrency(tenant.id);
  const [revenueData, activityItems, topEvents, metrics, team] = await Promise.all([
    getRevenueData(tenant.id, currencyInfo.currency),
    getActivityItems(tenant.id),
    getTopEvents(tenant.id),
    getDashboardMetrics(tenant.id, currencyInfo),
    getTeamOverview({
      tenantId: tenant.id,
      viewerId: user.id,
      viewerRole: tenant.role,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Event Aktif"
          value={formatNumber(metrics.activeEvents)}
          hint="event terpublikasi dan berjalan"
          tint="bg-mint-surface"
          icon={<CalendarCheck className="size-5" />}
          href="/dashboard/events"
        />
        <StatCard
          title="Tiket Terjual"
          value={formatNumber(metrics.ticketsSold)}
          trend={metrics.ticketTrend?.trend}
          trendDirection={metrics.ticketTrend?.direction}
          hint={
            metrics.ticketTrend
              ? undefined
              : "pendaftaran terkonfirmasi"
          }
          tint="bg-lime-surface"
          icon={<Ticket className="size-5" />}
          href="/dashboard/events"
        />
        <StatCard
          title="Pendapatan"
          value={formatCurrency(
            metrics.revenue.amount.toString(),
            metrics.revenue.currency,
          )}
          trend={metrics.revenue.trend?.trend}
          trendDirection={metrics.revenue.trend?.direction}
          hint={
            metrics.revenue.amount === 0
              ? "belum ada pembayaran lunas"
              : metrics.revenue.isPrimaryCurrency
                ? "pembayaran lunas · mata uang utama"
                : "pembayaran lunas"
          }
          tint="bg-lavender-surface"
          icon={<Wallet className="size-5" />}
          href="/dashboard/events"
        />
        <StatCard
          title="Tingkat Kehadiran"
          value={
            metrics.attendanceRate === null
              ? "-"
              : `${metrics.attendanceRate}%`
          }
          hint={
            metrics.confirmedRegistrations === 0
              ? "belum ada pendaftaran terkonfirmasi"
              : `dari ${formatNumber(metrics.confirmedRegistrations)} pendaftaran`
          }
          tint="bg-buttercream"
          icon={<UserCheck className="size-5" />}
          href="/dashboard/events"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <RevenueChart data={revenueData} currency={currencyInfo.currency} />
        <div className="flex min-w-0 flex-col gap-4">
          <ActivityFeed items={activityItems} />
          <QuickActions
            canManageEvents={canManageEvents(tenant.role)}
            canManageTeam={canManageTeam(tenant.role)}
          />
        </div>
      </div>

      <TopEvents events={topEvents} />

      <UsersDataTable tenantId={tenant.id} team={team} compact />

      {/* Daftar event dipisahkan ke /dashboard/events agar Beranda tetap fokus pada ringkasan. */}
      {/* Event list intentionally lives on its own route. */}
      {null}
      {/*
      <Card id="events" className="scroll-mt-24">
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
      </Card>*/}
    </div>
  );
}

type MetricTrend = {
  trend: string;
  direction: "up" | "down";
};

type TenantCurrency = {
  currency: string;
  hasMultipleCurrencies: boolean;
};

type DashboardMetrics = {
  activeEvents: number;
  ticketsSold: number;
  ticketTrend: MetricTrend | null;
  revenue: {
    amount: number;
    currency: string;
    isPrimaryCurrency: boolean;
    trend: MetricTrend | null;
  };
  attendanceRate: number | null;
  confirmedRegistrations: number;
};

async function getTenantCurrency(tenantId: string): Promise<TenantCurrency> {
  const rows = await prisma.payment.groupBy({
    by: ["currency"],
    where: { tenantId, status: "PAID" },
    _sum: { amount: true },
  });

  let currency = "IDR";
  let largest = -1;

  for (const row of rows) {
    const total = Number(row._sum.amount ?? 0);
    if (total > largest) {
      largest = total;
      currency = row.currency;
    }
  }

  return { currency, hasMultipleCurrencies: rows.length > 1 };
}

function buildTrend(current: number, previous: number): MetricTrend | null {
  if (previous <= 0 || current === previous) return null;

  const percent = Math.round(((current - previous) / previous) * 100);
  if (percent === 0) return null;

  return {
    trend: `${Math.abs(percent)}%`,
    direction: percent > 0 ? "up" : "down",
  };
}

async function getDashboardMetrics(
  tenantId: string,
  currencyInfo: TenantCurrency,
): Promise<DashboardMetrics> {
  const now = new Date();
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const previousMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );

  const [
    activeEvents,
    ticketTotals,
    checkedIn,
    thisMonthTickets,
    lastMonthTickets,
    totalRevenue,
    thisMonthRevenue,
    lastMonthRevenue,
  ] = await Promise.all([
    prisma.event.count({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: ["PUBLISHED", "REGISTRATION_CLOSED", "ONGOING"] },
      },
    }),
    prisma.registration.aggregate({
      where: { tenantId, status: "CONFIRMED" },
      _sum: { quantity: true },
      _count: { _all: true },
    }),
    prisma.registration.count({
      where: {
        tenantId,
        status: "CONFIRMED",
        checkedInAt: { not: null },
      },
    }),
    prisma.registration.aggregate({
      where: {
        tenantId,
        status: "CONFIRMED",
        createdAt: { gte: monthStart },
      },
      _sum: { quantity: true },
    }),
    prisma.registration.aggregate({
      where: {
        tenantId,
        status: "CONFIRMED",
        createdAt: { gte: previousMonthStart, lt: monthStart },
      },
      _sum: { quantity: true },
    }),
    prisma.payment.aggregate({
      where: {
        tenantId,
        status: "PAID",
        currency: currencyInfo.currency,
      },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: {
        tenantId,
        status: "PAID",
        currency: currencyInfo.currency,
        paidAt: { gte: monthStart },
      },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: {
        tenantId,
        status: "PAID",
        currency: currencyInfo.currency,
        paidAt: { gte: previousMonthStart, lt: monthStart },
      },
      _sum: { amount: true },
    }),
  ]);

  const confirmedRegistrations = ticketTotals._count._all;

  return {
    activeEvents,
    ticketsSold: ticketTotals._sum.quantity ?? 0,
    ticketTrend: buildTrend(
      thisMonthTickets._sum.quantity ?? 0,
      lastMonthTickets._sum.quantity ?? 0,
    ),
    revenue: {
      amount: Number(totalRevenue._sum.amount ?? 0),
      currency: currencyInfo.currency,
      isPrimaryCurrency: currencyInfo.hasMultipleCurrencies,
      trend: buildTrend(
        Number(thisMonthRevenue._sum.amount ?? 0),
        Number(lastMonthRevenue._sum.amount ?? 0),
      ),
    },
    attendanceRate:
      confirmedRegistrations > 0
        ? Math.round((checkedIn / confirmedRegistrations) * 100)
        : null,
    confirmedRegistrations,
  };
}

async function getActivityItems(tenantId: string): Promise<ActivityItem[]> {
  const [events, registrations, payments] = await Promise.all([
    prisma.event.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        title: true,
        createdAt: true,
        createdBy: { select: { name: true, avatarUrl: true } },
      },
    }),
    prisma.registration.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        attendeeName: true,
        createdAt: true,
        user: { select: { name: true, avatarUrl: true } },
      },
    }),
    prisma.payment.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        createdAt: true,
        status: true,
        registration: {
          select: {
            attendeeName: true,
            user: { select: { name: true, avatarUrl: true } },
          },
        },
      },
    }),
  ]);

  const activities: ActivityItem[] = [
    ...events.map((event) => ({
      id: `event-${event.id}`,
      name: event.createdBy?.name ?? "Pengguna Atmacara",
      avatarUrl: event.createdBy?.avatarUrl ?? null,
      action: `membuat event baru${event.title ? ` · ${event.title}` : ""}`,
      timestamp: event.createdAt.toISOString(),
    })),
    ...registrations.map((registration) => ({
      id: `registration-${registration.id}`,
      name: registration.user?.name ?? registration.attendeeName,
      avatarUrl: registration.user?.avatarUrl ?? null,
      action: "mendaftar ke sebuah event",
      timestamp: registration.createdAt.toISOString(),
    })),
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      name: payment.registration.user?.name ?? payment.registration.attendeeName,
      avatarUrl: payment.registration.user?.avatarUrl ?? null,
      action:
        payment.status === "PAID"
          ? "menyelesaikan pembayaran"
          : "memulai pembayaran",
      timestamp: payment.createdAt.toISOString(),
    })),
  ];

  return activities
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8);
}

async function getRevenueData(
  tenantId: string,
  currency: string,
): Promise<RevenuePoint[]> {
  const now = new Date();
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 59);
  start.setUTCHours(0, 0, 0, 0);

  const payments = await prisma.payment.findMany({
    where: {
      tenantId,
      status: "PAID",
      paidAt: { gte: start, lte: now },
      currency,
    },
    select: { amount: true, paidAt: true },
  });

  const totals = new Map<string, number>();
  for (const payment of payments) {
    if (!payment.paidAt) continue;
    const date = toDateKey(payment.paidAt);
    totals.set(date, (totals.get(date) ?? 0) + Number(payment.amount));
  }

  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(now);
    date.setUTCDate(now.getUTCDate() - (29 - index));
    const previousDate = new Date(date);
    previousDate.setUTCDate(previousDate.getUTCDate() - 30);
    const dateKey = toDateKey(date);
    const previousDateKey = toDateKey(previousDate);

    return {
      date: formatChartDate(date),
      label: formatChartLabel(date, index),
      revenue: totals.get(dateKey) ?? 0,
      previousRevenue: totals.get(previousDateKey) ?? 0,
      previousDate: formatChartDate(previousDate),
    };
  });
}

async function getTopEvents(tenantId: string): Promise<TopEventRow[]> {
  const events = await prisma.event.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: [{ registeredCount: "desc" }, { startAt: "desc" }],
    take: 5,
    select: {
      id: true,
      title: true,
      slug: true,
      quota: true,
      registeredCount: true,
      currency: true,
    },
  });

  if (events.length === 0) return [];

  const eventIds = events.map((event) => event.id);
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - 6);

  const [revenueRows, registrations] = await Promise.all([
    prisma.payment.groupBy({
      by: ["eventId", "currency"],
      where: {
        tenantId,
        eventId: { in: eventIds },
        status: "PAID",
      },
      _sum: { amount: true },
    }),
    prisma.registration.findMany({
      where: {
        tenantId,
        eventId: { in: eventIds },
        createdAt: { gte: since },
      },
      select: { eventId: true, createdAt: true },
    }),
  ]);

  const revenueByEvent = new Map<string, number>();
  for (const row of revenueRows) {
    const key = `${row.eventId}:${row.currency}`;
    revenueByEvent.set(
      key,
      (revenueByEvent.get(key) ?? 0) + Number(row._sum.amount ?? 0),
    );
  }

  const dayKeys = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(since);
    date.setUTCDate(since.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });

  const trendByEvent = new Map<string, Map<string, number>>();
  for (const registration of registrations) {
    const dayKey = registration.createdAt.toISOString().slice(0, 10);
    const eventTrend =
      trendByEvent.get(registration.eventId) ?? new Map<string, number>();
    eventTrend.set(dayKey, (eventTrend.get(dayKey) ?? 0) + 1);
    trendByEvent.set(registration.eventId, eventTrend);
  }

  return events.map((event) => ({
    id: event.id,
    title: event.title,
    slug: event.slug,
    registrations: event.registeredCount,
    quota: event.quota,
    revenue: revenueByEvent.get(`${event.id}:${event.currency}`) ?? 0,
    currency: event.currency,
    trend: dayKeys.map((key) => trendByEvent.get(event.id)?.get(key) ?? 0),
  }));
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatChartDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatChartLabel(date: Date, index: number): string {
  if (index !== 0 && index !== 29 && index % 5 !== 0) return "";
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function StatCard({
  title,
  value,
  trend,
  trendDirection,
  hint,
  icon,
  tint,
  href,
}: {
  title: string;
  value: string;
  trend?: string;
  trendDirection?: "up" | "down";
  hint?: string;
  icon: ReactNode;
  tint: string;
  href: string;
}) {
  const hasTrend = trend !== undefined && trendDirection !== undefined;
  const isPositive = trendDirection === "up";
  const TrendIcon = isPositive ? ArrowUpRight : ArrowDownRight;

  return (
    <Link href={href} className="block min-w-0 rounded-lg bg-paper-white p-5 shadow-paper transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-deep-teal/30 focus-visible:outline-none">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-lichen-gray">{title}</p>
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-forest-ink/70 ${tint}`}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <p className="mt-1 font-heading text-3xl leading-none font-semibold tracking-[-0.03em] whitespace-nowrap text-forest-ink">
        {value}
      </p>
      {hasTrend ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span
            className={`inline-flex items-center gap-0.5 font-medium ${
              isPositive ? "text-success" : "text-danger"
            }`}
          >
            <TrendIcon className="size-3.5" aria-hidden="true" />
            {isPositive ? "+" : "-"}
            {trend}
          </span>
          <span className="text-stone">dari bulan lalu</span>
        </div>
      ) : hint ? (
        <p className="mt-4 text-xs text-stone">{hint}</p>
      ) : null}
    </Link>
  );
}

function EventsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl bg-paper-white/70"
          />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-paper-white/70" />
    </div>
  );
}
