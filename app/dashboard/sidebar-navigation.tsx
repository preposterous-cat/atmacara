import { connection } from "next/server";

import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { requireDashboardViewer } from "@/lib/auth/access";
import { getSidebarBadges } from "@/services/nav-badges";

/**
 * Async server component. Reads the session, the active tenant and the badge
 * counters, so the layout keeps it inside a <Suspense> boundary.
 */
export async function SidebarNavigation() {
  await connection();

  const viewer = await requireDashboardViewer();
  const badges = await getSidebarBadges({
    tenantId: viewer.tenant.id,
    userId: viewer.user.id,
    userEmail: viewer.user.email,
  });

  return <SidebarNav initialBadges={badges} role={viewer.tenant.role} />;
}
