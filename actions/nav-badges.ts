"use server";

import { runAction, type ActionResult } from "@/lib/action-result";
import { getViewer } from "@/lib/auth/access";
import type { SidebarBadges } from "@/lib/dashboard-badges";
import { AppError } from "@/lib/errors";
import { getSidebarBadges } from "@/services/nav-badges";

/**
 * Refreshes the sidebar counters from the client without a page reload.
 *
 * This deliberately does not call the route guard: a guard redirects, and a
 * redirect is a control-flow error that `runAction` would swallow. An expired
 * session simply returns a failure and the client keeps its last known values.
 */
export async function loadSidebarBadgesAction(): Promise<
  ActionResult<SidebarBadges>
> {
  return runAction(async () => {
    const viewer = await getViewer();

    if (!viewer) {
      throw new AppError("UNAUTHORIZED", "Sesi Anda sudah berakhir.");
    }

    if (!viewer.tenant) {
      throw new AppError("FORBIDDEN", "Ruang kerja tidak ditemukan.");
    }

    return getSidebarBadges({
      tenantId: viewer.tenant.id,
      userId: viewer.user.id,
      userEmail: viewer.user.email,
    });
  });
}
