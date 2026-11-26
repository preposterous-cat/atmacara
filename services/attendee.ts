import "server-only";

import type {
  EventStatus,
  EventType,
  RegistrationStatus,
} from "@/lib/generated/prisma/enums";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  loadPostEventViews,
  type PostEventView,
} from "@/services/post-event";

/**
 * ============================================================================
 *  ATTENDEE PORTAL ("TIKET SAYA")
 * ============================================================================
 * A ticket belongs to the signed-in attendee when the registration was made
 * with their account (`userId`) OR with the email address of that account.
 * The second branch covers the common "register as guest, create an account
 * afterwards" flow.
 *
 * `virtualBackgroundUrl` is intentionally NOT part of the base ticket query:
 * the asset URL is attached afterwards and only for events where this attendee
 * holds a CONFIRMED registration. That keeps the URL out of the RSC payload of
 * cancelled/pending tickets and out of every anonymous page.
 */

/** Public-safe event summary embedded in a ticket. */
export interface MyTicketEvent {
  id: string;
  title: string;
  slug: string;
  type: EventType;
  status: EventStatus;
  startAt: string;
  endAt: string;
  timezone: string;
  venueName: string | null;
  /** Only filled for CONFIRMED registrations; `null` otherwise. */
  virtualBackgroundUrl: string | null;
  tenant: { name: string; slug: string };
}

export interface MyTicket {
  id: string;
  registrationCode: string;
  /** Opaque secret encoded in the QR. Only rendered to its owner. */
  qrToken: string;
  status: RegistrationStatus;
  checkedInAt: string | null;
  createdAt: string;
  event: MyTicketEvent;
  /**
   * Survey/certificate state for events that already started. `null` for
   * upcoming events so future questionnaires never bloat the ticket payload.
   */
  postEvent: PostEventView | null;
}

export interface MyRegistrationTotals {
  /** Every registration, including CANCELLED/EXPIRED history. */
  registrations: number;
  upcoming: number;
  past: number;
  confirmed: number;
  attended: number;
}

export interface MyRegistrations {
  /** Ongoing + future events, soonest first. */
  upcoming: MyTicket[];
  /** Events that already ended, most recent first. */
  past: MyTicket[];
  totals: MyRegistrationTotals;
}

const ticketSelect = {
  id: true,
  registrationCode: true,
  qrToken: true,
  status: true,
  checkedInAt: true,
  createdAt: true,
  event: {
    select: {
      id: true,
      title: true,
      slug: true,
      type: true,
      status: true,
      startAt: true,
      endAt: true,
      timezone: true,
      venueName: true,
      tenant: { select: { name: true, slug: true } },
    },
  },
} satisfies Prisma.RegistrationSelect;

type TicketRow = Prisma.RegistrationGetPayload<{
  select: typeof ticketSelect;
}>;

/** Normalizes the account email for the `attendeeEmail` branch of the query. */
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Loads the full ticket history of the signed-in attendee, split into
 * upcoming/ongoing and past events.
 *
 * `userEmail` must be the verified email of the authenticated account (see
 * `getCurrentUser()`), never a value supplied by the client.
 */
export async function getMyRegistrations(
  userId: string,
  userEmail: string,
): Promise<MyRegistrations> {
  const email = normalizeEmail(userEmail);

  const rows = await prisma.registration.findMany({
    where: {
      event: { deletedAt: null },
      OR: [
        { userId },
        // An empty email would match every malformed row; skip it instead.
        ...(email.length > 0 ? [{ attendeeEmail: email }] : []),
      ],
    },
    select: ticketSelect,
    orderBy: [{ event: { startAt: "asc" } }, { createdAt: "asc" }],
  });

  const backgrounds = await loadVirtualBackgrounds(rows);

  const now = Date.now();

  const postEvents = await loadPostEventViews(
    rows
      .filter((row) => row.event.startAt.getTime() <= now)
      .map((row) => ({
        id: row.id,
        eventId: row.event.id,
        status: row.status,
        checkedInAt: row.checkedInAt,
      })),
    new Date(now),
  );

  const upcoming: MyTicket[] = [];
  const past: MyTicket[] = [];

  for (const row of rows) {
    const ticket = toTicket(row, backgrounds, postEvents);
    const hasEnded = new Date(row.event.endAt).getTime() < now;

    if (hasEnded) {
      past.push(ticket);
    } else {
      upcoming.push(ticket);
    }
  }

  // Upcoming stays soonest-first (query order); history reads newest-first.
  past.reverse();

  return {
    upcoming,
    past,
    totals: {
      registrations: rows.length,
      upcoming: upcoming.length,
      past: past.length,
      confirmed: rows.filter((row) => row.status === "CONFIRMED").length,
      attended: rows.filter((row) => row.checkedInAt !== null).length,
    },
  };
}

