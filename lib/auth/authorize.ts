import "server-only";

import type {
  Prisma,
  PrismaClient,
} from "@/lib/generated/prisma/client";
import type { TenantRole } from "@/lib/generated/prisma/enums";
import type { EventStaffRole } from "@/lib/generated/prisma/enums";
import { AppError } from "@/lib/errors";

/** Roles allowed to create / edit / publish / archive events. */
export const EVENT_MANAGER_ROLES = [
  "OWNER",
  "ADMIN",
  "ORGANIZER",
] as const satisfies readonly TenantRole[];

/**
 * Roles allowed to operate the D-Day scanner and view attendance. Staff are
 * included so check-in volunteers do not need organizer privileges.
 */
export const CHECK_IN_OPERATOR_ROLES = [
  "OWNER",
  "ADMIN",
  "ORGANIZER",
  "STAFF",
] as const satisfies readonly TenantRole[];

/** Any active tenant member may read the tenant's event list. */
export const TENANT_MEMBER_ROLES = [
  "OWNER",
  "ADMIN",
  "ORGANIZER",
  "STAFF",
  "FINANCE",
] as const satisfies readonly TenantRole[];

/** Roles allowed to view tenant event revenue and payment transactions. */
export const FINANCE_ROLES = [
  "OWNER",
  "ADMIN",
  "FINANCE",
] as const satisfies readonly TenantRole[];

/** Capability helpers for server-rendered UI. Server actions remain the final gate. */
export function canManageTeam(role: TenantRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canManageEvents(role: TenantRole): boolean {
  return (EVENT_MANAGER_ROLES as readonly TenantRole[]).includes(role);
}

export function canOperateCheckIn(role: TenantRole): boolean {
  return (CHECK_IN_OPERATOR_ROLES as readonly TenantRole[]).includes(role);
}

export function canViewFinance(role: TenantRole): boolean {
  return (FINANCE_ROLES as readonly TenantRole[]).includes(role);
}

/** Tenant states in which writes must be refused (billing/lifecycle). */
const INACTIVE_TENANT_STATUSES = ["SUSPENDED", "CANCELLED", "ARCHIVED"] as const;

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Central tenant authorization check.
 *
 * `tenantId` coming from a client payload is never trusted by itself: the caller
 * must belong to that tenant with an ACTIVE membership and an allowed role.
 * Pass the interactive-transaction client when calling inside `$transaction`.
 *
 * Note: platform SUPER_ADMIN does NOT bypass this check. Platform staff must be
 * granted a tenant Membership explicitly, so every tenant write has a named,
 * auditable actor.
 */
export async function assertTenantRole(
  db: DbClient,
  params: {
    tenantId: string;
    userId: string;
    roles: readonly TenantRole[];
  },
): Promise<TenantRole> {
  const { tenantId, userId, roles } = params;

  const membership = await db.membership.findUnique({
    where: { tenantId_userId: { tenantId, userId } },
    select: {
      role: true,
      status: true,
      user: { select: { isActive: true, deletedAt: true } },
      tenant: { select: { status: true, deletedAt: true } },
    },
  });

  if (
    !membership ||
    membership.status !== "ACTIVE" ||
    !membership.user.isActive ||
    membership.user.deletedAt
  ) {
    throw new AppError(
      "FORBIDDEN",
      "Anda tidak memiliki akses ke tenant ini.",
    );
  }

  if (
    membership.tenant.deletedAt ||
    INACTIVE_TENANT_STATUSES.includes(
      membership.tenant.status as (typeof INACTIVE_TENANT_STATUSES)[number],
    )
  ) {
    throw new AppError(
      "TENANT_INACTIVE",
      "Tenant ini sedang tidak aktif. Hubungi administrator platform.",
    );
  }

  if (!roles.includes(membership.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Role Anda tidak memiliki izin untuk tindakan ini.",
    );
  }

  return membership.role;
}

/**
 * Authorizes an event operation, including per-event staff assignments.
 * Tenant STAFF is not a blanket event permission.
 */
export async function assertEventAccess(
  db: DbClient,
  params: {
    eventId: string;
    userId: string;
    roles: readonly TenantRole[];
    staffRoles?: readonly EventStaffRole[];
  },
): Promise<TenantRole> {
  const event = await db.event.findFirst({
    where: { id: params.eventId, deletedAt: null },
    select: { tenantId: true },
  });

  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");

  const role = await assertTenantRole(db, {
    tenantId: event.tenantId,
    userId: params.userId,
    roles: params.roles,
  }).catch(async (error) => {
    if (!params.staffRoles) throw error;
    return assertTenantRole(db, {
      tenantId: event.tenantId,
      userId: params.userId,
      roles: ["STAFF"],
    });
  });

  if (role !== "STAFF" || !params.staffRoles) return role;

  const assignment = await db.eventStaff.findFirst({
    where: {
      eventId: params.eventId,
      tenantId: event.tenantId,
      userId: params.userId,
      role: { in: [...params.staffRoles] },
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new AppError("FORBIDDEN", "Anda belum ditetapkan sebagai staff event ini.");
  }

  return role;
}
