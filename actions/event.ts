"use server";

import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import type { Prisma } from "@/lib/generated/prisma/client";
import { sanitizeMarkdown } from "@/lib/markdown";
import {
  agendaSchema,
  eventPartnerSchema,
  eventPersonSchema,
  organizerContactSchema,
} from "@/lib/event-content-schema";
import { parseInput } from "@/lib/validation";
import {
  archiveEvent,
  closeRegistration,
  createEvent,
  getEventById,
  listEvents,
  publishEvent,
  updateEvent,
  type EventDetail,
  type EventSummary,
  type ListEventsResult,
} from "@/services/event";

// ============================================================================
//  SCHEMAS
// ============================================================================

const eventTypeSchema = z.enum(["ONLINE", "OFFLINE", "HYBRID"]);
const eventStatusSchema = z.enum([
  "DRAFT",
  "PUBLISHED",
  "REGISTRATION_CLOSED",
  "ONGOING",
  "COMPLETED",
  "CANCELLED",
  "ARCHIVED",
]);
const onlinePlatformSchema = z.enum([
  "ZOOM",
  "GOOGLE_MEET",
  "MICROSOFT_TEAMS",
  "WEBEX",
  "YOUTUBE_LIVE",
  "OTHER",
]);
const uuidSchema = z.string().uuid("ID tidak valid.");

const optionalUrl = z
  .string()
  .trim()
  .max(2000, "URL terlalu panjang.")
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "URL harus menggunakan http:// atau https://.")
  .nullish();

const registrationFormFieldSchema = z.record(z.string(), z.unknown());

/**
 * Fields shared by create and update. Refinements live on the composed schemas
 * below because `.refine()` cannot be followed by `.partial()`.
 */
const eventFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Judul event minimal 3 karakter.")
    .max(200, "Judul event maksimal 200 karakter."),
  slug: z.string().trim().max(120).optional(),
  summary: z.string().trim().max(500).nullish(),
  description: z
    .string()
    .max(50_000, "Deskripsi maksimal 50.000 karakter.")
    .nullish()
    .transform(sanitizeMarkdown),

  type: eventTypeSchema,
  timezone: z.string().trim().min(1).max(63).optional(),

  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  registrationOpensAt: z.coerce.date().nullish(),
  registrationClosesAt: z.coerce.date().nullish(),

  quota: z.number().int().min(0).max(1_000_000).nullish(),
  waitlistEnabled: z.boolean().optional(),
  requiresApproval: z.boolean().optional(),

  isPaid: z.boolean().optional(),
  price: z.coerce.number().min(0).max(1_000_000_000).optional(),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "Mata uang harus kode ISO 4217.")
    .optional(),
  paymentMethod: z.enum(["GATEWAY", "BANK_TRANSFER", "QRIS", "BANK_AND_QRIS"]).optional(),
  bankName: z.string().trim().max(100).nullish(),
  bankAccountNumber: z.string().trim().max(40).nullish(),
  bankAccountName: z.string().trim().max(160).nullish(),
  paymentInstructions: z.string().trim().max(2000).nullish(),
  qrisImageUrl: optionalUrl,
  paymentConnectionId: uuidSchema.nullish(),

  onlinePlatform: onlinePlatformSchema.nullish(),
  meetingUrl: optionalUrl,
  meetingPassword: z.string().trim().max(120).nullish(),

  venueName: z.string().trim().max(200).nullish(),
  venueAddress: z.string().trim().max(2000).nullish(),
  venueCity: z.string().trim().max(100).nullish(),
  venueProvince: z.string().trim().max(100).nullish(),
  venuePostalCode: z.string().trim().max(10).nullish(),
  venueCountry: z.string().trim().length(2).optional(),
  latitude: z.coerce.number().min(-90).max(90).nullish(),
  longitude: z.coerce.number().min(-180).max(180).nullish(),
  mapsUrl: optionalUrl,

  coverImageUrl: optionalUrl,
  virtualBackgroundUrl: optionalUrl,
  themeColor: z
    .string()
    .trim()
    .regex(
      /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/,
      "Warna harus format hex (#RRGGBB).",
    )
    .nullish(),

  isPublic: z.boolean().optional(),
  seoTitle: z.string().trim().max(70).nullish(),
  seoDescription: z.string().trim().max(160).nullish(),

  registrationForm: z.array(registrationFormFieldSchema).max(100).nullish(),
  eventPeople: z.array(eventPersonSchema).max(50).nullish(),
  agenda: agendaSchema.nullish(),
  organizerContact: organizerContactSchema.nullish(),
  eventPartners: z.array(eventPartnerSchema).max(50).nullish(),
});

