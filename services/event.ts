import "server-only";

import { randomBytes } from "node:crypto";

import { assertTenantRole, EVENT_MANAGER_ROLES, TENANT_MEMBER_ROLES } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import type { Prisma } from "@/lib/generated/prisma/client";
import { Prisma as PrismaNamespace } from "@/lib/generated/prisma/client";
import type {
  EventStatus,
  EventType,
  OnlinePlatform,
} from "@/lib/generated/prisma/enums";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import { sanitizeMarkdown } from "@/lib/markdown";

// ============================================================================
//  TYPES
// ============================================================================

export interface CreateEventInput {
  title: string;
  slug?: string;
  summary?: string | null;
  description?: string | null;
  type: EventType;
  timezone?: string;

  startAt: Date;
  endAt: Date;
  registrationOpensAt?: Date | null;
  registrationClosesAt?: Date | null;

  quota?: number | null;
  waitlistEnabled?: boolean;
  requiresApproval?: boolean;

  isPaid?: boolean;
  price?: number | string | PrismaNamespace.Decimal;
  currency?: string;

  onlinePlatform?: OnlinePlatform | null;
  meetingUrl?: string | null;
  meetingPassword?: string | null;

  venueName?: string | null;
  venueAddress?: string | null;
  venueCity?: string | null;
  venueProvince?: string | null;
  venuePostalCode?: string | null;
  venueCountry?: string;
  latitude?: number | string | PrismaNamespace.Decimal | null;
  longitude?: number | string | PrismaNamespace.Decimal | null;
  mapsUrl?: string | null;

  coverImageUrl?: string | null;
  virtualBackgroundUrl?: string | null;
  themeColor?: string | null;

  isPublic?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;

  registrationForm?: Prisma.InputJsonValue | null;
}

/**
 * Slug is immutable after creation: published event links, QR emails and SEO
 * are already pointing at it. Use a dedicated "change slug" feature (with
 * redirects) if that ever becomes a requirement.
 */
export type UpdateEventInput = Partial<Omit<CreateEventInput, "slug">> & {
  /** Optional optimistic-lock guard against concurrent organizer edits. */
  expectedVersion?: number;
};

export interface ListEventsInput {
  status?: EventStatus;
  search?: string;
  page?: number;
  pageSize?: number;
  includeArchived?: boolean;
}

