import "server-only";

import {
  CHECK_IN_OPERATOR_ROLES,
  EVENT_MANAGER_ROLES,
  assertEventAccess,
  assertTenantRole,
} from "@/lib/auth/authorize";
import { AppError, isAppError } from "@/lib/errors";
import type {
  Prisma,
  PrismaClient,
} from "@/lib/generated/prisma/client";
import { Prisma as PrismaNamespace } from "@/lib/generated/prisma/client";
import type {
  AttendanceMethod,
  AttendanceSessionMode,
  AttendanceSessionStatus,
  AttendanceStatus,
  EventStatus,
  EventType,
  TenantRole,
} from "@/lib/generated/prisma/enums";
import {
  isRetryableWriteConflict,
  isUniqueViolation,
} from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import { isValidQrToken, isValidTicketCode } from "@/lib/ticketing";

// ============================================================================
//  CONSTANTS
// ============================================================================

/**
 * Sessions that expose the attendee-facing "Hadir" button. Offline QR-only
 * sessions intentionally do not.
 */
const SELF_SERVICE_SESSION_MODES = [
  "ONLINE_SELF",
  "HYBRID",
] as const satisfies readonly AttendanceSessionMode[];

/** Event states in which D-Day attendance may still be recorded. */
const ATTENDANCE_EVENT_STATUSES = [
  "PUBLISHED",
  "REGISTRATION_CLOSED",
  "ONGOING",
] as const satisfies readonly EventStatus[];

/** Events that can be attended remotely. */
const SELF_CHECK_IN_EVENT_TYPES = [
  "ONLINE",
  "HYBRID",
] as const satisfies readonly EventType[];

const MAX_CHECK_IN_ATTEMPTS = 3;
const TRANSACTION_TIMEOUT_MS = 15_000;
const TRANSACTION_MAX_WAIT_MS = 5_000;
const RECENT_CHECK_IN_LIMIT = 50;

// ============================================================================
//  TYPES
// ============================================================================

export interface OpenAttendanceSessionInput {
  eventId: string;
  name: string;
  mode: AttendanceSessionMode;
  opensAt?: Date;
  closesAt?: Date | null;
}

export interface AttendanceSessionSummary {
  id: string;
  eventId: string;
  name: string;
  mode: AttendanceSessionMode;
  status: AttendanceSessionStatus;
  opensAt: string;
  closesAt: string | null;
  createdAt: string;
}

export interface CheckInRecord {
  attendanceId: string;
  registrationId: string;
  attendeeName: string;
  attendeeEmail: string;
  attendeeOrganization: string | null;
  registrationCode: string;
  method: AttendanceMethod;
  /** Attendance ledger status: PRESENT or LATE. */
  status: AttendanceStatus;
  checkedInAt: string;
}

export interface AttendanceTotals {
  registered: number;
  checkedIn: number;
}

export interface CheckInResult extends CheckInRecord {
  /** True when the participant already had an attendance row. */
  alreadyCheckedIn: boolean;
  /** True when an offline scanner retry replayed the same `clientEventId`. */
  replayed: boolean;
  totals: AttendanceTotals;
}

export interface AttendanceOverview {
  event: {
    id: string;
    title: string;
    slug: string;
    tenantSlug: string;
    type: EventType;
    status: EventStatus;
    timezone: string;
    startAt: string;
    endAt: string;
  };
  /** Caller's tenant role, so the UI can hide manager-only controls. */
  actorRole: TenantRole;
  totals: AttendanceTotals;
  activeSession: AttendanceSessionSummary | null;
  sessions: AttendanceSessionSummary[];
  recentCheckIns: CheckInRecord[];
}

export interface SelfCheckInState {
  eventEligible: boolean;
  sessionOpen: boolean;
  sessionName: string | null;
  requiresLogin: boolean;
  registered: boolean;
  alreadyCheckedIn: boolean;
  checkedInAt: string | null;
}

