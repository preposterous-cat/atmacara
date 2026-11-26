import "server-only";

import { AppError } from "@/lib/errors";
import type { Prisma } from "@/lib/generated/prisma/client";
import type {
  SubscriptionStatus,
  TenantStatus,
} from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * ============================================================================
 *  SUPER ADMIN SAAS OVERVIEW (/admin)
 * ============================================================================
 * Platform-wide metrics for the SaaS operator. Every query is unscoped by
 * tenant on purpose, so the service re-checks the caller's global role instead
 * of trusting the route guard alone.
 *
 * "Active tenant" means a tenant that is still operational: TRIAL, ACTIVE, or
 * PAST_DUE. Suspended, cancelled, archived, and soft-deleted tenants are
 * excluded from the headline count but still visible in the table if they were
 * created recently (so support staff can spot churn).
 */

const ACTIVE_TENANT_STATUSES = [
  "TRIAL",
  "ACTIVE",
  "PAST_DUE",
] as const satisfies readonly TenantStatus[];

const ACTIVE_SUBSCRIPTION_STATUSES = [
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
] as const satisfies readonly SubscriptionStatus[];

const RECENT_TENANT_LIMIT = 8;

export interface PlanDistributionEntry {
  planId: string;
  code: string;
  name: string;
  tenantCount: number;
}

export interface RecentTenantRow {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  planCode: string | null;
  planName: string | null;
  eventCount: number;
  registrationCount: number;
  createdAt: string;
}

export interface SaaSSummary {
  generatedAt: string;
  totals: {
    /** Operational tenants (TRIAL / ACTIVE / PAST_DUE). */
    activeTenants: number;
    /** Every non-deleted event in the platform, including drafts. */
    totalEvents: number;
    /** Every registration ever created. */
    totalRegistrations: number;
    /** Tenants whose current subscription is TRIALING / ACTIVE / PAST_DUE. */
    activeSubscriptions: number;
  };
  planDistribution: PlanDistributionEntry[];
  recentTenants: RecentTenantRow[];
}

/**
 * Returns the platform overview only for a SUPER_ADMIN. Throws FORBIDDEN for
 * anyone else so a future caller cannot accidentally expose SaaS metrics.
 */
export async function getSaaSSummary(userId: string): Promise<SaaSSummary> {
  const user = await prisma.user.findFirst({
    where: { id: userId, isActive: true, deletedAt: null },
    select: { globalRole: true },
  });

  if (!user || user.globalRole !== "SUPER_ADMIN") {
    throw new AppError(
      "FORBIDDEN",
      "Panel Super Admin hanya dapat diakses oleh administrator platform.",
    );
  }

  const activeTenantWhere = {
    deletedAt: null,
    status: { in: [...ACTIVE_TENANT_STATUSES] },
  } satisfies Prisma.TenantWhereInput;

  const [
    activeTenants,
    totalEvents,
    totalRegistrations,
    plans,
    activeSubscriptions,
    tenantRows,
  ] = await Promise.all([
    prisma.tenant.count({ where: activeTenantWhere }),
    prisma.event.count({ where: { deletedAt: null } }),
    prisma.registration.count(),
    prisma.plan.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, code: true, name: true, isActive: true },
    }),
    prisma.subscription.findMany({
      where: {
        status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] },
        tenant: { deletedAt: null },
      },
      // Newest first within each tenant so the first row is the current plan.
      orderBy: [{ tenantId: "asc" }, { createdAt: "desc" }],
      select: { tenantId: true, planId: true },
    }),
    prisma.tenant.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: RECENT_TENANT_LIMIT,
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        createdAt: true,
        _count: { select: { events: true, registrations: true } },
        subscriptions: {
          where: { status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { plan: { select: { code: true, name: true } } },
        },
      },
    }),
  ]);

  // A tenant may have several historical subscription rows; only the newest
  // active one counts toward the current plan distribution.
  const currentPlanByTenant = new Map<string, string>();

  for (const subscription of activeSubscriptions) {
    if (!currentPlanByTenant.has(subscription.tenantId)) {
      currentPlanByTenant.set(subscription.tenantId, subscription.planId);
    }
  }

  const tenantCountByPlan = new Map<string, number>();

  for (const planId of currentPlanByTenant.values()) {
    tenantCountByPlan.set(planId, (tenantCountByPlan.get(planId) ?? 0) + 1);
  }

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      activeTenants,
      totalEvents,
      totalRegistrations,
      activeSubscriptions: currentPlanByTenant.size,
    },
    planDistribution: plans
      // Keep every public/active plan (so zero-usage plans are visible) and any
      // retired plan that still has tenants on it.
      .filter(
        (plan) => plan.isActive || (tenantCountByPlan.get(plan.id) ?? 0) > 0,
      )
      .map((plan) => ({
        planId: plan.id,
        code: plan.code,
        name: plan.name,
        tenantCount: tenantCountByPlan.get(plan.id) ?? 0,
      })),
    recentTenants: tenantRows.map((tenant) => {
      const subscription = tenant.subscriptions[0] ?? null;

      return {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        status: tenant.status,
        planCode: subscription?.plan.code ?? null,
        planName: subscription?.plan.name ?? null,
        eventCount: tenant._count.events,
        registrationCount: tenant._count.registrations,
        createdAt: tenant.createdAt.toISOString(),
      };
    }),
  };
}
