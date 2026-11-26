import "server-only";

import type { Prisma } from "@/lib/generated/prisma/client";
import type {
  EventStatus,
  EventType,
  OnlinePlatform,
} from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * ============================================================================
 *  PUBLIC EVENT CATALOG (/events)
 * ============================================================================
 * Cross-tenant directory of events that an anonymous visitor may browse. The
 * projection is intentionally public-safe: no meeting credentials, organizer
 * contact details, or staff data are selected.
 *
 * Visibility rules:
 *   - `isPublic` is enabled,
 *   - the event is not a draft/archived/cancelled record,
 *   - it has not finished yet (`endAt >= now`),
 *   - its tenant is not suspended, cancelled, or archived.
 *
 * Results are ordered by the nearest start time so ongoing events appear first.
 */

/** Upper bound keeps the landing page payload predictable as the platform grows. */
export const PUBLIC_CATALOG_LIMIT = 60;

const VISIBLE_EVENT_STATUSES = [
  "PUBLISHED",
  "REGISTRATION_CLOSED",
  "ONGOING",
] as const satisfies readonly EventStatus[];

const INACTIVE_TENANT_STATUSES = [
  "SUSPENDED",
  "CANCELLED",
  "ARCHIVED",
] as const;

export interface PublicCatalogEvent {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  type: EventType;
  status: EventStatus;
  timezone: string;
  startAt: string;
  endAt: string;
  coverImageUrl: string | null;
  themeColor: string | null;
  onlinePlatform: OnlinePlatform | null;
  venueName: string | null;
  venueCity: string | null;
  quota: number | null;
  registeredCount: number;
  remainingQuota: number | null;
  isPaid: boolean;
  price: string;
  currency: string;
  tenant: { name: string; slug: string };
}

export interface PublicEventsCatalog {
  items: PublicCatalogEvent[];
  /** Total matching events, which may exceed `items.length` when capped. */
  total: number;
  limit: number;
}

const catalogSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  type: true,
  status: true,
  timezone: true,
  startAt: true,
  endAt: true,
  coverImageUrl: true,
  themeColor: true,
  onlinePlatform: true,
  venueName: true,
  venueCity: true,
  quota: true,
  registeredCount: true,
  isPaid: true,
  price: true,
  currency: true,
  tenant: { select: { name: true, slug: true } },
} satisfies Prisma.EventSelect;

type CatalogRow = Prisma.EventGetPayload<{ select: typeof catalogSelect }>;

function toCatalogEvent(event: CatalogRow): PublicCatalogEvent {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    summary: event.summary,
    type: event.type,
    status: event.status,
    timezone: event.timezone,
    startAt: event.startAt.toISOString(),
    endAt: event.endAt.toISOString(),
    coverImageUrl: event.coverImageUrl,
    themeColor: event.themeColor,
    onlinePlatform: event.onlinePlatform,
    venueName: event.venueName,
    venueCity: event.venueCity,
    quota: event.quota,
    registeredCount: event.registeredCount,
    remainingQuota:
      event.quota === null
        ? null
        : Math.max(0, event.quota - event.registeredCount),
    isPaid: event.isPaid,
    price: event.price.toString(),
    currency: event.currency,
    tenant: event.tenant,
  };
}

/**
 * Loads the public catalog. The caller must run this at request time (e.g.
 * after `connection()`), because `now` changes continuously.
 */
export async function getPublicEventsCatalog(
  now = new Date(),
): Promise<PublicEventsCatalog> {
  const where = {
    deletedAt: null,
    isPublic: true,
    status: { in: [...VISIBLE_EVENT_STATUSES] },
    endAt: { gte: now },
    tenant: {
      deletedAt: null,
      status: { notIn: [...INACTIVE_TENANT_STATUSES] },
    },
  } satisfies Prisma.EventWhereInput;

  const [rows, total] = await Promise.all([
    prisma.event.findMany({
      where,
      select: catalogSelect,
      orderBy: [{ startAt: "asc" }, { title: "asc" }],
      take: PUBLIC_CATALOG_LIMIT,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    items: rows.map(toCatalogEvent),
    total,
    limit: PUBLIC_CATALOG_LIMIT,
  };
}
