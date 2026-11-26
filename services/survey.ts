import "server-only";

import {
  EVENT_MANAGER_ROLES,
  assertTenantRole,
} from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import { Prisma as PrismaNamespace } from "@/lib/generated/prisma/client";
import type { Prisma } from "@/lib/generated/prisma/client";
import type {
  QuestionType,
  SurveyStatus,
} from "@/lib/generated/prisma/enums";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";

/**
 * ============================================================================
 *  POST-EVENT SURVEY
 * ============================================================================
 * Organizers manage one questionnaire per event (POST_EVENT stage). Attendees
 * may submit it exactly once per registration; the unique `(surveyId,
 * registrationId)` index plus a pre-check inside the transaction enforce that
 * even under concurrent double-clicks.
 *
 * Survey completion is one of the certificate gates (see
 * `services/certificate.ts` and `services/post-event.ts`).
 */

// ============================================================================
//  TYPES
// ============================================================================

export type SurveyQuestionKind = "TEXT" | "RATING" | "CHOICE";

export interface SurveyOptionView {
  value: string;
  label: string;
}

export interface SurveyQuestionView {
  id: string;
  label: string;
  description: string | null;
  type: SurveyQuestionKind;
  isRequired: boolean;
  minValue: number | null;
  maxValue: number | null;
  minLabel: string | null;
  maxLabel: string | null;
  options: SurveyOptionView[];
}

export interface SurveyQuestionInput {
  type: SurveyQuestionKind;
  label: string;
  description?: string | null;
  isRequired: boolean;
  minValue?: number | null;
  maxValue?: number | null;
  minLabel?: string | null;
  maxLabel?: string | null;
  options?: Array<{ label: string }>;
}

export interface SurveyManagerData {
  event: {
    id: string;
    tenantId: string;
    tenantSlug: string;
    title: string;
    slug: string;
    timezone: string;
    startAt: string;
    endAt: string;
    certificateEnabled: boolean;
  };
  survey: {
    id: string;
    title: string;
    description: string | null;
    status: SurveyStatus;
    isRequiredForCertificate: boolean;
    opensAt: string | null;
    closesAt: string | null;
  } | null;
  questions: SurveyQuestionView[];
  responseCount: number;
  checkedInCount: number;
  /** Questions are immutable once a response exists (keeps recap consistent). */
  questionsLocked: boolean;
}

export interface SurveyRecapRating {
  average: number;
  min: number;
  max: number;
  distribution: Array<{ value: number; count: number }>;
}

export interface SurveyRecapChoice {
  value: string;
  label: string;
  count: number;
}

export interface SurveyRecapText {
  value: string;
  submittedAt: string;
}

export interface SurveyRecapQuestion {
  id: string;
  label: string;
  type: SurveyQuestionKind;
  answered: number;
  rating: SurveyRecapRating | null;
  choices: SurveyRecapChoice[] | null;
  textAnswers: SurveyRecapText[] | null;
}

export interface SurveyRecap {
  surveyId: string;
  title: string;
  status: SurveyStatus;
  totalResponses: number;
  checkedInCount: number;
  lastSubmittedAt: string | null;
  questions: SurveyRecapQuestion[];
}

export interface SaveSurveyInput {
  eventId: string;
  userId: string;
  title: string;
  description?: string | null;
  status: "DRAFT" | "ACTIVE" | "CLOSED";
  isRequiredForCertificate: boolean;
  opensAt?: Date | null;
  closesAt?: Date | null;
  /**
   * Omit when the survey already has responses. Sending questions for a survey
   * with answers is rejected with CONFLICT.
   */
  questions?: SurveyQuestionInput[];
}

