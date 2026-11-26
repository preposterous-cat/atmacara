import { connection } from "next/server";

import { NotificationBell } from "@/components/dashboard/notification-bell";
import { requireDashboardViewer } from "@/lib/auth/access";
import { getSidebarBadges } from "@/services/nav-badges";

/**
 * Async server component. Reads the session and counters, so the layout keeps
 * it inside a <Suspense> boundary.
 */
export async function HeaderNotifications() {
  await connection();

  const viewer = await requireDashboardViewer();
  const badges = await getSidebarBadges({
    tenantId: viewer.tenant.id,
    userId: viewer.user.id,
    userEmail: viewer.user.email,
  });

  return <NotificationBell initialBadges={badges} />;
}
