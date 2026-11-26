import "server-only";

import type { EventStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export interface EventSearchHit {
  id: string;
  title: string;
  status: EventStatus;
  startAt: Date;
  timezone: string;
}

/**
 * Fast title/slug lookup for the header command palette.
 *
 * This intentionally skips `assertTenantRole` so the palette only needs one
 * database round trip after the session is resolved. The caller must pass a
 * tenant id taken from a verified membership, never from client input; see
 * `actions/workspace-search.ts`.
 */
export async function searchTenantEvents(
  tenantId: string,
  query: string,
  limit = 6,
): Promise<EventSearchHit[]> {
  return prisma.event.findMany({
    where: {
      tenantId,
      deletedAt: null,
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { slug: { contains: query, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      title: true,
      status: true,
      startAt: true,
      timezone: true,
    },
    orderBy: [{ startAt: "desc" }, { createdAt: "desc" }],
    take: limit,
  });
}
