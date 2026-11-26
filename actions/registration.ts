"use server";

import { headers } from "next/headers";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { getCurrentUser, requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import { requestGuestTicketRecovery } from "@/services/guest-ticket-recovery";
import { sendGuestTicketEmail } from "@/services/guest-ticket-mail";
import {
  cancelRegistration,
  registerForEvent,
  type RegistrationTicket,
} from "@/services/registration";

// ============================================================================
//  SCHEMAS
// ============================================================================

const uuidSchema = z.string().uuid("ID tidak valid.");

/**
 * Everything here is attendee-supplied and untrusted. `userId`, `ipAddress` and
 * `userAgent` are deliberately NOT part of the schema: they are derived on the
 * server and can never be spoofed by the client.
 */
const registerForEventSchema = z.object({
  eventId: uuidSchema,

  attendeeName: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(160, "Nama maksimal 160 karakter."),
  attendeeEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email terlalu panjang.")
    .email("Format email tidak valid."),

  attendeePhone: z.string().trim().min(7, "Nomor HP minimal 7 karakter.").max(32, "Nomor HP maksimal 32 karakter.").regex(/^[+\d][\d\s().-]*$/, "Format nomor HP tidak valid."),
  attendeeOrganization: z.string().trim().max(200).optional(),
  attendeeJobTitle: z.string().trim().max(120).optional(),
  attendeeCity: z.string().trim().max(100).optional(),
  attendeeProvince: z.string().trim().max(100).optional(),
  attendeeCountry: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Kode negara harus 2 huruf.")
    .optional(),

  customFields: z.record(z.string(), z.unknown()).optional(),
  source: z.string().trim().max(60).optional(),
});

const cancelRegistrationSchema = z.object({
  registrationId: uuidSchema,
  reason: z.string().trim().max(500).optional(),
});


export type RegisterForEventActionInput = z.input<typeof registerForEventSchema>;
export type CancelRegistrationActionInput = z.input<
  typeof cancelRegistrationSchema
>;

// ============================================================================
//  HELPERS
// ============================================================================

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
//  ACTIONS
// ============================================================================

/**
 * Registers an attendee. Works for guests (userId = null) and signed-in users
 * (ticket linked to their account). Returns the ticket including the QR token;
 * the UI renders that token as a QR image and must treat it as a secret.
 */
export async function registerForEventAction(
  input: RegisterForEventActionInput,
): Promise<ActionResult<RegistrationTicket>> {
  return runAction(async () => {
    const parsed = parseInput(registerForEventSchema, input);

    // Guest checkout is supported: a missing session is not an error here.
    const user = await getCurrentUser();
    const { ipAddress, userAgent } = await getRequestMetadata();

    const ticket = await registerForEvent({
      ...parsed,
      userId: user?.id ?? null,
      ipAddress,
      userAgent,
    });
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim();
    if (ticket.status === "CONFIRMED" && apiKey && from) {
      try {
        await sendGuestTicketEmail({
          apiKey,
          from,
          email: ticket.attendeeEmail,
          eventTitle: ticket.event.title,
          registrationCode: ticket.registrationCode,
          qrToken: ticket.qrToken,
          attendeeName: ticket.attendeeName,
        });
      } catch (error) {
        console.error("[registration] Ticket email failed:", error);
      }
    }
    return ticket;
  });
}

const requestTicketRecoverySchema = z.object({
  attendeeEmail: z.string().trim().toLowerCase().email().max(254),
  attendeePhone: z.string().trim().min(7).max(32),
});

export async function requestGuestTicketRecoveryAction(input: z.input<typeof requestTicketRecoverySchema>): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(requestTicketRecoverySchema, input);
    await requestGuestTicketRecovery(parsed.attendeeEmail, parsed.attendeePhone);
    return null;
  });
}

/**
 * Cancels a registration. Allowed for the ticket owner or a tenant event
 * manager. Releases the quota slot exactly once (idempotency guard:
 * `quotaReleasedAt`).
 */
export async function cancelRegistrationAction(
  input: CancelRegistrationActionInput,
): Promise<ActionResult<{ id: string; status: "CANCELLED" }>> {
  return runAction(async () => {
    const parsed = parseInput(cancelRegistrationSchema, input);
    const user = await requireCurrentUser();

    return cancelRegistration({
      registrationId: parsed.registrationId,
      actorUserId: user.id,
      reason: parsed.reason,
    });
  });
}
