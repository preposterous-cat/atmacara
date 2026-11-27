import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  CalendarRange,
  CreditCard,
  ShieldCheck,
  Users,
  Building2,
} from "lucide-react";

import { PetalMark } from "@/components/site/brand-mark";
import { Badge } from "@/components/ui/badge";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { RoleNav } from "@/components/auth/role-nav";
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
import { requireSuperAdminViewer } from "@/lib/auth/access";
import { isAppError } from "@/lib/errors";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import type { TenantStatus } from "@/lib/generated/prisma/enums";
import {
  getSaaSSummary,
  type PlanDistributionEntry,
  type RecentTenantRow,
  type SaaSSummary,
} from "@/services/admin";

export const metadata: Metadata = {
  title: "Panel Super Admin",
  description:
    "Ringkasan platform, distribusi paket langganan, dan tenant terbaru.",
  robots: { index: false, follow: false },
};

const TENANT_STATUS_LABELS: Record<TenantStatus, string> = {
  TRIAL: "Trial",
  ACTIVE: "Aktif",
  PAST_DUE: "Jatuh tempo",
  SUSPENDED: "Ditangguhkan",
  CANCELLED: "Dibatalkan",
  ARCHIVED: "Diarsipkan",
};

const TENANT_STATUS_VARIANTS: Record<
  TenantStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  TRIAL: "secondary",
  ACTIVE: "default",
  PAST_DUE: "destructive",
  SUSPENDED: "destructive",
  CANCELLED: "outline",
  ARCHIVED: "outline",
};

export default function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col bg-parchment">
      <header className="border-b border-line bg-parchment/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="flex items-center gap-2 font-heading text-base font-medium text-forest-ink"
            >
              <PetalMark className="size-6" />
              Atmacara
            </Link>
            <Badge variant="secondary" className="gap-1">
              <ShieldCheck className="size-3" />
              Super Admin
            </Badge>
          </div>
          <nav className="flex items-center gap-1.5">
            <Link
              href="/events"
              className={buttonVariants({ variant: "ghost" })}
              title="Direktori event publik"
            >
              <CalendarRange className="size-4" />
              <span className="hidden sm:inline">Direktori</span>
            </Link>
            <Suspense fallback={null}>
              <RoleNav current="admin" />
            </Suspense>
            <SignOutButton className="gap-2 text-muted-foreground" />
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 md:py-10">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-medium tracking-[-0.024em] text-forest-ink md:text-[47px] md:leading-[1]">
            Panel Super Admin
          </h1>
          <p className="text-sm text-lichen-gray">
            Ringkasan seluruh tenant, event, peserta, dan paket langganan
            platform.
          </p>
        </div>

        <Suspense fallback={<AdminSkeleton />}>
          <AdminSection />
        </Suspense>
      </main>

      <footer className="border-t border-line py-4">
        <p className="text-center text-xs text-mist">
          Area terbatas · hanya untuk administrator platform
        </p>
      </footer>
    </div>
  );
}

