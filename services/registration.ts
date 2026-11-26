import "server-only";

import { assertTenantRole, EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import type { Prisma } from "@/lib/generated/prisma/client";
import { Prisma as PrismaNamespace } from "@/lib/generated/prisma/client";
import type {
  PaymentStatus,
  RegistrationStatus,
} from "@/lib/generated/prisma/enums";
import {
  isActiveTicketCollision,
  isConnectionPoolTimeout,
  isRetryableWriteConflict,
  isTicketValueCollision,
} from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import { generateQrToken, generateTicketCode } from "@/lib/ticketing";

// ============================================================================
//  CONSTANTS
// ============================================================================

/**
 * Statuses that occupy a ticket slot. These are also the statuses covered by
 * the PostgreSQL partial unique index `registrations_active_ticket_uq`, so the
 * service-level duplicate check and the database guard stay in sync.
 */
export const ACTIVE_REGISTRATION_STATUSES = [
  "PENDING_APPROVAL",
  "PENDING_PAYMENT",
  "WAITLISTED",
  "CONFIRMED",
] as const satisfies readonly RegistrationStatus[];

const CANCELLABLE_STATUSES: readonly RegistrationStatus[] =
  ACTIVE_REGISTRATION_STATUSES;

/** PENDING_PAYMENT quota hold. An expiry job will cancel + release later. */
const PAYMENT_HOLD_MINUTES = 30;

/** Ticket code / QR token collisions are retried by rerunning the whole tx. */
const MAX_TICKET_ATTEMPTS = 5;

const TRANSACTION_TIMEOUT_MS = 15_000;
const TRANSACTION_MAX_WAIT_MS = 5_000;

// ============================================================================
//  TYPES
// ============================================================================

export interface RegisterForEventInput {
  eventId: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string | null;
  attendeeOrganization?: string | null;
  attendeeJobTitle?: string | null;
  attendeeCity?: string | null;
  attendeeProvince?: string | null;
  attendeeCountry?: string;
  customFields?: Record<string, unknown> | null;

  /** Attach the ticket to an account when the registrant is signed in. */
  userId?: string | null;

  source?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface RegistrationTicket {
  id: string;
  registrationCode: string;
  qrToken: string;
  status: RegistrationStatus;
  paymentStatus: PaymentStatus;
  attendeeName: string;
  attendeeEmail: string;
  amount: string;
  currency: string;
  holdExpiresAt: string | null;
  createdAt: string;
  event: {
    id: string;
    slug: string;
    title: string;
  };
}

export interface CancelRegistrationInput {
  registrationId: string;
  actorUserId: string;
  reason?: string | null;
}

// ============================================================================
//  SELECTS
// ============================================================================

const registrationEventSelect = {
  id: true,
  tenantId: true,
  slug: true,
  title: true,
  status: true,
  startAt: true,
  endAt: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
  quota: true,
  registeredCount: true,
  requiresApproval: true,
  isPaid: true,
  paymentMethod: true,
  price: true,
  currency: true,
  tenant: { select: { status: true, deletedAt: true } },
} satisfies Prisma.EventSelect;

type RegistrationEventRow = Prisma.EventGetPayload<{
  select: typeof registrationEventSelect;
}>;

const registrationTicketSelect = {
  id: true,
  registrationCode: true,
  qrToken: true,
  status: true,
  paymentStatus: true,
  attendeeName: true,
  attendeeEmail: true,
  amount: true,
  currency: true,
  holdExpiresAt: true,
  createdAt: true,
  event: { select: { id: true, slug: true, title: true } },
} satisfies Prisma.RegistrationSelect;

type RegistrationTicketRow = Prisma.RegistrationGetPayload<{
  select: typeof registrationTicketSelect;
}>;

// ============================================================================
//  HELPERS
// ============================================================================

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Emails are stored lowercase so the DB partial unique index is meaningful. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function toRegistrationTicket(row: RegistrationTicketRow): RegistrationTicket {
  return {
    id: row.id,
    registrationCode: row.registrationCode,
    qrToken: row.qrToken,
    status: row.status,
    paymentStatus: row.paymentStatus,
    attendeeName: row.attendeeName,
    attendeeEmail: row.attendeeEmail,
    amount: row.amount.toString(),
    currency: row.currency,
    holdExpiresAt: toIso(row.holdExpiresAt),
    createdAt: row.createdAt.toISOString(),
    event: row.event,
  };
}

function validateRegistrationInput(
  input: RegisterForEventInput,
  attendeeEmail: string,
): void {
  const name = input.attendeeName?.trim();

  if (!name || name.length < 2 || name.length > 160) {
    throw new AppError(
      "VALIDATION",
      "Nama peserta harus terdiri dari 2–160 karakter.",
    );
  }

  if (attendeeEmail.length > 254 || !EMAIL_PATTERN.test(attendeeEmail)) {
    throw new AppError("VALIDATION", "Format email peserta tidak valid.");
  }

  if (!input.attendeePhone || input.attendeePhone.trim().length < 7 || input.attendeePhone.length > 32 || !/^[+\d][\d\s().-]*$/.test(input.attendeePhone.trim())) {
    throw new AppError("VALIDATION", "Nomor HP wajib diisi dengan format yang valid.");
  }

  if (
    input.attendeeCountry !== undefined &&
    !/^[A-Z]{2}$/.test(input.attendeeCountry.toUpperCase())
  ) {
    throw new AppError("VALIDATION", "Kode negara harus 2 huruf (ISO 3166-1).");
  }
}

/**
 * Registration is only possible while the event is PUBLISHED and the
 * registration window (including the implicit "closed at start time") is open.
 */
function assertRegistrationOpen(event: RegistrationEventRow): void {
  const now = Date.now();

  // A suspended/archived tenant must not accept new registrations even if its
  // events are still PUBLISHED.
  if (
    event.tenant.deletedAt ||
    event.tenant.status === "SUSPENDED" ||
    event.tenant.status === "CANCELLED" ||
    event.tenant.status === "ARCHIVED"
  ) {
    throw new AppError(
      "EVENT_NOT_PUBLISHED",
      "Event ini sedang tidak tersedia.",
    );
  }

  switch (event.status) {
    case "CANCELLED":
      throw new AppError("EVENT_CANCELLED", "Event ini telah dibatalkan.");
    case "COMPLETED":
    case "ARCHIVED":
      throw new AppError("EVENT_ENDED", "Event ini telah berakhir.");
    case "DRAFT":
      throw new AppError(
        "EVENT_NOT_PUBLISHED",
        "Pendaftaran belum dibuka untuk event ini.",
      );
    case "REGISTRATION_CLOSED":
    case "ONGOING":
      throw new AppError(
        "REGISTRATION_CLOSED",
        "Pendaftaran untuk event ini sudah ditutup.",
      );
    case "PUBLISHED":
      break;
    default:
      throw new AppError(
        "EVENT_NOT_PUBLISHED",
        "Pendaftaran belum dibuka untuk event ini.",
      );
  }

  if (
    event.registrationOpensAt &&
    now < event.registrationOpensAt.getTime()
  ) {
    throw new AppError(
      "REGISTRATION_NOT_OPEN",
      "Pendaftaran belum dibuka.",
    );
  }

  if (
    event.registrationClosesAt &&
    now > event.registrationClosesAt.getTime()
  ) {
    throw new AppError(
      "REGISTRATION_CLOSED",
      "Pendaftaran untuk event ini sudah ditutup.",
    );
  }

  // Registration implicitly closes when the event starts.
  if (now >= event.startAt.getTime()) {
    throw new AppError(
      "REGISTRATION_CLOSED",
      "Pendaftaran ditutup karena event sudah dimulai.",
    );
  }

  if (now >= event.endAt.getTime()) {
    throw new AppError("EVENT_ENDED", "Event ini telah berakhir.");
  }
}

function resolveInitialState(event: RegistrationEventRow): {
  status: RegistrationStatus;
  paymentStatus: PaymentStatus;
  holdExpiresAt: Date | null;
} {
  // Organizer approval takes precedence over payment: the payment request is
  // only created after the organizer approves the participant.
  if (event.requiresApproval) {
    return {
      status: "PENDING_APPROVAL",
      paymentStatus: event.isPaid ? "PENDING" : "NOT_REQUIRED",
      holdExpiresAt: null,
    };
  }

  if (event.isPaid) {
    return {
      status: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      holdExpiresAt: new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60_000),
    };
  }

  return {
    status: "CONFIRMED",
    paymentStatus: "NOT_REQUIRED",
    holdExpiresAt: null,
  };
}

/**
 * Atomically reserves one seat.
 *
 * This is the heart of the overselling guarantee:
 *
 *   UPDATE events
 *      SET registeredCount = registeredCount + 1
 *    WHERE id = $1
 *      AND status = 'PUBLISHED'
 *      AND deletedAt IS NULL
 *      AND (quota IS NULL OR registeredCount < quota)
 *
 * PostgreSQL evaluates the predicate and the increment on the SAME row under a
 * row-level lock. Under READ COMMITTED, when N transactions race, Postgres
 * re-evaluates the WHERE clause against the latest committed version after the
 * lock is released, so transactions that no longer satisfy `registeredCount <
 * quota` update 0 rows instead of overselling. See services explanation in the
 * Sprint 2 notes.
 *
 * `quota` is compared inside SQL (column-to-column), so an organizer changing
 * the quota concurrently cannot invalidate a value read in JS.
 */
async function claimQuotaSlot(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<void> {
  const affected = await tx.$executeRaw`
    UPDATE "events"
       SET "registeredCount" = "registeredCount" + 1,
           "updatedAt" = now()
     WHERE "id" = ${eventId}::uuid
       AND "deletedAt" IS NULL
       AND "status" = 'PUBLISHED'
       AND ("quota" IS NULL OR "registeredCount" < "quota")
  `;

  if (affected !== 1) {
    // Either the quota filled up between validation and this statement, or the
    // event stopped being PUBLISHED/deleted. Both mean "you cannot register
    // now"; QUOTA_FULL is the actionable message for the fan-out case.
    throw new AppError(
      "QUOTA_FULL",
      "Kuota pendaftaran sudah penuh. Silakan coba event lain.",
    );
  }
}

// ============================================================================
//  REGISTER
// ============================================================================

export async function registerForEvent(
  input: RegisterForEventInput,
): Promise<RegistrationTicket> {
  const attendeeEmail = normalizeEmail(input.attendeeEmail);
  validateRegistrationInput(input, attendeeEmail);

  // Fast pre-check outside the transaction so invalid/closed events do not
  // hold a pooled connection. The same checks are repeated inside the tx.
  const preview = await prisma.event.findFirst({
    where: { id: input.eventId, deletedAt: null },
    select: registrationEventSelect,
  });

  if (!preview) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  assertRegistrationOpen(preview);

  let lastTicketError: unknown;

  for (let attempt = 0; attempt < MAX_TICKET_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          // Re-read inside the transaction: status/quota may have changed since
          // the pre-check.
          const event = await tx.event.findFirst({
            where: { id: input.eventId, deletedAt: null },
            select: registrationEventSelect,
          });

          if (!event) {
            throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
          }

          assertRegistrationOpen(event);

          // Fast duplicate check for a friendly error. The partial UNIQUE index
          // remains the authoritative guard against concurrent duplicates.
          const duplicate = await tx.registration.findFirst({
            where: {
              eventId: event.id,
              attendeeEmail,
              status: { in: [...ACTIVE_REGISTRATION_STATUSES] },
            },
            select: { id: true },
          });

          if (duplicate) {
            throw new AppError(
              "DUPLICATE_REGISTRATION",
              "Email ini sudah terdaftar untuk event ini.",
            );
          }

          // Reserve the seat BEFORE inserting, inside the same transaction.
          // Any failure below rolls the counter back.
          await claimQuotaSlot(tx, event.id);

          const initialState = resolveInitialState(event);
          const amount = event.isPaid ? event.price : new PrismaNamespace.Decimal(0);

          const registration = await tx.registration.create({
            data: {
              tenantId: event.tenantId,
              eventId: event.id,
              userId: input.userId ?? null,

              attendeeName: input.attendeeName.trim(),
              attendeeEmail,
              attendeePhone: input.attendeePhone!.trim(),
              attendeeOrganization:
                input.attendeeOrganization?.trim() || null,
              attendeeJobTitle: input.attendeeJobTitle?.trim() || null,
              attendeeCity: input.attendeeCity?.trim() || null,
              attendeeProvince: input.attendeeProvince?.trim() || null,
              attendeeCountry: (input.attendeeCountry ?? "ID").toUpperCase(),

              registrationCode: generateTicketCode(),
              qrToken: generateQrToken(),

              status: initialState.status,
              paymentStatus: initialState.paymentStatus,
              quantity: 1,
              amount,
              currency: event.currency,

              ...(input.customFields === undefined ||
              input.customFields === null
                ? {}
                : {
                    customFields:
                      input.customFields as PrismaNamespace.InputJsonValue,
                  }),

              holdExpiresAt: initialState.holdExpiresAt,
              ipAddress: input.ipAddress ?? null,
              userAgent: input.userAgent ?? null,
              source: input.source ?? null,
            },
            select: registrationTicketSelect,
          });

          return toRegistrationTicket(registration);
        },
        {
          isolationLevel: PrismaNamespace.TransactionIsolationLevel.ReadCommitted,
          maxWait: TRANSACTION_MAX_WAIT_MS,
          timeout: TRANSACTION_TIMEOUT_MS,
        },
      );
    } catch (error) {
      // Random code/token collision: the whole transaction rolled back, so a
      // retry with fresh values cannot double-count quota.
      if (isTicketValueCollision(error)) {
        lastTicketError = error;
        continue;
      }

      // Deadlock/serialization conflict (P2034): safe to replay the whole unit
      // of work because Postgres already rolled it back.
      if (isRetryableWriteConflict(error)) {
        lastTicketError = error;
        continue;
      }

      // Database-level duplicate guard won the race against two simultaneous
      // requests for the same email.
      if (isActiveTicketCollision(error)) {
        throw new AppError(
          "DUPLICATE_REGISTRATION",
          "Email ini sudah terdaftar untuk event ini.",
        );
      }

      // Pool saturation during a busy launch. Safe to retry from the client.
      if (isConnectionPoolTimeout(error)) {
        throw new AppError(
          "CONFLICT",
          "Server sedang sibuk. Silakan coba lagi dalam beberapa detik.",
        );
      }

      throw error;
    }
  }

  console.error(
    "[registration] Exhausted ticket code retries:",
    lastTicketError,
  );

  throw new AppError(
    "CONFLICT",
    "Gagal membuat kode tiket unik. Silakan coba lagi.",
  );
}