export interface RecordCheckInInput {
  eventId: string;
  qrToken: string;
  scannedById: string;
  method?: AttendanceMethod;
  sessionId?: string | null;
  clientEventId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface SelfCheckInInput {
  eventId: string;
  user: { id: string; email: string };
  ipAddress?: string | null;
  userAgent?: string | null;
}

// ============================================================================
//  SELECTS
// ============================================================================

const sessionSelect = {
  id: true,
  eventId: true,
  name: true,
  mode: true,
  status: true,
  opensAt: true,
  closesAt: true,
  createdAt: true,
} satisfies Prisma.AttendanceSessionSelect;

type SessionRow = Prisma.AttendanceSessionGetPayload<{
  select: typeof sessionSelect;
}>;

const eventSelect = {
  id: true,
  tenantId: true,
  slug: true,
  title: true,
  type: true,
  status: true,
  timezone: true,
  startAt: true,
  endAt: true,
  deletedAt: true,
  tenant: { select: { slug: true } },
} satisfies Prisma.EventSelect;

type EventRow = Prisma.EventGetPayload<{ select: typeof eventSelect }>;

const registrationSelect = {
  id: true,
  tenantId: true,
  eventId: true,
  userId: true,
  attendeeName: true,
  attendeeEmail: true,
  attendeeOrganization: true,
  registrationCode: true,
  status: true,
  checkedInAt: true,
  checkInMethod: true,
} satisfies Prisma.RegistrationSelect;

type RegistrationRow = Prisma.RegistrationGetPayload<{
  select: typeof registrationSelect;
}>;

const attendanceSelect = {
  id: true,
  eventId: true,
  registrationId: true,
  method: true,
  status: true,
  checkedInAt: true,
  registration: {
    select: {
      attendeeName: true,
      attendeeEmail: true,
      attendeeOrganization: true,
      registrationCode: true,
    },
  },
} satisfies Prisma.AttendanceSelect;

type AttendanceRow = Prisma.AttendanceGetPayload<{
  select: typeof attendanceSelect;
}>;

// ============================================================================
//  HELPERS
// ============================================================================

function toSessionSummary(session: SessionRow): AttendanceSessionSummary {
  return {
    id: session.id,
    eventId: session.eventId,
    name: session.name,
    mode: session.mode,
    status: session.status,
    opensAt: session.opensAt.toISOString(),
    closesAt: session.closesAt?.toISOString() ?? null,
    createdAt: session.createdAt.toISOString(),
  };
}

function toCheckInRecord(row: AttendanceRow): CheckInRecord {
  return {
    attendanceId: row.id,
    registrationId: row.registrationId,
    attendeeName: row.registration.attendeeName,
    attendeeEmail: row.registration.attendeeEmail,
    attendeeOrganization: row.registration.attendeeOrganization,
    registrationCode: row.registration.registrationCode,
    method: row.method,
    status: row.status,
    checkedInAt: row.checkedInAt.toISOString(),
  };
}

function toSyntheticRecord(
  registration: RegistrationRow,
  checkedInAt: Date,
): CheckInRecord {
  return {
    attendanceId: "",
    registrationId: registration.id,
    attendeeName: registration.attendeeName,
    attendeeEmail: registration.attendeeEmail,
    attendeeOrganization: registration.attendeeOrganization,
    registrationCode: registration.registrationCode,
    method: registration.checkInMethod ?? "SELF_CHECK_IN",
    status: "PRESENT",
    checkedInAt: checkedInAt.toISOString(),
  };
}

function formatCheckInTime(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function describeRegistrationStatus(status: RegistrationRow["status"]): string {
  switch (status) {
    case "PENDING_APPROVAL":
      return "menunggu persetujuan panitia";
    case "PENDING_PAYMENT":
      return "menunggu pembayaran";
    case "WAITLISTED":
      return "masih dalam daftar tunggu";
    case "CANCELLED":
      return "telah dibatalkan";
    case "EXPIRED":
      return "telah kedaluwarsa";
    case "REFUNDED":
      return "telah dikembalikan";
    case "REJECTED":
      return "ditolak oleh panitia";
    default:
      return status;
  }
}

async function getEventOrThrow(eventId: string): Promise<EventRow> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: eventSelect,
  });

  if (!event) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  return event;
}

async function getTotals(
  db: PrismaClient | Prisma.TransactionClient,
  eventId: string,
): Promise<AttendanceTotals> {
  const [registered, checkedIn] = await Promise.all([
    db.registration.count({ where: { eventId, status: "CONFIRMED" } }),
    db.registration.count({
      where: { eventId, status: "CONFIRMED", checkedInAt: { not: null } },
    }),
  ]);

  return { registered, checkedIn };
}

