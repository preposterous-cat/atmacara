import "server-only";

import type { SidebarBadges } from "@/lib/dashboard-badges";
import { prisma } from "@/lib/prisma";

/**
 * Small, tenant-scoped counters for the sidebar and the notification bell.
 *
 * Each counter maps to something the account can actually act on:
 * - `pendingApprovals`  registrations waiting for organizer approval
 * - `draftEvents`       unpublished events that still need work
 * - `pendingPayments`   the viewer's own tickets with an unfinished payment
 *
 * They are intentionally separate from the page data so a cheap poll can
 * refresh the badges without reloading the whole workspace.
 */

export async function getSidebarBadges({
  tenantId,
  userId,
  userEmail,
}: {
  tenantId: string;
  userId: string;
  userEmail: string;
}): Promise<SidebarBadges> {
  const email = userEmail.trim().toLowerCase();

  const [pendingApprovals, draftEvents, pendingPayments] =
    await prisma.$transaction([
      prisma.registration.count({
        where: {
          tenantId,
          status: "PENDING_APPROVAL",
          event: {
            deletedAt: null,
            status: { notIn: ["CANCELLED", "ARCHIVED", "COMPLETED"] },
          },
        },
      }),
      prisma.event.count({
        where: { tenantId, status: "DRAFT", deletedAt: null },
      }),
      prisma.registration.count({
        where: {
          status: "PENDING_PAYMENT",
          event: {
            deletedAt: null,
            status: { notIn: ["CANCELLED", "ARCHIVED", "COMPLETED"] },
          },
          OR: [
            { userId },
            ...(email.length > 0 ? [{ attendeeEmail: email }] : []),
          ],
        },
      }),
    ]);

  return { pendingApprovals, draftEvents, pendingPayments };
}