/**
 * Fetches the virtual background URLs for the events where this attendee is
 * CONFIRMED, so a non-confirmed ticket never carries the asset URL.
 */
async function loadVirtualBackgrounds(
  rows: readonly TicketRow[],
): Promise<Map<string, string>> {
  const confirmedEventIds = [
    ...new Set(
      rows.filter((row) => row.status === "CONFIRMED").map((row) => row.event.id),
    ),
  ];

  if (confirmedEventIds.length === 0) return new Map();

  const events = await prisma.event.findMany({
    where: {
      id: { in: confirmedEventIds },
      deletedAt: null,
      virtualBackgroundUrl: { not: null },
    },
    select: { id: true, virtualBackgroundUrl: true },
  });

  const map = new Map<string, string>();

  for (const event of events) {
    // `not: null` does not narrow the generated type.
    if (event.virtualBackgroundUrl) {
      map.set(event.id, event.virtualBackgroundUrl);
    }
  }

  return map;
}

function toTicket(
  row: TicketRow,
  backgrounds: ReadonlyMap<string, string>,
  postEvents: ReadonlyMap<string, PostEventView>,
): MyTicket {
  return {
    id: row.id,
    registrationCode: row.registrationCode,
    qrToken: row.qrToken,
    status: row.status,
    checkedInAt: row.checkedInAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    postEvent: postEvents.get(row.id) ?? null,
    event: {
      id: row.event.id,
      title: row.event.title,
      slug: row.event.slug,
      type: row.event.type,
      status: row.event.status,
      startAt: row.event.startAt.toISOString(),
      endAt: row.event.endAt.toISOString(),
      timezone: row.event.timezone,
      venueName: row.event.venueName,
      virtualBackgroundUrl:
        row.status === "CONFIRMED"
          ? (backgrounds.get(row.event.id) ?? null)
          : null,
      tenant: row.event.tenant,
    },
  };
}

// ============================================================================
//  CONFIRMED-ATTENDEE ACCESS (public event page)
// ============================================================================

export interface ConfirmedAttendeeAccess {
  /** True only when the latest registration for this event is CONFIRMED. */
  isConfirmed: boolean;
  registrationStatus: RegistrationStatus | null;
  /**
   * Included only for confirmed attendees. PUBLIC EVENT PAGES MUST NOT receive
   * this value for anyone else.
   */
  virtualBackgroundUrl: string | null;
}

function noAccess(): ConfirmedAttendeeAccess {
  return {
    isConfirmed: false,
    registrationStatus: null,
    virtualBackgroundUrl: null,
  };
}

/**
 * Resolves the attendee-only perks of a public event page (currently the
 * virtual background). Mirrors `getMeetingAccess()`: the newest registration
 * for the event decides the status, and credentials/assets are only loaded
 * after the CONFIRMED check.
 */
export async function getConfirmedAttendeeAccess(
  eventId: string,
  user: { id: string; email: string } | null,
): Promise<ConfirmedAttendeeAccess> {
  if (!user) return noAccess();

  const email = normalizeEmail(user.email);

  const registration = await prisma.registration.findFirst({
    where: {
      eventId,
      event: { deletedAt: null },
      OR: [
        { userId: user.id },
        ...(email.length > 0 ? [{ attendeeEmail: email }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    select: { status: true },
  });

  if (!registration) return noAccess();

  if (registration.status !== "CONFIRMED") {
    return {
      isConfirmed: false,
      registrationStatus: registration.status,
      virtualBackgroundUrl: null,
    };
  }

  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { virtualBackgroundUrl: true },
  });

  return {
    isConfirmed: true,
    registrationStatus: registration.status,
    virtualBackgroundUrl: event?.virtualBackgroundUrl ?? null,
  };
}