async function findActiveSession(
  eventId: string,
  modes?: readonly AttendanceSessionMode[],
): Promise<SessionRow | null> {
  const now = new Date();

  return prisma.attendanceSession.findFirst({
    where: {
      eventId,
      status: "OPEN",
      opensAt: { lte: now },
      OR: [{ closesAt: null }, { closesAt: { gt: now } }],
      ...(modes ? { mode: { in: [...modes] } } : {}),
    },
    orderBy: [{ opensAt: "desc" }, { createdAt: "desc" }],
    select: sessionSelect,
  });
}

async function resolveSessionForEvent(
  sessionId: string,
  eventId: string,
): Promise<string> {
  const session = await prisma.attendanceSession.findFirst({
    where: { id: sessionId, eventId },
    select: { id: true, status: true, opensAt: true, closesAt: true },
  });

  if (!session) {
    throw new AppError(
      "ATTENDANCE_SESSION_NOT_FOUND",
      "Sesi absensi tidak ditemukan untuk event ini.",
    );
  }

  const now = Date.now();
  const isExpired =
    session.status !== "OPEN" ||
    session.opensAt.getTime() > now ||
    (session.closesAt !== null && session.closesAt.getTime() < now);

  if (isExpired) {
    throw new AppError(
      "ATTENDANCE_SESSION_CLOSED",
      "Sesi absensi ini sudah ditutup.",
    );
  }

  return session.id;
}

/**
 * Resolves a scan payload to a registration within a single event.
 *
 * The camera always sends the 43-char `qrToken`, but the manual fallback lets
 * a volunteer type the short human-readable `registrationCode` (e.g.
 * `EVT-9A2KF`). Both are validated for shape before touching the database so
 * garbage scans cost no connection.
 */
async function findRegistrationByToken(
  eventId: string,
  rawToken: string,
): Promise<RegistrationRow | null> {
  const token = rawToken.trim();

  if (isValidQrToken(token)) {
    return prisma.registration.findFirst({
      where: { eventId, qrToken: token },
      select: registrationSelect,
    });
  }

  const code = token.toUpperCase();
  if (isValidTicketCode(code)) {
    return prisma.registration.findFirst({
      where: { eventId, registrationCode: code },
      select: registrationSelect,
    });
  }

  return null;
}

/**
 * Atomically records a single attendance row.
 *
 * The conditional `updateMany` on `Registration.checkedInAt` is the primary
 * double-scan guard: only one concurrent caller can flip it from NULL. The
 * UNIQUE indexes on `attendance` (registration+session and the partial ad-hoc
 * index) are the database-level backstop and are translated to
 * `ALREADY_CHECKED_IN` so the scanner shows a friendly message.
 */
async function performCheckIn(params: {
  event: EventRow;
  registration: RegistrationRow;
  sessionId: string | null;
  method: AttendanceMethod;
  scannedById: string | null;
  clientEventId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<CheckInResult> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_CHECK_IN_ATTEMPTS; attempt += 1) {
    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const now = new Date();

          const updated = await tx.registration.updateMany({
            where: {
              id: params.registration.id,
              status: "CONFIRMED",
              checkedInAt: null,
            },
            data: {
              checkedInAt: now,
              checkInMethod: params.method,
            },
          });

          if (updated.count !== 1) {
            const current = await tx.registration.findUnique({
              where: { id: params.registration.id },
              select: { status: true, checkedInAt: true },
            });

            if (current?.checkedInAt) {
              throw new AppError(
                "ALREADY_CHECKED_IN",
                `${params.registration.attendeeName} sudah tercatat hadir.`,
              );
            }

            throw new AppError(
              "REGISTRATION_NOT_CONFIRMED",
              "Hanya peserta berstatus terkonfirmasi yang dapat check-in.",
            );
          }

          const attendance = await tx.attendance.create({
            data: {
              tenantId: params.event.tenantId,
              eventId: params.event.id,
              registrationId: params.registration.id,
              sessionId: params.sessionId,
              method: params.method,
              status: "PRESENT",
              checkedInAt: now,
              scannedById: params.scannedById,
              clientEventId: params.clientEventId ?? null,
              ipAddress: params.ipAddress ?? null,
              userAgent: params.userAgent ?? null,
            },
            select: attendanceSelect,
          });

          const totals = await getTotals(tx, params.event.id);

          return { attendance, totals };
        },
        {
          isolationLevel: PrismaNamespace.TransactionIsolationLevel.ReadCommitted,
          maxWait: TRANSACTION_MAX_WAIT_MS,
          timeout: TRANSACTION_TIMEOUT_MS,
        },
      );

      return {
        ...toCheckInRecord(result.attendance),
        alreadyCheckedIn: false,
        replayed: false,
        totals: result.totals,
      };
    } catch (error) {
      lastError = error;

      if (isUniqueViolation(error)) {
        throw new AppError(
          "ALREADY_CHECKED_IN",
          `${params.registration.attendeeName} sudah tercatat hadir.`,
        );
      }

      if (isRetryableWriteConflict(error)) {
        continue;
      }

      throw error;
    }
  }

  console.error("[attendance] Exhausted check-in retries:", lastError);
  throw new AppError(
    "CONFLICT",
    "Check-in bentrok dengan proses lain. Silakan pindai ulang.",
  );
}