// ============================================================================
//  CANCEL (releases quota exactly once)
// ============================================================================

export async function cancelRegistration(
  input: CancelRegistrationInput,
): Promise<{ id: string; status: "CANCELLED" }> {
  return prisma.$transaction(
    async (tx) => {
      const registration = await tx.registration.findUnique({
        where: { id: input.registrationId },
        select: {
          id: true,
          tenantId: true,
          eventId: true,
          userId: true,
          status: true,
        },
      });

      if (!registration) {
        throw new AppError(
          "REGISTRATION_NOT_FOUND",
          "Pendaftaran tidak ditemukan.",
        );
      }

      // The ticket owner may cancel their own registration; otherwise the
      // actor must be an event manager of that tenant.
      const isOwner =
        registration.userId !== null &&
        registration.userId === input.actorUserId;

      if (!isOwner) {
        await assertTenantRole(tx, {
          tenantId: registration.tenantId,
          userId: input.actorUserId,
          roles: EVENT_MANAGER_ROLES,
        });
      }

      if (!CANCELLABLE_STATUSES.includes(registration.status)) {
        throw new AppError(
          "INVALID_STATUS_TRANSITION",
          "Pendaftaran ini tidak dapat dibatalkan.",
        );
      }

      const consumesQuota = registration.status !== "WAITLISTED";
      const now = new Date();

      // Conditional update = idempotency guard. Only one concurrent caller can
      // flip quotaReleasedAt from NULL to a timestamp.
      const updated = await tx.registration.updateMany({
        where: {
          id: registration.id,
          status: registration.status,
          quotaReleasedAt: null,
        },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
          cancelReason: input.reason?.trim() || null,
          ...(consumesQuota ? { quotaReleasedAt: now } : {}),
        },
      });

      if (updated.count !== 1) {
        throw new AppError(
          "CONFLICT",
          "Pendaftaran sudah dibatalkan oleh proses lain.",
        );
      }

      if (consumesQuota) {
        // The CHECK constraint events_registered_count_non_negative protects
        // against corrupt data turning this into a negative counter.
        await tx.event.update({
          where: { id: registration.eventId },
          data: { registeredCount: { decrement: 1 } },
        });
      }

      return { id: registration.id, status: "CANCELLED" as const };
    },
    {
      isolationLevel: PrismaNamespace.TransactionIsolationLevel.ReadCommitted,
      maxWait: TRANSACTION_MAX_WAIT_MS,
      timeout: TRANSACTION_TIMEOUT_MS,
    },
  );
}
