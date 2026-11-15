import "server-only";

import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import type { TenantRole } from "@/lib/generated/prisma/enums";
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
 * Sprint 3 scoping note: a user can belong to multiple tenants, but there is no
 * tenant switcher yet. We pick the highest-privilege active membership
 * (OWNER → ADMIN → ORGANIZER → STAFF → FINANCE, matching the enum order) and the
 * oldest one as a tie-breaker. Replace this with an explicit active-tenant
 * cookie / route segment when the switcher ships.
 */
export async function getDashboardTenant(): Promise<DashboardTenant | null> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const membership = await prisma.membership.findFirst({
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