// ============================================================================
//  SESSIONS
// ============================================================================

/**
 * Opens an attendance window. Only OWNER/ADMIN/ORGANIZER may do this.
 * A session whose `opensAt` is in the future is created as SCHEDULED and is
 * ignored by the scanner until it becomes active.
 */
export async function createAttendanceSession(
  input: OpenAttendanceSessionInput,
  userId: string,
): Promise<AttendanceSessionSummary> {
  const name = input.name.trim();

  if (name.length < 2 || name.length > 120) {
    throw new AppError(
      "VALIDATION",
      "Nama sesi harus terdiri dari 2–120 karakter.",
    );
  }

  const event = await getEventOrThrow(input.eventId);

  await assertTenantRole(prisma, {
    tenantId: event.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  const opensAt = input.opensAt ?? new Date();
  const closesAt = input.closesAt ?? null;

  if (closesAt && closesAt.getTime() <= opensAt.getTime()) {
    throw new AppError(
      "VALIDATION",
      "Waktu tutup sesi harus setelah waktu buka.",
    );
  }

  const session = await prisma.attendanceSession.create({
    data: {
      tenantId: event.tenantId,
      eventId: event.id,
      name,
      mode: input.mode,
      status: opensAt.getTime() <= Date.now() ? "OPEN" : "SCHEDULED",
      opensAt,
      closesAt,
      createdById: userId,
    },
    select: sessionSelect,
  });

  return toSessionSummary(session);
}

/**
 * Closes an attendance window. Idempotent: closing an already-closed session
 * returns the current state instead of failing, so a double click is harmless.
 */
export async function closeAttendanceSession(
  sessionId: string,
  userId: string,
): Promise<AttendanceSessionSummary> {
  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    select: { ...sessionSelect, tenantId: true },
  });

  if (!session) {
    throw new AppError(
      "ATTENDANCE_SESSION_NOT_FOUND",
      "Sesi absensi tidak ditemukan.",
    );
  }

  await assertTenantRole(prisma, {
    tenantId: session.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  if (session.status === "CLOSED") {
    return toSessionSummary(session);
  }

  const updated = await prisma.attendanceSession.update({
    where: { id: session.id },
    data: {
      status: "CLOSED",
      closesAt: session.closesAt ?? new Date(),
    },
    select: sessionSelect,
  });

  return toSessionSummary(updated);
}

// ============================================================================
//  ORGANIZER CHECK-IN
// ============================================================================

/**
 * Records a check-in from an organizer/scanner.
 *
 * Throws `ALREADY_CHECKED_IN` for a duplicate scan, but replays successfully
 * when the same offline `clientEventId` is retried after a network failure.
 */
export async function recordCheckIn(
  input: RecordCheckInInput,
): Promise<CheckInResult> {
  const event = await getEventOrThrow(input.eventId);

  await assertEventAccess(prisma, {
    eventId: event.id,
    userId: input.scannedById,
    roles: CHECK_IN_OPERATOR_ROLES,
    staffRoles: ["CHECKIN_OPERATOR"],
  });

  // Offline scanner retry: same client-generated id returns the original row.
  if (input.clientEventId) {
    const replay = await prisma.attendance.findUnique({
      where: { clientEventId: input.clientEventId },
      select: attendanceSelect,
    });

    if (replay) {
      if (replay.eventId !== event.id) {
        throw new AppError(
          "TICKET_INVALID",
          "Tiket ini bukan milik event yang sedang dipindai.",
        );
      }

      return {
        ...toCheckInRecord(replay),
        alreadyCheckedIn: true,
        replayed: true,
        totals: await getTotals(prisma, event.id),
      };
    }
  }

  const registration = await findRegistrationByToken(
    event.id,
    input.qrToken,
  );

  if (!registration) {
    throw new AppError(
      "TICKET_INVALID",
      "Tiket tidak dikenali untuk event ini. Periksa kembali kode atau QR.",
    );
  }

  if (registration.status !== "CONFIRMED") {
    throw new AppError(
      "REGISTRATION_NOT_CONFIRMED",
      `Pendaftaran ${registration.attendeeName} ${describeRegistrationStatus(
        registration.status,
      )}. Hanya peserta terkonfirmasi yang dapat check-in.`,
    );
  }

  if (registration.checkedInAt) {
    const existing = await prisma.attendance.findFirst({
      where: { registrationId: registration.id },
      orderBy: { checkedInAt: "desc" },
      select: attendanceSelect,
    });

    const checkedInAt = existing?.checkedInAt ?? registration.checkedInAt;

    throw new AppError(
      "ALREADY_CHECKED_IN",
      `${registration.attendeeName} sudah check-in pada ${formatCheckInTime(
        checkedInAt,
        event.timezone,
      )}.`,
    );
  }

  const sessionId = input.sessionId
    ? await resolveSessionForEvent(input.sessionId, event.id)
    : ((await findActiveSession(event.id))?.id ?? null);

  return performCheckIn({
    event,
    registration,
    sessionId,
    method: input.method ?? "QR_SCAN",
    scannedById: input.scannedById,
    clientEventId: input.clientEventId ?? null,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
  });
}

// ============================================================================
//  SELF CHECK-IN (attendee)
// ============================================================================

/**
 * Attendee "Hadir" button for ONLINE/HYBRID events whose organizer has an open
 * self-service session. Guests are matched by the email on their confirmed
 * registration and the row is linked to their account.
 */
export async function selfCheckIn(
  input: SelfCheckInInput,
): Promise<CheckInResult> {
  const event = await getEventOrThrow(input.eventId);

  if (
    !SELF_CHECK_IN_EVENT_TYPES.includes(
      event.type as (typeof SELF_CHECK_IN_EVENT_TYPES)[number],
    )
  ) {
    throw new AppError(
      "ATTENDANCE_NOT_ELIGIBLE",
      "Absensi mandiri hanya tersedia untuk event Online atau Hybrid.",
    );
  }

  if (
    !ATTENDANCE_EVENT_STATUSES.includes(
      event.status as (typeof ATTENDANCE_EVENT_STATUSES)[number],
    )
  ) {
    throw new AppError(
      "EVENT_NOT_PUBLISHED",
      "Absensi belum tersedia untuk event ini.",
    );
  }

  const session = await findActiveSession(
    event.id,
    SELF_SERVICE_SESSION_MODES,
  );

  if (!session) {
    throw new AppError(
      "ATTENDANCE_SESSION_CLOSED",
      "Sesi absensi belum dibuka oleh panitia.",
    );
  }

  const email = input.user.email.trim().toLowerCase();

  const registration = await prisma.registration.findFirst({
    where: {
      eventId: event.id,
      status: "CONFIRMED",
      OR: [{ userId: input.user.id }, { attendeeEmail: email }],
    },
    select: registrationSelect,
  });

  if (!registration) {
    throw new AppError(
      "NOT_REGISTERED",
      "Anda belum terdaftar sebagai peserta event ini.",
    );
  }

  // Link a guest registration to the signed-in account when emails match.
  if (!registration.userId) {
    await prisma.registration.updateMany({
      where: { id: registration.id, userId: null },
      data: { userId: input.user.id },
    });
  }

  if (registration.checkedInAt) {
    const existing = await prisma.attendance.findFirst({
      where: { registrationId: registration.id },
      orderBy: { checkedInAt: "desc" },
      select: attendanceSelect,
    });

    return {
      ...(existing
        ? toCheckInRecord(existing)
        : toSyntheticRecord(registration, registration.checkedInAt)),
      alreadyCheckedIn: true,
      replayed: false,
      totals: await getTotals(prisma, event.id),
    };
  }

  try {
    return await performCheckIn({
      event,
      registration,
      sessionId: session.id,
      method: "SELF_CHECK_IN",
      scannedById: null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
  } catch (error) {
    // Two clicks / two tabs raced: return the winning record instead of an
    // error, so the attendee still sees a success state.
    if (isAppError(error) && error.code === "ALREADY_CHECKED_IN") {
      const existing = await prisma.attendance.findFirst({
        where: { registrationId: registration.id },
        orderBy: { checkedInAt: "desc" },
        select: attendanceSelect,
      });

      return {
        ...(existing
          ? toCheckInRecord(existing)
          : toSyntheticRecord(registration, new Date())),
        alreadyCheckedIn: true,
        replayed: false,
        totals: await getTotals(prisma, event.id),
      };
    }

    throw error;
  }
}

// ============================================================================
//  READ
// ============================================================================

export async function getAttendanceOverview(
  eventId: string,
  userId: string,
): Promise<AttendanceOverview> {
  const event = await getEventOrThrow(eventId);

  const actorRole = await assertEventAccess(prisma, {
    eventId: event.id,
    userId,
    roles: CHECK_IN_OPERATOR_ROLES,
    staffRoles: ["CHECKIN_OPERATOR"],
  });

  const now = new Date();

  const [sessions, activeSession, totals, recent] = await Promise.all([
    prisma.attendanceSession.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: sessionSelect,
    }),
    prisma.attendanceSession.findFirst({
      where: {
        eventId: event.id,
        status: "OPEN",
        opensAt: { lte: now },
        OR: [{ closesAt: null }, { closesAt: { gt: now } }],
      },
      orderBy: [{ opensAt: "desc" }, { createdAt: "desc" }],
      select: sessionSelect,
    }),
    getTotals(prisma, event.id),
    prisma.attendance.findMany({
      where: { eventId: event.id },
      orderBy: { checkedInAt: "desc" },
      take: RECENT_CHECK_IN_LIMIT,
      select: attendanceSelect,
    }),
  ]);

  return {
    event: {
      id: event.id,
      title: event.title,
      slug: event.slug,
      tenantSlug: event.tenant.slug,
      type: event.type,
      status: event.status,
      timezone: event.timezone,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
    },
    actorRole,
    totals,
    activeSession: activeSession ? toSessionSummary(activeSession) : null,
    sessions: sessions.map(toSessionSummary),
    recentCheckIns: recent.map(toCheckInRecord),
  };
}

/**
 * Public-safe availability check rendered on the attendee event page. Returns
 * flags only; never exposes the registration list.
 */
export async function getSelfCheckInState(
  eventId: string,
  user: { id: string; email: string } | null,
): Promise<SelfCheckInState> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { id: true, type: true, status: true },
  });

  if (!event) {
    return {
      eventEligible: false,
      sessionOpen: false,
      sessionName: null,
      requiresLogin: false,
      registered: false,
      alreadyCheckedIn: false,
      checkedInAt: null,
    };
  }

  const eventEligible =
    SELF_CHECK_IN_EVENT_TYPES.includes(
      event.type as (typeof SELF_CHECK_IN_EVENT_TYPES)[number],
    ) &&
    ATTENDANCE_EVENT_STATUSES.includes(
      event.status as (typeof ATTENDANCE_EVENT_STATUSES)[number],
    );

  if (!eventEligible) {
    return {
      eventEligible: false,
      sessionOpen: false,
      sessionName: null,
      requiresLogin: false,
      registered: false,
      alreadyCheckedIn: false,
      checkedInAt: null,
    };
  }

  const session = await findActiveSession(
    event.id,
    SELF_SERVICE_SESSION_MODES,
  );

  if (!session) {
    return {
      eventEligible: true,
      sessionOpen: false,
      sessionName: null,
      requiresLogin: false,
      registered: false,
      alreadyCheckedIn: false,
      checkedInAt: null,
    };
  }

  if (!user) {
    return {
      eventEligible: true,
      sessionOpen: true,
      sessionName: session.name,
      requiresLogin: true,
      registered: false,
      alreadyCheckedIn: false,
      checkedInAt: null,
    };
  }

  const registration = await prisma.registration.findFirst({
    where: {
      eventId: event.id,
      status: "CONFIRMED",
      OR: [
        { userId: user.id },
        { attendeeEmail: user.email.trim().toLowerCase() },
      ],
    },
    select: { id: true, checkedInAt: true },
  });

  return {
    eventEligible: true,
    sessionOpen: true,
    sessionName: session.name,
    requiresLogin: false,
    registered: Boolean(registration),
    alreadyCheckedIn: Boolean(registration?.checkedInAt),
    checkedInAt: registration?.checkedInAt?.toISOString() ?? null,
  };
}