function validateWindowShape(value: {
  startAt?: Date;
  endAt?: Date;
  registrationOpensAt?: Date | null;
  registrationClosesAt?: Date | null;
}): boolean {
  if (value.startAt && value.endAt && value.endAt <= value.startAt) {
    return false;
  }

  if (
    value.registrationOpensAt &&
    value.registrationClosesAt &&
    value.registrationClosesAt <= value.registrationOpensAt
  ) {
    return false;
  }

  if (
    value.registrationClosesAt &&
    value.endAt &&
    value.registrationClosesAt > value.endAt
  ) {
    return false;
  }

  return true;
}

const createEventSchema = eventFieldsSchema
  .extend({ tenantId: uuidSchema })
  .refine(validateWindowShape, {
    message: "Rentang waktu event/pendaftaran tidak valid.",
    path: ["endAt"],
  });

const updateEventSchema = eventFieldsSchema
  .omit({ slug: true })
  .partial()
  .extend({
    eventId: uuidSchema,
    expectedVersion: z.number().int().min(0).optional(),
  })
  .refine(validateWindowShape, {
    message: "Rentang waktu event/pendaftaran tidak valid.",
    path: ["endAt"],
  });

const listEventsSchema = z.object({
  tenantId: uuidSchema,
  status: eventStatusSchema.optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  includeArchived: z.boolean().optional(),
});

const eventIdSchema = z.object({ eventId: uuidSchema });

// ============================================================================
//  PUBLIC ACTION TYPES
// ============================================================================

export type CreateEventActionInput = z.input<typeof createEventSchema>;
export type UpdateEventActionInput = z.input<typeof updateEventSchema>;
export type ListEventsActionInput = z.input<typeof listEventsSchema>;

// ============================================================================
//  ACTIONS
// ============================================================================

export async function createEventAction(
  input: CreateEventActionInput,
): Promise<ActionResult<EventSummary>> {
  return runAction(async () => {
    const parsed = parseInput(createEventSchema, input);
    const user = await requireCurrentUser();
    const { tenantId, ...fields } = parsed;

    return createEvent(
      {
        ...fields,
        registrationForm: fields.registrationForm as
          | Prisma.InputJsonValue
          | null
          | undefined,
      },
      tenantId,
      user.id,
    );
  });
}

export async function updateEventAction(
  input: UpdateEventActionInput,
): Promise<ActionResult<EventDetail>> {
  return runAction(async () => {
    const parsed = parseInput(updateEventSchema, input);
    const user = await requireCurrentUser();
    const { eventId, expectedVersion, ...fields } = parsed;

    return updateEvent(eventId, {
      ...fields,
      expectedVersion,
      registrationForm: fields.registrationForm as
        | Prisma.InputJsonValue
        | null
        | undefined,
    }, user.id);
  });
}

export async function publishEventAction(
  input: { eventId: string },
): Promise<ActionResult<EventSummary>> {
  return runAction(async () => {
    const { eventId } = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return publishEvent(eventId, user.id);
  });
}

export async function archiveEventAction(
  input: { eventId: string },
): Promise<ActionResult<EventSummary>> {
  return runAction(async () => {
    const { eventId } = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return archiveEvent(eventId, user.id);
  });
}

export async function closeRegistrationAction(
  input: { eventId: string },
): Promise<ActionResult<EventSummary>> {
  return runAction(async () => {
    const { eventId } = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return closeRegistration(eventId, user.id);
  });
}

export async function getEventAction(
  input: { eventId: string },
): Promise<ActionResult<EventDetail>> {
  return runAction(async () => {
    const { eventId } = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return getEventById(eventId, user.id);
  });
}

export async function listEventsAction(
  input: ListEventsActionInput,
): Promise<ActionResult<ListEventsResult>> {
  return runAction(async () => {
    const parsed = parseInput(listEventsSchema, input);
    const user = await requireCurrentUser();
    const { tenantId, ...filters } = parsed;

    return listEvents(tenantId, user.id, filters);
  });
}
