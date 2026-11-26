import "server-only";

import type { Prisma } from "@/lib/generated/prisma/client";
import type { SurveyStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import {
  toSurveyQuestionView,
  type SurveyQuestionView,
} from "@/services/survey";

/**
 * ============================================================================
 *  ATTENDEE POST-EVENT READ MODEL
 * ============================================================================
 * Batched projection shared by the public event page and `/my-tickets`. It
 * answers three questions without leaking anything to anonymous visitors:
 *
 *   - is the survey open (and what does it ask)?
 *   - has this registration submitted it?
 *   - is a certificate available (and if not, why)?
 *
 * All queries are batched for the whole ticket list; the per-ticket loops only
 * combine in-memory maps.
 */

const SURVEY_STAGES = ["POST_EVENT", "FEEDBACK"] as const;

export type PostEventSurveyState = "OPEN" | "SUBMITTED" | "UNAVAILABLE";

export type PostEventSurveyReason =
  | "NOT_CONFIRMED"
  | "NOT_CHECKED_IN"
  | "EVENT_NOT_STARTED"
  | "SURVEY_NOT_OPEN"
  | "SURVEY_CLOSED"
  | null;

export interface PostEventSurveyView {
  id: string;
  title: string;
  description: string | null;
  status: SurveyStatus;
  state: PostEventSurveyState;
  /** Only filled when `state === "SUBMITTED"`. */
  submittedAt: string | null;
  /** Only filled when `state === "UNAVAILABLE"`. */
  reason: PostEventSurveyReason;
  /** Questions are only sent when the form can actually be rendered. */
  questions: SurveyQuestionView[];
}

export type PostEventCertificateReason =
  | "DISABLED"
  | "NO_TEMPLATE"
  | "NOT_CONFIRMED"
  | "NOT_CHECKED_IN"
  | "SURVEY_REQUIRED"
  | "REVOKED"
  | null;

export interface PostEventCertificateView {
  enabled: boolean;
  eligible: boolean;
  reason: PostEventCertificateReason;
  issuedAt: string | null;
}

export interface PostEventView {
  registrationId: string;
  eventId: string;
  survey: PostEventSurveyView | null;
  certificate: PostEventCertificateView;
}

export interface PostEventRegistrationInput {
  id: string;
  eventId: string;
  status: string;
  checkedInAt: Date | null;
}

const questionSelect = {
  id: true,
  label: true,
  description: true,
  type: true,
  isRequired: true,
  minValue: true,
  maxValue: true,
  minLabel: true,
  maxLabel: true,
  options: true,
  order: true,
  key: true,
} satisfies Prisma.SurveyQuestionSelect;

type QuestionRow = Prisma.SurveyQuestionGetPayload<{
  select: typeof questionSelect;
}>;

interface EventFlags {
  id: string;
  startAt: Date;
  certificateEnabled: boolean;
}

interface SurveyRow {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  status: SurveyStatus;
  opensAt: Date | null;
  closesAt: Date | null;
  isRequiredForCertificate: boolean;
  questions: QuestionRow[];
}

function responseKey(registrationId: string, surveyId: string): string {
  return `${registrationId}:${surveyId}`;
}

function unique<T>(values: Iterable<T>): T[] {
  return [...new Set(values)];
}

export async function loadPostEventViews(
  registrations: readonly PostEventRegistrationInput[],
  now = new Date(),
): Promise<Map<string, PostEventView>> {
  const result = new Map<string, PostEventView>();

  if (registrations.length === 0) return result;

  const registrationIds = unique(registrations.map((row) => row.id));
  const eventIds = unique(registrations.map((row) => row.eventId));

  const [events, surveys, responses, templates, certificates] =
    await Promise.all([
      prisma.event.findMany({
        where: { id: { in: eventIds }, deletedAt: null },
        select: { id: true, startAt: true, certificateEnabled: true },
      }),
      prisma.survey.findMany({
        where: {
          eventId: { in: eventIds },
          stage: { in: [...SURVEY_STAGES] },
          status: { in: ["ACTIVE", "CLOSED"] },
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          eventId: true,
          title: true,
          description: true,
          status: true,
          opensAt: true,
          closesAt: true,
          isRequiredForCertificate: true,
          questions: {
            orderBy: { order: "asc" },
            select: questionSelect,
          },
        },
      }),
      prisma.surveyResponse.findMany({
        where: { registrationId: { in: registrationIds } },
        select: { registrationId: true, surveyId: true, submittedAt: true },
      }),
      prisma.certificateTemplate.findMany({
        where: { eventId: { in: eventIds }, isActive: true },
        select: { eventId: true },
      }),
      prisma.certificate.findMany({
        where: { registrationId: { in: registrationIds } },
        select: {
          registrationId: true,
          status: true,
          issuedAt: true,
          expiresAt: true,
        },
      }),
    ]);

  const eventById = new Map<string, EventFlags>(
    events.map((event) => [event.id, event]),
  );

  const surveyByEvent = new Map<string, SurveyRow>();

  for (const survey of surveys) {
    // The organizer UI manages a single questionnaire per event. If legacy data
    // contains several, the oldest (first created) is the canonical one.
    if (!surveyByEvent.has(survey.eventId)) {
      surveyByEvent.set(survey.eventId, survey);
    }
  }

  const submittedByKey = new Map<string, Date>();

  for (const response of responses) {
    if (response.registrationId) {
      submittedByKey.set(
        responseKey(response.registrationId, response.surveyId),
        response.submittedAt,
      );
    }
  }

  const eventsWithTemplate = new Set(templates.map((template) => template.eventId));

  const requiredSurveyIdsByEvent = new Map<string, string[]>();

  for (const survey of surveys) {
    if (
      survey.isRequiredForCertificate &&
      (survey.status === "ACTIVE" || survey.status === "CLOSED")
    ) {
      const bucket = requiredSurveyIdsByEvent.get(survey.eventId);
      if (bucket) {
        bucket.push(survey.id);
      } else {
        requiredSurveyIdsByEvent.set(survey.eventId, [survey.id]);
      }
    }
  }

  const certificateByRegistration = new Map(
    certificates.map((certificate) => [certificate.registrationId, certificate]),
  );

  for (const registration of registrations) {
    const event = eventById.get(registration.eventId);

    if (!event) continue;

    const survey = surveyByEvent.get(registration.eventId) ?? null;
    const submittedAt = survey
      ? submittedByKey.get(responseKey(registration.id, survey.id)) ?? null
      : null;

    let surveyView: PostEventSurveyView | null = null;

    if (survey) {
      let state: PostEventSurveyState;
      let reason: PostEventSurveyReason = null;

      if (submittedAt) {
        state = "SUBMITTED";
      } else if (registration.status !== "CONFIRMED") {
        state = "UNAVAILABLE";
        reason = "NOT_CONFIRMED";
      } else if (!registration.checkedInAt) {
        state = "UNAVAILABLE";
        reason = "NOT_CHECKED_IN";
      } else if (now < event.startAt) {
        state = "UNAVAILABLE";
        reason = "EVENT_NOT_STARTED";
      } else if (survey.status !== "ACTIVE") {
        state = "UNAVAILABLE";
        reason = "SURVEY_CLOSED";
      } else if (survey.opensAt && now < survey.opensAt) {
        state = "UNAVAILABLE";
        reason = "SURVEY_NOT_OPEN";
      } else if (survey.closesAt && now > survey.closesAt) {
        state = "UNAVAILABLE";
        reason = "SURVEY_CLOSED";
      } else {
        state = "OPEN";
      }

      surveyView = {
        id: survey.id,
        title: survey.title,
        description: survey.description,
        status: survey.status,
        state,
        submittedAt: submittedAt?.toISOString() ?? null,
        reason,
        questions:
          state === "OPEN" ? survey.questions.map(toSurveyQuestionView) : [],
      };
    }

    const certificateRow = certificateByRegistration.get(registration.id) ?? null;
    const requiredSurveyIds = requiredSurveyIdsByEvent.get(registration.eventId) ?? [];
    const missingRequiredSurvey = requiredSurveyIds.some(
      (surveyId) => !submittedByKey.has(responseKey(registration.id, surveyId)),
    );

    let reason: PostEventCertificateReason = null;

    if (certificateRow?.status === "REVOKED") {
      reason = "REVOKED";
    } else if (!event.certificateEnabled) {
      reason = "DISABLED";
    } else if (!eventsWithTemplate.has(registration.eventId)) {
      reason = "NO_TEMPLATE";
    } else if (registration.status !== "CONFIRMED") {
      reason = "NOT_CONFIRMED";
    } else if (!registration.checkedInAt) {
      reason = "NOT_CHECKED_IN";
    } else if (missingRequiredSurvey) {
      reason = "SURVEY_REQUIRED";
    }

    const eligible = reason === null;
    const expired =
      certificateRow?.status === "EXPIRED" &&
      certificateRow.expiresAt !== null &&
      certificateRow.expiresAt.getTime() <= now.getTime();

    result.set(registration.id, {
      registrationId: registration.id,
      eventId: registration.eventId,
      survey: surveyView,
      certificate: {
        enabled: event.certificateEnabled,
        eligible: eligible && !expired,
        reason: expired ? "REVOKED" : reason,
        issuedAt: certificateRow?.issuedAt?.toISOString() ?? null,
      },
    });
  }

  return result;
}

/**
 * Single-event helper for the public landing page. Returns `null` for
 * anonymous visitors or when the signed-in account has no registration.
 */
export async function getAttendeePostEventView(
  eventId: string,
  user: { id: string; email: string } | null,
): Promise<PostEventView | null> {
  if (!user) return null;

  const email = user.email.trim().toLowerCase();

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
    select: { id: true, eventId: true, status: true, checkedInAt: true },
  });

  if (!registration) return null;

  const views = await loadPostEventViews([registration]);

  return views.get(registration.id) ?? null;
}