export interface SubmitSurveyInput {
  surveyId: string;
  registrationId: string;
  user: { id: string; email: string };
  answers: Array<{ questionId: string; value: string | number | null }>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface SubmitSurveyResult {
  submittedAt: string;
}

// ============================================================================
//  SELECTS / HELPERS
// ============================================================================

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

const managerEventSelect = {
  id: true,
  tenantId: true,
  title: true,
  slug: true,
  timezone: true,
  startAt: true,
  endAt: true,
  deletedAt: true,
  certificateEnabled: true,
  tenant: { select: { slug: true } },
} satisfies Prisma.EventSelect;

type ManagerEventRow = Prisma.EventGetPayload<{
  select: typeof managerEventSelect;
}>;

const SURVEY_STAGES = ["POST_EVENT", "FEEDBACK"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseSurveyOptions(value: unknown): SurveyOptionView[] {
  if (!Array.isArray(value)) return [];

  const options: SurveyOptionView[] = [];

  for (const [index, item] of value.entries()) {
    if (typeof item === "string") {
      options.push({ value: item, label: item });
      continue;
    }

    if (!isRecord(item)) continue;

    const rawValue =
      typeof item.value === "string" && item.value.trim().length > 0
        ? item.value.trim()
        : `opt${index + 1}`;
    const label =
      typeof item.label === "string" && item.label.trim().length > 0
        ? item.label.trim()
        : rawValue;

    options.push({ value: rawValue, label });
  }

  return options;
}

export function toSurveyQuestionKind(type: QuestionType): SurveyQuestionKind {
  switch (type) {
    case "RATING":
    case "SCALE":
    case "NUMBER":
      return "RATING";
    case "SINGLE_CHOICE":
    case "MULTI_CHOICE":
    case "YES_NO":
      return "CHOICE";
    default:
      return "TEXT";
  }
}

export function toSurveyQuestionView(row: QuestionRow): SurveyQuestionView {
  return {
    id: row.id,
    label: row.label,
    description: row.description,
    type: toSurveyQuestionKind(row.type),
    isRequired: row.isRequired,
    minValue: row.minValue,
    maxValue: row.maxValue,
    minLabel: row.minLabel,
    maxLabel: row.maxLabel,
    options: parseSurveyOptions(row.options),
  };
}

async function getEventForManager(
  eventId: string,
  userId: string,
): Promise<ManagerEventRow> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: managerEventSelect,
  });

  if (!event) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  await assertTenantRole(prisma, {
    tenantId: event.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  return event;
}

interface NormalizedQuestion {
  type: SurveyQuestionKind;
  label: string;
  description: string | null;
  isRequired: boolean;
  minValue: number | null;
  maxValue: number | null;
  minLabel: string | null;
  maxLabel: string | null;
  options: Array<{ value: string; label: string }> | null;
}

function normalizeInteger(
  value: number | null | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Math.trunc(value ?? fallback);
  return Math.min(max, Math.max(min, parsed));
}

function normalizeQuestions(input: SurveyQuestionInput[]): NormalizedQuestion[] {
  if (input.length < 1) {
    throw new AppError(
      "VALIDATION",
      "Tambahkan minimal satu pertanyaan survei.",
    );
  }

  if (input.length > 20) {
    throw new AppError(
      "VALIDATION",
      "Jumlah pertanyaan survei maksimal 20.",
    );
  }

  return input.map((question, index) => {
    const label = question.label.trim();

    if (label.length < 3) {
      throw new AppError(
        "VALIDATION",
        `Pertanyaan ke-${index + 1} minimal 3 karakter.`,
      );
    }

    if (label.length > 300) {
      throw new AppError(
        "VALIDATION",
        `Pertanyaan ke-${index + 1} maksimal 300 karakter.`,
      );
    }

    const description = question.description?.trim() || null;

    if (description && description.length > 1000) {
      throw new AppError(
        "VALIDATION",
        `Deskripsi pertanyaan ke-${index + 1} terlalu panjang.`,
      );
    }

    if (question.type === "RATING") {
      const minValue = normalizeInteger(question.minValue, 1, 1, 9);
      const maxValue = normalizeInteger(question.maxValue, 5, minValue + 1, 10);

      return {
        type: "RATING",
        label,
        description,
        isRequired: question.isRequired,
        minValue,
        maxValue,
        minLabel: question.minLabel?.trim().slice(0, 80) || null,
        maxLabel: question.maxLabel?.trim().slice(0, 80) || null,
        options: null,
      };
    }

    if (question.type === "CHOICE") {
      const labels = (question.options ?? [])
        .map((option) => option.label.trim())
        .filter((option) => option.length > 0);

      if (labels.length < 2 || labels.length > 10) {
        throw new AppError(
          "VALIDATION",
          `Pertanyaan pilihan ke-${index + 1} harus memiliki 2–10 opsi.`,
        );
      }

      const uniqueLabels = new Set(labels.map((option) => option.toLowerCase()));

      if (uniqueLabels.size !== labels.length) {
        throw new AppError(
          "VALIDATION",
          `Opsi pertanyaan ke-${index + 1} tidak boleh duplikat.`,
        );
      }

      return {
        type: "CHOICE",
        label,
        description,
        isRequired: question.isRequired,
        minValue: null,
        maxValue: null,
        minLabel: null,
        maxLabel: null,
        options: labels.map((optionLabel, optionIndex) => ({
          value: `opt${optionIndex + 1}`,
          label: optionLabel.slice(0, 120),
        })),
      };
    }

    return {
      type: "TEXT",
      label,
      description,
      isRequired: question.isRequired,
      minValue: null,
      maxValue: null,
      minLabel: null,
      maxLabel: null,
      options: null,
    };
  });
}

function toQuestionCreateData(
  question: NormalizedQuestion,
  tenantId: string,
  surveyId: string,
  index: number,
): Prisma.SurveyQuestionCreateManyInput {
  return {
    tenantId,
    surveyId,
    key: `q${index + 1}`,
    order: index + 1,
    type:
      question.type === "TEXT"
        ? "LONG_TEXT"
        : question.type === "RATING"
          ? "RATING"
          : "SINGLE_CHOICE",
    label: question.label,
    description: question.description,
    isRequired: question.isRequired,
    minValue: question.minValue,
    maxValue: question.maxValue,
    minLabel: question.minLabel,
    maxLabel: question.maxLabel,
    options: question.options
      ? (question.options as unknown as Prisma.InputJsonValue)
      : PrismaNamespace.DbNull,
  };
}

// ============================================================================
//  ORGANIZER: MANAGE SURVEY
// ============================================================================

export async function getSurveyManager(
  eventId: string,
  userId: string,
): Promise<SurveyManagerData> {
  const event = await getEventForManager(eventId, userId);

  const [survey, checkedInCount] = await Promise.all([
    prisma.survey.findFirst({
      where: { eventId: event.id, stage: { in: [...SURVEY_STAGES] } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        isRequiredForCertificate: true,
        opensAt: true,
        closesAt: true,
        questions: {
          orderBy: { order: "asc" },
          select: questionSelect,
        },
      },
    }),
    prisma.registration.count({
      where: {
        eventId: event.id,
        status: "CONFIRMED",
        checkedInAt: { not: null },
        event: { deletedAt: null },
      },
    }),
  ]);

  const responseCount = survey
    ? await prisma.surveyResponse.count({ where: { surveyId: survey.id } })
    : 0;

  return {
    event: {
      id: event.id,
      tenantId: event.tenantId,
      tenantSlug: event.tenant.slug,
      title: event.title,
      slug: event.slug,
      timezone: event.timezone,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      certificateEnabled: event.certificateEnabled,
    },
    survey: survey
      ? {
          id: survey.id,
          title: survey.title,
          description: survey.description,
          status: survey.status,
          isRequiredForCertificate: survey.isRequiredForCertificate,
          opensAt: survey.opensAt?.toISOString() ?? null,
          closesAt: survey.closesAt?.toISOString() ?? null,
        }
      : null,
    questions: survey?.questions.map(toSurveyQuestionView) ?? [],
    responseCount,
    checkedInCount,
    questionsLocked: responseCount > 0,
  };
}

export async function saveSurvey(input: SaveSurveyInput): Promise<SurveyManagerData> {
  const event = await getEventForManager(input.eventId, input.userId);
  const normalizedQuestions = input.questions
    ? normalizeQuestions(input.questions)
    : null;

  const existing = await prisma.survey.findFirst({
    where: { eventId: event.id, stage: { in: [...SURVEY_STAGES] } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      _count: { select: { responses: true } },
    },
  });

  const title = input.title.trim();

  if (title.length < 3 || title.length > 200) {
    throw new AppError(
      "VALIDATION",
      "Judul survei harus 3–200 karakter.",
    );
  }

  const description = input.description?.trim() || null;

  if (description && description.length > 2000) {
    throw new AppError("VALIDATION", "Deskripsi survei terlalu panjang.");
  }

  if (
    input.opensAt &&
    input.closesAt &&
    input.closesAt.getTime() <= input.opensAt.getTime()
  ) {
    throw new AppError(
      "VALIDATION",
      "Waktu penutupan survei harus setelah waktu pembukaan.",
    );
  }

  if (existing) {
    const responseCount = existing._count.responses;

    if (responseCount > 0 && normalizedQuestions) {
      throw new AppError(
        "CONFLICT",
        "Pertanyaan survei tidak dapat diubah setelah ada jawaban masuk. Anda masih dapat mengubah judul, deskripsi, dan status.",
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.survey.update({
        where: { id: existing.id },
        data: {
          title,
          description,
          status: input.status,
          isRequiredForCertificate: input.isRequiredForCertificate,
          ...(input.opensAt !== undefined ? { opensAt: input.opensAt } : {}),
          ...(input.closesAt !== undefined ? { closesAt: input.closesAt } : {}),
        },
      });

      if (normalizedQuestions) {
        // Safe: no responses exist, so deleting questions cannot orphan answers.
        await tx.surveyQuestion.deleteMany({ where: { surveyId: existing.id } });
        await tx.surveyQuestion.createMany({
          data: normalizedQuestions.map((question, index) =>
            toQuestionCreateData(question, event.tenantId, existing.id, index),
          ),
        });
      }
    });
  } else {
    if (!normalizedQuestions) {
      throw new AppError(
        "VALIDATION",
        "Tambahkan minimal satu pertanyaan survei.",
      );
    }

    await prisma.$transaction(async (tx) => {
      const survey = await tx.survey.create({
        data: {
          tenantId: event.tenantId,
          eventId: event.id,
          title,
          description,
          stage: "POST_EVENT",
          status: input.status,
          isRequiredForCertificate: input.isRequiredForCertificate,
          isAnonymous: false,
          allowMultipleSubmissions: false,
          opensAt: input.opensAt ?? null,
          closesAt: input.closesAt ?? null,
          createdById: input.userId,
        },
        select: { id: true },
      });

      await tx.surveyQuestion.createMany({
        data: normalizedQuestions.map((question, index) =>
          toQuestionCreateData(question, event.tenantId, survey.id, index),
        ),
      });
    });
  }

  return getSurveyManager(event.id, input.userId);
}

// ============================================================================
//  ATTENDEE: SUBMIT ONCE
// ============================================================================

function isEmptyAnswer(value: string | number | null | undefined): boolean {
  return value === null || value === undefined || String(value).trim() === "";
}

interface AnswerRow {
  questionId: string;
  valueText: string | null;
  valueNumber: number | null;
  valueBoolean: boolean | null;
  selectedValues: string[];
}

function toAnswerRows(
  questions: QuestionRow[],
  answers: SubmitSurveyInput["answers"],
): AnswerRow[] {
  const byQuestion = new Map<string, string | number | null>();

  for (const answer of answers) {
    if (byQuestion.has(answer.questionId)) {
      throw new AppError(
        "VALIDATION",
        "Terdapat jawaban ganda untuk pertanyaan yang sama.",
      );
    }

    byQuestion.set(answer.questionId, answer.value);
  }

  const knownIds = new Set(questions.map((question) => question.id));

  for (const questionId of byQuestion.keys()) {
    if (!knownIds.has(questionId)) {
      throw new AppError("VALIDATION", "Pertanyaan survei tidak dikenal.");
    }
  }

  const rows: AnswerRow[] = [];

  for (const question of questions) {
    const value = byQuestion.get(question.id);

    if (isEmptyAnswer(value)) {
      if (question.isRequired) {
        throw new AppError(
          "VALIDATION",
          `Jawaban "${question.label}" wajib diisi.`,
        );
      }

      continue;
    }

    const kind = toSurveyQuestionKind(question.type);

    if (kind === "RATING") {
      const numeric = Number(value);

      if (!Number.isFinite(numeric)) {
        throw new AppError(
          "VALIDATION",
          `Nilai untuk "${question.label}" tidak valid.`,
        );
      }

      const min = question.minValue ?? 1;
      const max = question.maxValue ?? 5;

      if (numeric < min || numeric > max) {
        throw new AppError(
          "VALIDATION",
          `Nilai "${question.label}" harus antara ${min} dan ${max}.`,
        );
      }

      rows.push({
        questionId: question.id,
        valueText: null,
        valueNumber: numeric,
        valueBoolean: null,
        selectedValues: [],
      });
      continue;
    }

    if (kind === "CHOICE") {
      const selected = String(value);
      const options = parseSurveyOptions(question.options);

      if (options.length > 0 && !options.some((option) => option.value === selected)) {
        throw new AppError(
          "VALIDATION",
          `Pilihan untuk "${question.label}" tidak valid.`,
        );
      }

      if (selected.length > 120) {
        throw new AppError(
          "VALIDATION",
          `Pilihan untuk "${question.label}" terlalu panjang.`,
        );
      }

      rows.push({
        questionId: question.id,
        valueText: selected,
        valueNumber: null,
        valueBoolean: null,
        selectedValues: [selected],
      });
      continue;
    }

    const text = String(value).trim();

    if (text.length > 2000) {
      throw new AppError(
        "VALIDATION",
        `Jawaban "${question.label}" maksimal 2.000 karakter.`,
      );
    }

    rows.push({
      questionId: question.id,
      valueText: text,
      valueNumber: null,
      valueBoolean: null,
      selectedValues: [],
    });
  }

  return rows;
}

export async function submitSurvey(
  input: SubmitSurveyInput,
): Promise<SubmitSurveyResult> {
  const survey = await prisma.survey.findFirst({
    where: { id: input.surveyId, tenant: { deletedAt: null } },
    select: {
      id: true,
      tenantId: true,
      eventId: true,
      status: true,
      opensAt: true,
      closesAt: true,
      event: {
        select: {
          id: true,
          status: true,
          startAt: true,
          endAt: true,
          deletedAt: true,
        },
      },
      questions: {
        orderBy: { order: "asc" },
        select: questionSelect,
      },
    },
  });

  if (!survey || survey.event.deletedAt) {
    throw new AppError("SURVEY_NOT_FOUND", "Survei tidak ditemukan.");
  }

  if (survey.status !== "ACTIVE") {
    throw new AppError(
      "SURVEY_CLOSED",
      "Survei ini belum dibuka atau sudah ditutup oleh panitia.",
    );
  }

  const now = new Date();

  if (survey.opensAt && now < survey.opensAt) {
    throw new AppError(
      "SURVEY_NOT_OPEN",
      "Survei belum dibuka. Silakan coba lagi nanti.",
    );
  }

  if (survey.closesAt && now > survey.closesAt) {
    throw new AppError("SURVEY_CLOSED", "Batas waktu pengisian survei sudah lewat.");
  }

  if (
    ["DRAFT", "CANCELLED", "ARCHIVED"].includes(survey.event.status) ||
    now < survey.event.startAt
  ) {
    throw new AppError(
      "SURVEY_NOT_OPEN",
      "Survei dibuka setelah acara dimulai.",
    );
  }

  const email = input.user.email.trim().toLowerCase();

  const registration = await prisma.registration.findFirst({
    where: {
      id: input.registrationId,
      eventId: survey.eventId,
      OR: [
        { userId: input.user.id },
        ...(email.length > 0 ? [{ attendeeEmail: email }] : []),
      ],
    },
    select: {
      id: true,
      status: true,
      checkedInAt: true,
    },
  });

  if (!registration) {
    throw new AppError(
      "SURVEY_NOT_ELIGIBLE",
      "Pendaftaran Anda untuk event ini tidak ditemukan.",
    );
  }

  if (registration.status !== "CONFIRMED") {
    throw new AppError(
      "SURVEY_NOT_ELIGIBLE",
      "Survei hanya dapat diisi oleh peserta dengan pendaftaran terkonfirmasi.",
    );
  }

  if (!registration.checkedInAt) {
    throw new AppError(
      "SURVEY_NOT_ELIGIBLE",
      "Survei tersedia setelah kehadiran Anda tercatat (check-in).",
    );
  }

  const existing = await prisma.surveyResponse.findUnique({
    where: {
      surveyId_registrationId: {
        surveyId: survey.id,
        registrationId: registration.id,
      },
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      "SURVEY_ALREADY_SUBMITTED",
      "Anda sudah mengirim survei untuk event ini.",
    );
  }

  const rows = toAnswerRows(survey.questions, input.answers);

  try {
    const response = await prisma.$transaction(async (tx) => {
      // Re-check inside the transaction to close the double-submit race.
      const duplicate = await tx.surveyResponse.findUnique({
        where: {
          surveyId_registrationId: {
            surveyId: survey.id,
            registrationId: registration.id,
          },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new AppError(
          "SURVEY_ALREADY_SUBMITTED",
          "Anda sudah mengirim survei untuk event ini.",
        );
      }

      const created = await tx.surveyResponse.create({
        data: {
          tenantId: survey.tenantId,
          surveyId: survey.id,
          registrationId: registration.id,
          userId: input.user.id,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          answers: {
            create: rows.map((row) => ({
              tenantId: survey.tenantId,
              questionId: row.questionId,
              valueText: row.valueText,
              valueNumber:
                row.valueNumber === null
                  ? null
                  : new PrismaNamespace.Decimal(row.valueNumber),
              valueBoolean: row.valueBoolean,
              selectedValues: row.selectedValues,
            })),
          },
        },
        select: { submittedAt: true },
      });

      await tx.registration.update({
        where: { id: registration.id },
        data: {
          // `certificateEligibleAt` is stamped when a certificate is actually
          // issued; survey completion alone does not make someone eligible
          // (template/feature flags still gate the download).
          surveyCompletedAt: now,
        },
      });

      return created;
    });

    return { submittedAt: response.submittedAt.toISOString() };
  } catch (error) {
    if (error instanceof AppError) throw error;

    if (isUniqueViolation(error)) {
      throw new AppError(
        "SURVEY_ALREADY_SUBMITTED",
        "Anda sudah mengirim survei untuk event ini.",
      );
    }

    throw error;
  }
}

// ============================================================================
//  ORGANIZER: RECAP
// ============================================================================

export async function getSurveyRecap(
  eventId: string,
  userId: string,
): Promise<SurveyRecap | null> {
  const event = await getEventForManager(eventId, userId);

  const survey = await prisma.survey.findFirst({
    where: { eventId: event.id, stage: { in: [...SURVEY_STAGES] } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
      status: true,
      questions: {
        orderBy: { order: "asc" },
        select: questionSelect,
      },
      responses: {
        select: { id: true, submittedAt: true },
        orderBy: { submittedAt: "desc" },
      },
    },
  });

  if (!survey) return null;

  const [answers, checkedInCount] = await Promise.all([
    prisma.surveyAnswer.findMany({
      where: { response: { surveyId: survey.id } },
      select: {
        questionId: true,
        valueText: true,
        valueNumber: true,
        selectedValues: true,
        response: { select: { submittedAt: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.registration.count({
      where: {
        eventId: event.id,
        status: "CONFIRMED",
        checkedInAt: { not: null },
        event: { deletedAt: null },
      },
    }),
  ]);

  const answersByQuestion = new Map<string, typeof answers>();

  for (const answer of answers) {
    const bucket = answersByQuestion.get(answer.questionId);

    if (bucket) {
      bucket.push(answer);
    } else {
      answersByQuestion.set(answer.questionId, [answer]);
    }
  }

  const questions = survey.questions.map<SurveyRecapQuestion>((question) => {
    const questionAnswers = answersByQuestion.get(question.id) ?? [];
    const kind = toSurveyQuestionKind(question.type);

    if (kind === "RATING") {
      const min = question.minValue ?? 1;
      const max = question.maxValue ?? 5;
      const values = questionAnswers
        .map((answer) => (answer.valueNumber ? answer.valueNumber.toNumber() : null))
        .filter((value): value is number => value !== null);
      const distribution: Array<{ value: number; count: number }> = [];

      for (let value = min; value <= max; value += 1) {
        distribution.push({
          value,
          count: values.filter((candidate) => candidate === value).length,
        });
      }

      return {
        id: question.id,
        label: question.label,
        type: kind,
        answered: values.length,
        rating:
          values.length > 0
            ? {
                average:
                  Math.round(
                    (values.reduce((total, value) => total + value, 0) /
                      values.length) *
                      10,
                  ) / 10,
                min,
                max,
                distribution,
              }
            : null,
        choices: null,
        textAnswers: null,
      };
    }

    if (kind === "CHOICE") {
      const options = parseSurveyOptions(question.options);
      const choices = options.map((option) => ({
        value: option.value,
        label: option.label,
        count: questionAnswers.filter((answer) => {
          const selected =
            answer.selectedValues.length > 0
              ? answer.selectedValues
              : answer.valueText
                ? [answer.valueText]
                : [];
          return selected.includes(option.value);
        }).length,
      }));

      return {
        id: question.id,
        label: question.label,
        type: kind,
        answered: questionAnswers.length,
        rating: null,
        choices,
        textAnswers: null,
      };
    }

    return {
      id: question.id,
      label: question.label,
      type: kind,
      answered: questionAnswers.length,
      rating: null,
      choices: null,
      textAnswers: questionAnswers
        .filter(
          (answer): answer is typeof answer & { valueText: string } =>
            typeof answer.valueText === "string" &&
            answer.valueText.trim().length > 0,
        )
        .slice(0, 5)
        .map((answer) => ({
          value: answer.valueText,
          submittedAt: answer.response.submittedAt.toISOString(),
        })),
    };
  });

  return {
    surveyId: survey.id,
    title: survey.title,
    status: survey.status,
    totalResponses: survey.responses.length,
    checkedInCount,
    lastSubmittedAt: survey.responses[0]?.submittedAt.toISOString() ?? null,
    questions,
  };
}
