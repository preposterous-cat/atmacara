import "server-only";

import type {
  OnlinePlatform,
  RegistrationStatus,
} from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * ============================================================================
 *  PROTECTED MEETING LINKS
 * ============================================================================
 * Meeting credentials are never part of the public event projection. They are
 * released only when ALL of the following hold:
 *
 *   1. The event is ONLINE or HYBRID.
 *   2. The viewer is signed in.
 *   3. The viewer has a CONFIRMED registration for this event.
 *   4. The event is ONGOING, or starts within `MEETING_UNLOCK_MINUTES`.
 *
 * The caller (public landing page) renders the result; hidden reasons never
 * carry the URL or password, so a Server Component cannot accidentally leak
 * them into the RSC payload.
 */

/** Links unlock 15 minutes before `startAt` (or immediately when ONGOING). */
export const MEETING_UNLOCK_MINUTES = 15;

export type MeetingAccessReason =
  | "AVAILABLE"
  | "NOT_ONLINE"
  | "NO_MEETING_URL"
  | "LOGIN_REQUIRED"
  | "REGISTRATION_REQUIRED"
  | "REGISTRATION_PENDING"
  | "TOO_EARLY"
  | "EVENT_ENDED";

export interface MeetingAccess {
  reason: MeetingAccessReason;
  /** True only for `AVAILABLE`. */
  visible: boolean;
  meetingUrl: string | null;
  meetingPassword: string | null;
  onlinePlatform: OnlinePlatform | null;
  registrationStatus: RegistrationStatus | null;
  /** ISO timestamp when the link becomes visible (startAt - 15 minutes). */
  availableAt: string | null;
}

function hidden(
  reason: MeetingAccessReason,
  extras: Partial<Omit<MeetingAccess, "reason" | "visible">> = {},
): MeetingAccess {
  return {
    reason,
    visible: false,
    meetingUrl: null,
    meetingPassword: null,
    onlinePlatform: extras.onlinePlatform ?? null,
    registrationStatus: extras.registrationStatus ?? null,
    availableAt: extras.availableAt ?? null,
  };
}

export async function getMeetingAccess(
  eventId: string,
  user: { id: string; email: string } | null,
): Promise<MeetingAccess> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: {
      type: true,
      status: true,
      startAt: true,
      endAt: true,
      meetingUrl: true,
      meetingPassword: true,
      onlinePlatform: true,
    },
  });

  // The landing page already validated the event; treat a missing row as
  // "nothing to show" instead of throwing inside the render.
  if (!event || event.type === "OFFLINE") {
    return hidden("NOT_ONLINE");
  }

  const availableAt = new Date(
    event.startAt.getTime() - MEETING_UNLOCK_MINUTES * 60_000,
  ).toISOString();

  const base = {
    onlinePlatform: event.onlinePlatform,
    availableAt,
  } as const;

  if (!event.meetingUrl) {
    return hidden("NO_MEETING_URL", base);
  }

  if (!user) {
    return hidden("LOGIN_REQUIRED", base);
  }

  // A registration is matched by account OR by the email used at signup, so
  // tickets bought before creating an account still unlock the link.
  const registration = await prisma.registration.findFirst({
    where: {
      eventId,
      OR: [
        { userId: user.id },
        { attendeeEmail: user.email.trim().toLowerCase() },
      ],
    },
    orderBy: { createdAt: "desc" },
    select: { status: true },
  });

  if (!registration) {
    return hidden("REGISTRATION_REQUIRED", base);
  }

  if (registration.status !== "CONFIRMED") {
    return hidden("REGISTRATION_PENDING", {
      ...base,
      registrationStatus: registration.status,
    });
  }

  const now = Date.now();

  if (now > event.endAt.getTime()) {
    return hidden("EVENT_ENDED", {
      ...base,
      registrationStatus: registration.status,
    });
  }

  const unlocked =
    event.status === "ONGOING" ||
    now >= event.startAt.getTime() - MEETING_UNLOCK_MINUTES * 60_000;

  if (!unlocked) {
    return hidden("TOO_EARLY", {
      ...base,
      registrationStatus: registration.status,
    });
  }

  return {
    reason: "AVAILABLE",
    visible: true,
    meetingUrl: event.meetingUrl,
    meetingPassword: event.meetingPassword,
    onlinePlatform: event.onlinePlatform,
    registrationStatus: registration.status,
    availableAt,
  };
}
