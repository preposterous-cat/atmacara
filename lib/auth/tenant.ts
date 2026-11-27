import "server-only";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";

import { getCurrentUser } from "@/lib/auth/session";
import type { TenantRole } from "@/lib/generated/prisma/enums";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface DashboardTenant {
  id: string;
  name: string;
  slug: string;
  role: TenantRole;
}

/**
 * Resolves the tenant for the organizer dashboard.
 *
 * The active tenant cookie is only a preference; membership is revalidated on
 * every request and never grants authority by itself.
 */
export async function getDashboardTenant(): Promise<DashboardTenant | null> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const activeMembershipWhere: Prisma.MembershipWhereInput = {
    userId: user.id,
    status: "ACTIVE" as const,
    tenant: {
      deletedAt: null,
      status: { notIn: ["SUSPENDED", "CANCELLED", "ARCHIVED"] },
    },
  };
  const cookieStore = await cookies();
  const activeTenantId = cookieStore.get(`atmacara-active-tenant-${user.id}`)?.value;
  const selected = activeTenantId
    ? await prisma.membership.findFirst({
        where: { ...activeMembershipWhere, tenantId: activeTenantId },
        select: {
          role: true,
          tenant: { select: { id: true, name: true, slug: true } },
        },
      })
    : null;
  const membership = selected ?? await prisma.membership.findFirst({
    where: activeMembershipWhere,
    select: {
      role: true,
      tenant: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  if (!membership) return null;

  return {
    id: membership.tenant.id,
    name: membership.tenant.name,
    slug: membership.tenant.slug,
    role: membership.role,
  };
}

export async function listDashboardTenants() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  const memberships = await prisma.membership.findMany({
    where: {
      userId: user.id,
      status: "ACTIVE",
      tenant: {
        deletedAt: null,
        status: { notIn: ["SUSPENDED", "CANCELLED", "ARCHIVED"] },
      },
    },
    select: {
      role: true,
      tenant: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [{ createdAt: "asc" }],
  });
  return memberships.map(({ tenant, role }) => ({ ...tenant, role }));
}