export interface EventSummary {
  id: string;
  tenantId: string;
  tenantSlug: string;
  slug: string;
  title: string;
  status: EventStatus;
  type: EventType;
  timezone: string;
  startAt: string;
  endAt: string;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  quota: number | null;
  registeredCount: number;
  remainingQuota: number | null;
  waitlistEnabled: boolean;
  requiresApproval: boolean;
  isPaid: boolean;
  price: string;
  currency: string;
  isPublic: boolean;
  venueName: string | null;
  venueCity: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListEventsResult {
  items: EventSummary[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * Authorized dashboard projection used by the detail and edit pages. Includes
 * fields that must never reach the public landing page (meeting credentials)
 * and the optimistic-lock version for concurrent edits.
 */
export interface EventDetail extends EventSummary {
  summary: string | null;
  description: string | null;
  onlinePlatform: OnlinePlatform | null;
  meetingUrl: string | null;
  meetingPassword: string | null;
  coverImageUrl: string | null;
  virtualBackgroundUrl: string | null;
  themeColor: string | null;
  version: number;
}

/** Why the public registration form is (not) available. */
export type PublicRegistrationState =
  | "OPEN"
  | "NOT_YET"
  | "CLOSED"
  | "FULL";

/** Public-safe projection of an event. Never includes internal/staff fields. */
export interface PublicEventDetail {
  id: string;
  tenant: { name: string; slug: string };
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  type: EventType;
  status: EventStatus;
  timezone: string;
  startAt: string;
  endAt: string;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  quota: number | null;
  registeredCount: number;
  remainingQuota: number | null;
  waitlistEnabled: boolean;
  requiresApproval: boolean;
  isPaid: boolean;
  price: string;
  currency: string;
  onlinePlatform: OnlinePlatform | null;
  venueName: string | null;
  venueAddress: string | null;
  venueCity: string | null;
  venueProvince: string | null;
  venueCountry: string;
  mapsUrl: string | null;
  coverImageUrl: string | null;
  themeColor: string | null;
  registrationState: PublicRegistrationState;
  hasStarted: boolean;
}

// ============================================================================
//  HELPERS
// ============================================================================

const eventSummarySelect = {
  id: true,
  tenantId: true,
  tenant: { select: { slug: true } },
  slug: true,
  title: true,
  status: true,
  type: true,
  timezone: true,
  startAt: true,
  endAt: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
  quota: true,
  registeredCount: true,
  waitlistEnabled: true,
  requiresApproval: true,
  isPaid: true,
  price: true,
  currency: true,
  isPublic: true,
  venueName: true,
  venueCity: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.EventSelect;

type EventSummaryRow = Prisma.EventGetPayload<{
  select: typeof eventSummarySelect;
}>;

const eventDetailSelect = {
  ...eventSummarySelect,
  summary: true,
  description: true,
  onlinePlatform: true,
  meetingUrl: true,
  meetingPassword: true,
  coverImageUrl: true,
  virtualBackgroundUrl: true,
  themeColor: true,
  version: true,
} satisfies Prisma.EventSelect;

type EventDetailRow = Prisma.EventGetPayload<{
  select: typeof eventDetailSelect;
}>;

const MAX_SLUG_LENGTH = 120;
const SLUG_SUFFIX_LENGTH = 8;
const MAX_SLUG_ATTEMPTS = 5;
const MAX_PAGE_SIZE = 100;

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function toEventSummary(event: EventSummaryRow): EventSummary {
  return {
    id: event.id,
    tenantId: event.tenantId,
    tenantSlug: event.tenant.slug,
    slug: event.slug,
    title: event.title,
    status: event.status,
    type: event.type,
    timezone: event.timezone,
    startAt: event.startAt.toISOString(),
    endAt: event.endAt.toISOString(),
    registrationOpensAt: toIso(event.registrationOpensAt),
    registrationClosesAt: toIso(event.registrationClosesAt),
    quota: event.quota,
    registeredCount: event.registeredCount,
    remainingQuota:
      event.quota === null
        ? null
        : Math.max(0, event.quota - event.registeredCount),
    waitlistEnabled: event.waitlistEnabled,
    requiresApproval: event.requiresApproval,
    isPaid: event.isPaid,
    price: event.price.toString(),
    currency: event.currency,
    isPublic: event.isPublic,
    venueName: event.venueName,
    venueCity: event.venueCity,
    publishedAt: toIso(event.publishedAt),
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

function toEventDetail(event: EventDetailRow): EventDetail {
  return {
    ...toEventSummary(event),
    summary: event.summary,
    description: event.description,
    onlinePlatform: event.onlinePlatform,
    meetingUrl: event.meetingUrl,
    meetingPassword: event.meetingPassword,
    coverImageUrl: event.coverImageUrl,
    virtualBackgroundUrl: event.virtualBackgroundUrl,
    themeColor: event.themeColor,
    version: event.version,
  };
}

/** Online credentials only make sense for ONLINE / HYBRID events. */
function isOnlineEvent(type: EventType): boolean {
  return type === "ONLINE" || type === "HYBRID";
}

/**
 * Diacritic-insensitive ASCII slug. Falls back to `event` for titles written
 * entirely in a non-Latin script; the unique-suffix loop below still makes the
 * result unique.
 */
export function slugify(value: string): string {
  const base = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH - SLUG_SUFFIX_LENGTH - 1);

  return base || "event";
}

function compact<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as T;
}

function toDecimal(
  value: number | string | PrismaNamespace.Decimal,
  label: string,
): PrismaNamespace.Decimal {
  try {
    const decimal = new PrismaNamespace.Decimal(value);

    if (decimal.isNegative()) {
      throw new Error("negative");
    }

    return decimal;
  } catch {
    throw new AppError("VALIDATION", `${label} tidak valid.`);
  }
}

function toOptionalDecimal(
  value: number | string | PrismaNamespace.Decimal | null | undefined,
  label: string,
): PrismaNamespace.Decimal | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return toDecimal(value, label);
}

function validateEventWindow(input: {
  startAt: Date;
  endAt: Date;
  registrationOpensAt?: Date | null;
  registrationClosesAt?: Date | null;
  quota?: number | null;
  isPaid: boolean;
  price: PrismaNamespace.Decimal;
  currency: string;
}): void {
  const { startAt, endAt, registrationOpensAt, registrationClosesAt } = input;

  if (
    !(startAt instanceof Date) ||
    Number.isNaN(startAt.getTime()) ||
    !(endAt instanceof Date) ||
    Number.isNaN(endAt.getTime())
  ) {
    throw new AppError("VALIDATION", "Waktu mulai/selesai event tidak valid.");
  }

  if (endAt.getTime() <= startAt.getTime()) {
    throw new AppError(
      "VALIDATION",
      "Waktu selesai harus setelah waktu mulai.",
    );
  }

  if (
    registrationOpensAt &&
    registrationClosesAt &&
    registrationClosesAt.getTime() <= registrationOpensAt.getTime()
  ) {
    throw new AppError(
      "VALIDATION",
      "Penutupan pendaftaran harus setelah pembukaan pendaftaran.",
    );
  }

  if (registrationClosesAt && registrationClosesAt.getTime() > endAt.getTime()) {
    throw new AppError(
      "VALIDATION",
      "Pendaftaran harus ditutup paling lambat saat event selesai.",
    );
  }

  if (registrationOpensAt && registrationOpensAt.getTime() > endAt.getTime()) {
    throw new AppError(
      "VALIDATION",
      "Pembukaan pendaftaran tidak boleh melewati waktu selesai event.",
    );
  }

  if (
    input.quota !== null &&
    input.quota !== undefined &&
    (!Number.isInteger(input.quota) || input.quota < 0)
  ) {
    throw new AppError(
      "VALIDATION",
      "Kuota harus berupa bilangan bulat 0 atau lebih.",
    );
  }

  if (input.isPaid && input.price.lessThanOrEqualTo(0)) {
    throw new AppError(
      "VALIDATION",
      "Harga wajib lebih dari 0 untuk event berbayar.",
    );
  }

  if (!/^[A-Z]{3}$/.test(input.currency)) {
    throw new AppError("VALIDATION", "Mata uang harus kode ISO 4217 (3 huruf).");
  }
}

async function findEventOrThrow(
  eventId: string,
): Promise<{ id: string; tenantId: string }> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { id: true, tenantId: true },
  });