async function AdminSection() {
  // Session and SaaS metrics are request-scoped and must never be prerendered.
  await connection();

  // Platform authority: SUPER_ADMIN only. Everyone else is sent to the surface
  // their own role can actually use, not to a dead-end dashboard.
  const viewer = await requireSuperAdminViewer();

  let summary: SaaSSummary;

  try {
    summary = await getSaaSSummary(viewer.user.id);
  } catch (error) {
    if (isAppError(error) && error.code === "FORBIDDEN") {
      // The guard above already verified the role, so this is an inconsistent
      // state. Fall back to the public site instead of bouncing between guarded
      // routes.
      redirect("/");
    }

    throw error;
  }

  const totalActiveSubscriptions = summary.totals.activeSubscriptions;
  const maxPlanCount = Math.max(
    1,
    ...summary.planDistribution.map((plan) => plan.tenantCount),
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Tenant aktif"
          value={formatNumber(summary.totals.activeTenants)}
          description="Trial, aktif, dan jatuh tempo"
          icon={<Building2 className="size-4" />}
        />
        <StatCard
          title="Total event"
          value={formatNumber(summary.totals.totalEvents)}
          description="Seluruh sistem, termasuk draft"
          icon={<CalendarRange className="size-4" />}
        />
        <StatCard
          title="Total registrasi"
          value={formatNumber(summary.totals.totalRegistrations)}
          description="Seluruh peserta terdaftar"
          icon={<Users className="size-4" />}
        />
        <StatCard
          title="Langganan aktif"
          value={formatNumber(summary.totals.activeSubscriptions)}
          description="Tenant dengan paket berjalan"
          icon={<CreditCard className="size-4" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Distribusi paket</CardTitle>
            <CardDescription>
              Paket yang sedang dipakai tenant (langganan aktif).
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {summary.planDistribution.length === 0 ? (
              <p className="rounded-xl border border-dashed border-lichen-gray/35 px-4 py-8 text-center text-sm text-mist">
                Belum ada paket langganan yang dikonfigurasi.
              </p>
            ) : (
              <ul className="space-y-4">
                {summary.planDistribution.map((plan) => (
                  <PlanBar
                    key={plan.planId}
                    plan={plan}
                    maxCount={maxPlanCount}
                    total={totalActiveSubscriptions}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Tenant terbaru</CardTitle>
            <CardDescription>
              {summary.recentTenants.length === 0
                ? "Belum ada tenant yang terdaftar."
                : `${formatNumber(summary.recentTenants.length)} tenant terakhir bergabung.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            {summary.recentTenants.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                Belum ada tenant.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">Tenant</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Paket</TableHead>
                    <TableHead className="text-right">Event</TableHead>
                    <TableHead className="text-right">Registrasi</TableHead>
                    <TableHead className="pr-6 text-right">
                      Bergabung
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.recentTenants.map((tenant) => (
                    <TenantRow key={tenant.id} tenant={tenant} />
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="text-right text-xs text-muted-foreground">
        Diperbarui {formatDateTime(summary.generatedAt)} WIB
      </p>
    </div>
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
        <CardTitle className="truncate text-2xl">{value}</CardTitle>
        <CardDescription className="truncate">{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}

function PlanBar({
  plan,
  maxCount,
  total,
}: {
  plan: PlanDistributionEntry;
  maxCount: number;
  total: number;
}) {
  const percent = total > 0 ? Math.round((plan.tenantCount / total) * 100) : 0;
  const width = Math.round((plan.tenantCount / maxCount) * 100);

  return (
    <li className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate font-medium">{plan.name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatNumber(plan.tenantCount)} tenant · {percent}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-parchment">
        <div
          className="h-full rounded-full bg-deep-forest"
          style={{ width: `${width}%` }}
        />
      </div>
      <p className="font-mono text-[0.65rem] tracking-wide text-muted-foreground uppercase">
        {plan.code}
      </p>
    </li>
  );
}

function TenantRow({ tenant }: { tenant: RecentTenantRow }) {
  return (
    <TableRow>
      <TableCell className="max-w-[16rem] pl-6 whitespace-normal">
        <p className="truncate font-medium">{tenant.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          /{tenant.slug}
        </p>
      </TableCell>
      <TableCell>
        <Badge variant={TENANT_STATUS_VARIANTS[tenant.status]}>
          {TENANT_STATUS_LABELS[tenant.status]}
        </Badge>
      </TableCell>
      <TableCell className="whitespace-normal">
        {tenant.planName ? (
          <span className="inline-flex items-center gap-1.5">
            <CreditCard className="size-3.5 text-muted-foreground" />
            {tenant.planName}
          </span>
        ) : (
          <span className="text-muted-foreground">Tanpa paket</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {formatNumber(tenant.eventCount)}
      </TableCell>
      <TableCell className="text-right">
        {formatNumber(tenant.registrationCount)}
      </TableCell>
      <TableCell className="pr-6 text-right whitespace-nowrap text-muted-foreground">
        {formatDate(tenant.createdAt)}
      </TableCell>
    </TableRow>
  );
}

function AdminSkeleton() {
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
      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="h-80 animate-pulse rounded-xl bg-paper-white/70" />
        <div className="h-80 animate-pulse rounded-xl bg-paper-white/70" />
      </div>
    </div>
  );
}
