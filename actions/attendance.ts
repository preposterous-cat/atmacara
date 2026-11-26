"use server";

import { headers } from "next/headers";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import {
  closeAttendanceSession,
  createAttendanceSession,
  getAttendanceOverview,
  recordCheckIn,
  selfCheckIn,
  type AttendanceOverview,
  type AttendanceSessionSummary,
  type CheckInResult,
} from "@/services/attendance";

// ============================================================================
//  SCHEMAS
// ============================================================================

const uuidSchema = z.string().uuid("ID tidak valid.");

const sessionModeSchema = z.enum(["ONLINE_SELF", "OFFLINE_QR", "HYBRID"]);

const openSessionSchema = z
  .object({
    eventId: uuidSchema,

    name: z
      .string()
      .trim()
      .min(2, "Nama sesi minimal 2 karakter.")
      .max(120, "Nama sesi maksimal 120 karakter."),

    mode: sessionModeSchema,

    /**
     * Optional hard stop for the attendance window. `null` / omitted means the
     * session stays open until the organizer closes it manually.
     */
    closesAt: z.coerce.date().nullish(),
  })
  .refine(
    (value) => !value.closesAt || value.closesAt.getTime() > Date.now(),
    {
      message: "Waktu tutup sesi harus di masa depan.",
      path: ["closesAt"],
    },
  );

const closeSessionSchema = z.object({ sessionId: uuidSchema });

const scanTicketSchema = z.object({
  eventId: uuidSchema,

  /**
   * Raw scanner payload. The camera yields the 43-char opaque `qrToken`; the
   * manual fallback may send the short human-readable ticket code instead.
   * Shape validation happens in the service so both formats stay supported.
   */
  qrToken: z
    .string()
    .trim()
    .min(4, "Kode tiket terlalu pendek.")
    .max(128, "Kode tiket terlalu panjang."),

  /** Optional: pin the scan to a specific session instead of the active one. */
  sessionId: uuidSchema.nullish(),

  /**
   * Client-generated UUID so an offline scanner can safely retry the same scan
   * after a network failure without creating a duplicate attendance row.
   */
  clientEventId: z.string().trim().min(8).max(64).nullish(),

  /**
   * How the ticket code reached the server. Manual entry (typing the short
   * ticket code) is audited separately from a real camera QR scan so reports
   * stay accurate. Defaults to QR_SCAN for older clients.
   */
  method: z.enum(["QR_SCAN", "MANUAL"]).optional(),
});

const eventIdSchema = z.object({ eventId: uuidSchema });

export type OpenSessionActionInput = z.input<typeof openSessionSchema>;
export type ScanTicketActionInput = z.input<typeof scanTicketSchema>;
export type CloseSessionActionInput = z.input<typeof closeSessionSchema>;
export type SelfCheckInActionInput = z.input<typeof eventIdSchema>;

// ============================================================================
//  HELPERS
// ============================================================================

/** Request metadata is derived server-side; the client can never spoof it. */
async function getRequestMetadata(): Promise<{
  ipAddress: string | null;
  userAgent: string | null;
}> {
  const headerStore = await headers();

  const forwardedFor = headerStore.get("x-forwarded-for");
  const ipAddress =
    forwardedFor?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip") ||
    null;

  const userAgent = headerStore.get("user-agent")?.slice(0, 2000) || null;

  return { ipAddress, userAgent };
}

// ============================================================================
//  ORGANIZER ACTIONS
// ============================================================================

/**
 * Opens an attendance window. Only OWNER/ADMIN/ORGANIZER may call this; the
 * service re-checks the tenant membership so the action is safe on its own.
 */
export async function openSessionAction(
  input: OpenSessionActionInput,
): Promise<ActionResult<AttendanceSessionSummary>> {
  return runAction(async () => {
    const parsed = parseInput(openSessionSchema, input);
    const user = await requireCurrentUser();

    return createAttendanceSession(
      {
        eventId: parsed.eventId,
        name: parsed.name,
        mode: parsed.mode,
        closesAt: parsed.closesAt ?? null,
      },
      user.id,
    );
  });
}

/** Closes an attendance window immediately. */
export async function closeSessionAction(
  input: CloseSessionActionInput,
): Promise<ActionResult<AttendanceSessionSummary>> {
  return runAction(async () => {
    const parsed = parseInput(closeSessionSchema, input);
    const user = await requireCurrentUser();

    return closeAttendanceSession(parsed.sessionId, user.id);
  });
}

/**
 * Validates a scanned ticket and records attendance.
 *
 * Success returns the attendee snapshot (name, organization, status) so the
 * scanner can show a live confirmation card. Errors use stable codes the UI
 * maps to friendly messages (`TICKET_INVALID`, `ALREADY_CHECKED_IN`,
 * `REGISTRATION_NOT_CONFIRMED`, `FORBIDDEN`, …).
 */
export async function scanTicketAction(
  input: ScanTicketActionInput,
): Promise<ActionResult<CheckInResult>> {
  return runAction(async () => {
    const parsed = parseInput(scanTicketSchema, input);
    const user = await requireCurrentUser();
    const { ipAddress, userAgent } = await getRequestMetadata();

    return recordCheckIn({
      eventId: parsed.eventId,
      qrToken: parsed.qrToken,
      scannedById: user.id,
      method: parsed.method ?? "QR_SCAN",
      sessionId: parsed.sessionId ?? null,
      clientEventId: parsed.clientEventId ?? null,
      ipAddress,
      userAgent,
    });
  });
}

/** Stats + recent scan feed used by the scanner page (re-fetched on demand). */
export async function getCheckInOverviewAction(
  input: SelfCheckInActionInput,
): Promise<ActionResult<AttendanceOverview>> {
  return runAction(async () => {
    const parsed = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return getAttendanceOverview(parsed.eventId, user.id);
  });
}

// ============================================================================
//  ATTENDEE ACTIONS
// ============================================================================

/**
 * Attendee-facing "Konfirmasi Kehadiran (Hadir)" button for ONLINE/HYBRID
 * events. The session must be open and the caller must own a CONFIRMED
 * registration (matched by account id or verified email).
 */
export async function selfCheckInAction(
  input: SelfCheckInActionInput,
): Promise<ActionResult<CheckInResult>> {
  return runAction(async () => {
    const parsed = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();
    const { ipAddress, userAgent } = await getRequestMetadata();

    return selfCheckIn({
      eventId: parsed.eventId,
      user: { id: user.id, email: user.email },
      ipAddress,
      userAgent,
    });
  });
}