  if (!event) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  return event;
}

async function getSummaryOrThrow(
  eventId: string,
  tenantId: string,
  options: { includeDeleted?: boolean } = {},
): Promise<EventSummary> {
  const event = await prisma.event.findFirst({
    where: compact({
      id: eventId,
      tenantId,
      deletedAt: options.includeDeleted ? undefined : null,
    }),
    select: eventSummarySelect,
  });

  if (!event) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  return toEventSummary(event);
}

async function getDetailOrThrow(
  eventId: string,
  tenantId: string,
): Promise<EventDetail> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, tenantId, deletedAt: null },
    select: eventDetailSelect,
  });

  if (!event) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  return toEventDetail(event);
}

// ============================================================================
//  CREATE
// ============================================================================

export async function createEvent(
  input: CreateEventInput,
  tenantId: string,
  userId: string,
): Promise<EventSummary> {
  await assertTenantRole(prisma, {
    tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  const price = toDecimal(input.price ?? 0, "Harga tiket");
  const currency = (input.currency ?? "IDR").toUpperCase();
  const online = isOnlineEvent(input.type);

  validateEventWindow({
    startAt: input.startAt,
    endAt: input.endAt,
    registrationOpensAt: input.registrationOpensAt,
    registrationClosesAt: input.registrationClosesAt,
    quota: input.quota,
    isPaid: input.isPaid ?? false,
    price,
    currency,
  });

  const baseData = compact({
    tenantId,
    createdById: userId,
    title: input.title.trim(),
    summary: input.summary?.trim() || null,
    description: sanitizeMarkdown(input.description),
    type: input.type,
    timezone: input.timezone ?? "Asia/Jakarta",
    startAt: input.startAt,
    endAt: input.endAt,
    registrationOpensAt: input.registrationOpensAt ?? null,
    registrationClosesAt: input.registrationClosesAt ?? null,
    quota: input.quota ?? null,
    waitlistEnabled: input.waitlistEnabled ?? false,
    requiresApproval: input.requiresApproval ?? false,
    isPaid: input.isPaid ?? false,
    price,
    currency,
    onlinePlatform: online ? (input.onlinePlatform ?? null) : null,
    meetingUrl: online ? input.meetingUrl?.trim() || null : null,
    meetingPassword: online ? input.meetingPassword?.trim() || null : null,
    venueName: input.venueName ?? null,
    venueAddress: input.venueAddress ?? null,
    venueCity: input.venueCity ?? null,
    venueProvince: input.venueProvince ?? null,
    venuePostalCode: input.venuePostalCode ?? null,
    venueCountry: input.venueCountry ?? "ID",
    latitude: toOptionalDecimal(input.latitude, "Latitude") ?? null,
    longitude: toOptionalDecimal(input.longitude, "Longitude") ?? null,
    mapsUrl: input.mapsUrl ?? null,
    coverImageUrl: input.coverImageUrl ?? null,
    virtualBackgroundUrl: input.virtualBackgroundUrl ?? null,
    themeColor: input.themeColor ?? null,
    isPublic: input.isPublic ?? true,
    seoTitle: input.seoTitle ?? null,
    seoDescription: input.seoDescription ?? null,
    ...(input.registrationForm === undefined
      ? {}
      : {
          registrationForm:
            input.registrationForm === null
              ? PrismaNamespace.DbNull
              : input.registrationForm,
        }),
  });

  const baseSlug = slugify(input.slug?.trim() || input.title);

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
    const slug =
      attempt === 0
        ? baseSlug
        : `${baseSlug.slice(0, MAX_SLUG_LENGTH - SLUG_SUFFIX_LENGTH - 1)}-${randomBytes(4).toString("hex")}`;

    try {
      const event = await prisma.event.create({
        data: { ...baseData, slug },
        select: eventSummarySelect,
      });

      return toEventSummary(event);
    } catch (error) {
      // Only (tenantId, slug) and the uuid PK are unique on create; a uuid
      // collision is impossible in practice, so retrying is always safe here.
      if (isUniqueViolation(error)) continue;
      throw error;
    }
  }

  throw new AppError(
    "CONFLICT",
    "Slug event bentrok terus-menerus. Coba gunakan judul lain.",
  );
}

// ============================================================================
//  UPDATE
// ============================================================================

const EDITABLE_EVENT_STATUSES: EventStatus[] = [
  "DRAFT",
  "PUBLISHED",
  "REGISTRATION_CLOSED",
  "ONGOING",
];

export async function updateEvent(
  eventId: string,
  input: UpdateEventInput,
  userId: string,
): Promise<EventDetail> {
  const existing = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: {
      tenantId: true,
      status: true,
      type: true,
      startAt: true,
      endAt: true,
      registrationOpensAt: true,
      registrationClosesAt: true,
      quota: true,
      registeredCount: true,
      isPaid: true,
      price: true,
      currency: true,
    },
  });

  if (!existing) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  await assertTenantRole(prisma, {
    tenantId: existing.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  if (!EDITABLE_EVENT_STATUSES.includes(existing.status)) {
    throw new AppError(
      "INVALID_STATUS_TRANSITION",
      "Event yang sudah selesai/dibatalkan/diarsipkan tidak dapat diubah.",
    );
  }

  const online = isOnlineEvent(input.type ?? existing.type);

  const merged = {
    startAt: input.startAt ?? existing.startAt,
    endAt: input.endAt ?? existing.endAt,
    registrationOpensAt:
      input.registrationOpensAt !== undefined
        ? input.registrationOpensAt
        : existing.registrationOpensAt,
    registrationClosesAt:
      input.registrationClosesAt !== undefined
        ? input.registrationClosesAt
        : existing.registrationClosesAt,
    quota: input.quota !== undefined ? input.quota : existing.quota,
    isPaid: input.isPaid ?? existing.isPaid,
    price:
      input.price !== undefined
        ? toDecimal(input.price, "Harga tiket")
        : existing.price,
    currency: (input.currency ?? existing.currency).toUpperCase(),
  };

  validateEventWindow(merged);

  if (
    merged.quota !== null &&
    merged.quota !== undefined &&
    merged.quota < existing.registeredCount
  ) {
    throw new AppError(
      "VALIDATION",
      `Kuota tidak boleh lebih kecil dari jumlah pendaftar saat ini (${existing.registeredCount}).`,
    );
  }

  const data = compact({
    title: input.title?.trim(),
    summary:
      input.summary === undefined ? undefined : input.summary?.trim() || null,
    description:
      input.description === undefined
        ? undefined
        : sanitizeMarkdown(input.description),
    type: input.type,
    timezone: input.timezone,
    startAt: input.startAt,
    endAt: input.endAt,
    registrationOpensAt: input.registrationOpensAt,
    registrationClosesAt: input.registrationClosesAt,
    quota: input.quota,
    waitlistEnabled: input.waitlistEnabled,
    requiresApproval: input.requiresApproval,
    isPaid: input.isPaid,
    price: input.price === undefined ? undefined : merged.price,
    currency: input.currency === undefined ? undefined : merged.currency,
    onlinePlatform: online ? input.onlinePlatform : null,
    meetingUrl: online
      ? input.meetingUrl === undefined
        ? undefined
        : input.meetingUrl?.trim() || null
      : null,
    meetingPassword: online
      ? input.meetingPassword === undefined
        ? undefined
        : input.meetingPassword?.trim() || null
      : null,
    venueName: input.venueName,
    venueAddress: input.venueAddress,
    venueCity: input.venueCity,
    venueProvince: input.venueProvince,
    venuePostalCode: input.venuePostalCode,
    venueCountry: input.venueCountry,
    latitude: toOptionalDecimal(input.latitude, "Latitude"),
    longitude: toOptionalDecimal(input.longitude, "Longitude"),
    mapsUrl: input.mapsUrl,
    coverImageUrl: input.coverImageUrl,
    virtualBackgroundUrl: input.virtualBackgroundUrl,
    themeColor: input.themeColor,
    isPublic: input.isPublic,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    ...(input.registrationForm === undefined
      ? {}
      : {
          registrationForm:
            input.registrationForm === null
              ? PrismaNamespace.DbNull
              : input.registrationForm,
        }),
    version: { increment: 1 },
  });

  const updated = await prisma.event.updateMany({
    where: {
      id: eventId,
      tenantId: existing.tenantId,
      deletedAt: null,
      ...(input.expectedVersion === undefined
        ? {}
        : { version: input.expectedVersion }),
    },
    data,
  });

  if (updated.count !== 1) {
    if (input.expectedVersion !== undefined) {
      throw new AppError(
        "CONFLICT",
        "Event telah diubah oleh pengguna lain. Muat ulang lalu coba lagi.",
      );
    }

    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  return getDetailOrThrow(eventId, existing.tenantId);
}

// ============================================================================
//  PUBLISH / ARCHIVE
// ============================================================================

export async function publishEvent(
  eventId: string,
  userId: string,
): Promise<EventSummary> {
  const existing = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: {
      tenantId: true,
      status: true,
      startAt: true,
      endAt: true,
    },
  });

  if (!existing) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  await assertTenantRole(prisma, {
    tenantId: existing.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  // Idempotent: publishing an already-published event is not an error.
  if (existing.status === "PUBLISHED") {
    return getSummaryOrThrow(eventId, existing.tenantId);
  }

  if (existing.status !== "DRAFT") {
    throw new AppError(
      "INVALID_STATUS_TRANSITION",
      "Hanya event berstatus DRAFT yang dapat dipublikasikan.",
    );
  }

  if (existing.endAt.getTime() <= Date.now()) {
    throw new AppError(
      "EVENT_ENDED",
      "Event yang waktunya sudah lewat tidak dapat dipublikasikan.",
    );
  }

  const updated = await prisma.event.updateMany({
    where: {
      id: eventId,
      tenantId: existing.tenantId,
      deletedAt: null,
      status: "DRAFT",
    },
    data: {
      status: "PUBLISHED",
      publishedAt: new Date(),
      version: { increment: 1 },
    },
  });

  if (updated.count !== 1) {
    // Concurrent publish won the race; treat it as success if that is the
    // state we now observe, otherwise report a conflict.
    const current = await prisma.event.findFirst({
      where: { id: eventId, tenantId: existing.tenantId, deletedAt: null },
      select: { status: true },
    });

    if (current?.status !== "PUBLISHED") {
      throw new AppError(
        "CONFLICT",
        "Status event berubah saat dipublikasikan. Muat ulang lalu coba lagi.",
      );
    }
  }

  return getSummaryOrThrow(eventId, existing.tenantId);
}

export async function archiveEvent(
  eventId: string,
  userId: string,
): Promise<EventSummary> {
  const existing = await prisma.event.findFirst({
    where: { id: eventId },
    select: { tenantId: true, status: true, deletedAt: true },
  });

  if (!existing) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  await assertTenantRole(prisma, {
    tenantId: existing.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  // Idempotent for retries / double clicks.
  if (existing.deletedAt || existing.status === "ARCHIVED") {
    return getSummaryOrThrow(eventId, existing.tenantId, {
      includeDeleted: true,
    });
  }

  const now = new Date();

  const updated = await prisma.event.updateMany({
    where: {
      id: eventId,
      tenantId: existing.tenantId,
      deletedAt: null,
    },
    data: {
      status: "ARCHIVED",
      deletedAt: now,
      version: { increment: 1 },
    },
  });

  if (updated.count !== 1) {
    throw new AppError(
      "CONFLICT",
      "Event sudah diarsipkan atau dihapus oleh pengguna lain.",
    );
  }

  return getSummaryOrThrow(eventId, existing.tenantId, {
    includeDeleted: true,
  });
}

// ============================================================================
//  READ
// ============================================================================

export async function getEventById(
  eventId: string,
  userId: string,
): Promise<EventDetail> {
  const event = await findEventOrThrow(eventId);

  await assertTenantRole(prisma, {
    tenantId: event.tenantId,
    userId,
    roles: TENANT_MEMBER_ROLES,
  });

  return getDetailOrThrow(eventId, event.tenantId);
}

export async function listEvents(
  tenantId: string,
  userId: string,
  input: ListEventsInput = {},
): Promise<ListEventsResult> {
  await assertTenantRole(prisma, {
    tenantId,
    userId,
    roles: TENANT_MEMBER_ROLES,
  });

  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.trunc(input.pageSize ?? 20)),
  );

  const search = input.search?.trim();
  const where: Prisma.EventWhereInput = compact({
    tenantId,
    deletedAt: input.includeArchived ? undefined : null,
    status: input.status,
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { summary: { contains: search, mode: "insensitive" as const } },
            { slug: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  });

  const [items, total] = await prisma.$transaction([
    prisma.event.findMany({
      where,
      select: eventSummarySelect,
      orderBy: [{ startAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    items: items.map(toEventSummary),
    total,
    page,
    pageSize,
  };
}

// ============================================================================
//  PUBLIC READ (unauthenticated landing page)
// ============================================================================

const publicEventSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  type: true,
  status: true,
  timezone: true,
  startAt: true,
  endAt: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
  quota: true,
  registeredCount: true,
  waitlistEnabled: true,
  requiresApproval: true,
  isPaid: true,
  price: true,
  currency: true,
  onlinePlatform: true,
  venueName: true,
  venueAddress: true,
  venueCity: true,
  venueProvince: true,
  venueCountry: true,
  mapsUrl: true,
  coverImageUrl: true,
  themeColor: true,
  tenant: { select: { name: true, slug: true } },
} satisfies Prisma.EventSelect;

type PublicEventRow = Prisma.EventGetPayload<{
  select: typeof publicEventSelect;
}>;

function resolvePublicRegistrationState(
  event: PublicEventRow,
  now: number,
): PublicRegistrationState {
  if (event.status !== "PUBLISHED") return "CLOSED";

  if (
    event.registrationOpensAt &&
    now < event.registrationOpensAt.getTime()
  ) {
    return "NOT_YET";
  }

  if (
    (event.registrationClosesAt &&
      now > event.registrationClosesAt.getTime()) ||
    now >= event.startAt.getTime()
  ) {
    return "CLOSED";
  }

  if (event.quota !== null && event.registeredCount >= event.quota) {
    return "FULL";
  }

  return "OPEN";
}

/**
 * Loads an event for the public landing page at /<tenantSlug>/<eventSlug>.
 *
 * Rules:
 *  - Unpublished (DRAFT) events, archived/deleted events and events of
 *    suspended tenants are indistinguishable from "not found".
 *  - Private events (`isPublic = false`) are excluded from catalogs but stay
 *    reachable through their exact landing URL, so organizers can share
 *    invitation-only links.
 *  - The caller should call `connection()` before invoking this function so the
 *    query runs at request time instead of during prerendering.
 */
export async function getPublicEventBySlug(
  tenantSlug: string,
  eventSlug: string,
): Promise<PublicEventDetail> {
  const event = await prisma.event.findFirst({
    where: {
      slug: eventSlug,
      deletedAt: null,
      status: { not: "DRAFT" },
      tenant: {
        slug: tenantSlug,
        deletedAt: null,
        status: { notIn: ["SUSPENDED", "CANCELLED", "ARCHIVED"] },
      },
    },
    select: publicEventSelect,
  });

  if (!event) {
    throw new AppError(
      "EVENT_NOT_FOUND",
      "Event tidak ditemukan atau belum dipublikasikan.",
    );
  }

  const now = Date.now();

  return {
    id: event.id,
    tenant: event.tenant,
    slug: event.slug,
    title: event.title,
    summary: event.summary,
    description: event.description,
    type: event.type,
    status: event.status,
    timezone: event.timezone,
    startAt: event.startAt.toISOString(),
    endAt: event.endAt.toISOString(),
    registrationOpensAt: toIso(event.registrationOpensAt),
    registrationClosesAt: toIso(event.registrationClosesAt),
    quota: event.quota,
    registeredCount: event.registeredCount,
    remainingQuota:
      event.quota === null
        ? null
        : Math.max(0, event.quota - event.registeredCount),
    waitlistEnabled: event.waitlistEnabled,
    requiresApproval: event.requiresApproval,
    isPaid: event.isPaid,
    price: event.price.toString(),
    currency: event.currency,
    onlinePlatform: event.onlinePlatform,
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    venueCity: event.venueCity,
    venueProvince: event.venueProvince,
    venueCountry: event.venueCountry,
    mapsUrl: event.mapsUrl,
    coverImageUrl: event.coverImageUrl,
    themeColor: event.themeColor,
    registrationState: resolvePublicRegistrationState(event, now),
    hasStarted: now >= event.startAt.getTime(),
  };
}
