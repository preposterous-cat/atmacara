import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import { getDashboardTenant, type DashboardTenant } from "@/lib/auth/tenant";

/**
 * One resolved identity per request: the platform role from `User.globalRole`
 * plus the tenant workspace resolved from `Membership`.
 *
 * Authority model (see prisma/schema.prisma):
 * - `SUPER_ADMIN`  → platform console only (`/admin`).
 * - `Membership`   → organizer workspace (`/dashboard`) with a tenant role.
 * - No membership  → public attendee (`/my-tickets`).
 *
 * A SUPER_ADMIN may also hold a membership, in which case both surfaces are
 * available — but the console stays the default home so platform work never
 * gets buried inside a tenant dashboard.
 */
export interface Viewer {
  user: CurrentUser;
  tenant: DashboardTenant | null;
  isSuperAdmin: boolean;
}

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const user = await getCurrentUser();

  if (!user) return null;

  const tenant = await getDashboardTenant();

  return {
    user,
    tenant,
    isSuperAdmin: user.globalRole === "SUPER_ADMIN",
  };
});

/** Default landing surface for a signed-in viewer. */
export function getViewerHome(viewer: Viewer): string {
  if (viewer.isSuperAdmin) return "/admin";
  if (viewer.tenant) return "/dashboard";
  return "/my-tickets";
}

/** Path an unauthenticated visitor should return to after signing in. */
export function getLoginHref(returnTo: string): string {
  return `/login?next=${encodeURIComponent(returnTo)}`;
}

/** Guard for platform console routes (`/admin/*`). */
export async function requireSuperAdminViewer(): Promise<Viewer> {
  const viewer = await getViewer();

  if (!viewer) redirect(getLoginHref("/admin"));

  if (!viewer.isSuperAdmin) redirect(getViewerHome(viewer));

  return viewer;
}

/**
 * Guard for organizer routes (`/dashboard/*`).
 *
 * The organizer workspace is tenant-scoped: without an active membership the
 * only sensible surfaces are the platform console (for SUPER_ADMIN) or the
 * attendee ticket portal. This prevents an attendee or a membership-less
 * platform admin from landing in organizer chrome.
 */
export async function requireDashboardViewer(): Promise<
  Viewer & { tenant: DashboardTenant }
> {
  const viewer = await getViewer();

  if (!viewer) redirect(getLoginHref("/dashboard"));

  if (!viewer.tenant) {
    redirect(viewer.isSuperAdmin ? "/admin" : "/my-tickets");
  }

  return { ...viewer, tenant: viewer.tenant };
}
