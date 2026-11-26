"use server";

import { headers } from "next/headers";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import {
  getSurveyManager,
  getSurveyRecap,
  saveSurvey,
  submitSurvey,
  type SaveSurveyInput,
  type SubmitSurveyResult,
  type SurveyManagerData,
  type SurveyRecap,
} from "@/services/survey";

// ============================================================================
//  SCHEMAS
// ============================================================================

const uuidSchema = z.string().uuid("ID tidak valid.");

const surveyQuestionSchema = z.object({
  type: z.enum(["TEXT", "RATING", "CHOICE"], {
    message: "Tipe pertanyaan tidak valid.",
  }),
  label: z
    .string()
    .trim()
    .min(3, "Pertanyaan minimal 3 karakter.")
    .max(300, "Pertanyaan maksimal 300 karakter."),
  description: z
    .string()
    .trim()
    .max(1000, "Deskripsi pertanyaan maksimal 1.000 karakter.")
    .nullish(),
  isRequired: z.boolean(),
  minValue: z.number().int().min(1).max(9).nullish(),
  maxValue: z.number().int().min(2).max(10).nullish(),
  minLabel: z.string().trim().max(80).nullish(),
  maxLabel: z.string().trim().max(80).nullish(),
  options: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(120),
      }),
    )
    .max(10)
    .optional(),
});

const saveSurveySchema = z.object({
  eventId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(3, "Judul survei minimal 3 karakter.")
    .max(200, "Judul survei maksimal 200 karakter."),
  description: z
    .string()
    .trim()
    .max(2000, "Deskripsi survei maksimal 2.000 karakter.")
    .nullish(),
  status: z.enum(["DRAFT", "ACTIVE", "CLOSED"]),
  isRequiredForCertificate: z.boolean(),
  opensAt: z.coerce.date().nullish(),
  closesAt: z.coerce.date().nullish(),
  questions: z.array(surveyQuestionSchema).max(20).optional(),
});

const submitSurveySchema = z.object({
  surveyId: uuidSchema,
  registrationId: uuidSchema,
  answers: z
    .array(
      z.object({
        questionId: uuidSchema,
        value: z
          .union([
            z.string().max(2000, "Jawaban maksimal 2.000 karakter."),
            z.number(),
            z.null(),
          ])
          .optional(),
      }),
    )
    .max(100),
});

const eventIdSchema = z.object({ eventId: uuidSchema });

// ============================================================================
//  PUBLIC ACTION TYPES
// ============================================================================

export type SaveSurveyActionInput = z.input<typeof saveSurveySchema>;
export type SubmitSurveyActionInput = z.input<typeof submitSurveySchema>;

// ============================================================================
//  ORGANIZER ACTIONS
// ============================================================================

export async function getSurveyManagerAction(input: {
  eventId: string;
}): Promise<ActionResult<SurveyManagerData>> {
  return runAction(async () => {
    const { eventId } = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return getSurveyManager(eventId, user.id);
  });
}

export async function getSurveyRecapAction(input: {
  eventId: string;
}): Promise<ActionResult<SurveyRecap | null>> {
  return runAction(async () => {
    const { eventId } = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return getSurveyRecap(eventId, user.id);
  });
}

export async function saveSurveyAction(
  input: SaveSurveyActionInput,
): Promise<ActionResult<SurveyManagerData>> {
  return runAction(async () => {
    const parsed = parseInput(saveSurveySchema, input);
    const user = await requireCurrentUser();

    const payload: SaveSurveyInput = {
      eventId: parsed.eventId,
      userId: user.id,
      title: parsed.title,
      description: parsed.description ?? null,
      status: parsed.status,
      isRequiredForCertificate: parsed.isRequiredForCertificate,
      opensAt: parsed.opensAt ?? null,
      closesAt: parsed.closesAt ?? null,
      ...(parsed.questions ? { questions: parsed.questions } : {}),
    };

    return saveSurvey(payload);
  });
}

// ============================================================================
//  ATTENDEE ACTION
// ============================================================================

async function requestContext(): Promise<{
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

/**
 * Submits the post-event questionnaire for the signed-in attendee.
 *
 * `registrationId` is validated against the account (owner id or the email used
 * at registration); `surveyId` must belong to the registration's event. The
 * service enforces the "one response per registration" rule.
 */
export async function submitSurveyAction(
  input: SubmitSurveyActionInput,
): Promise<ActionResult<SubmitSurveyResult>> {
  return runAction(async () => {
    const parsed = parseInput(submitSurveySchema, input);
    const user = await requireCurrentUser();
    const context = await requestContext();

    return submitSurvey({
      surveyId: parsed.surveyId,
      registrationId: parsed.registrationId,
      user: { id: user.id, email: user.email },
      answers: parsed.answers.map((answer) => ({
        questionId: answer.questionId,
        value: answer.value ?? null,
      })),
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });
  });
}
