import "server-only";

import { randomBytes } from "node:crypto";

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import {
  EVENT_MANAGER_ROLES,
  assertTenantRole,
} from "@/lib/auth/authorize";
import {
  CERTIFICATE_FIELD_KEYS,
  hexToRgb01,
  parseCertificateFields,
  type CertificateFieldKey,
  type CertificateFieldsConfig,
} from "@/lib/certificate";
import { EVENT_ASSET_BUCKET } from "@/lib/event-assets";
import { AppError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { CertificateOrientation } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * ============================================================================
 *  GATED CERTIFICATE GENERATION
 * ============================================================================
 * A certificate can only be generated when:
 *   1. the registration is CONFIRMED,
 *   2. the attendee has checked in,
 *   3. every certificate-required survey has been submitted,
 *   4. the organizer has enabled certificates and uploaded a template.
 *
 * The PDF is rendered in memory with `pdf-lib` and streamed back as base64 to
 * the Server Action. Nothing is persisted in Storage; the `certificates` row
 * records issuance, verification code and the last download.
 */

const SURVEY_STAGES = ["POST_EVENT", "FEEDBACK"] as const;
const MAX_BACKGROUND_BYTES = 8 * 1024 * 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];

// ============================================================================
//  TYPES
// ============================================================================

export interface CertificateSetupData {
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
  template: {
    id: string;
    name: string;
    backgroundUrl: string;
    backgroundWidth: number;
    backgroundHeight: number;
    orientation: CertificateOrientation;
    fields: CertificateFieldsConfig;
    updatedAt: string;
  } | null;
  stats: {
    confirmed: number;
    checkedIn: number;
    issued: number;
  };
}

export interface SaveCertificateTemplateInput {
  eventId: string;
  userId: string;
  name?: string | null;
  backgroundUrl: string;
  backgroundWidth: number;
  backgroundHeight: number;
  orientation?: CertificateOrientation;
  /** Raw JSON from the editor; normalised before it is stored. */
  fields: unknown;
  enabled: boolean;
}

export interface GenerateCertificateInput {
  registrationId: string;
  user: { id: string; email: string };
}

export interface GeneratedCertificate {
  base64: string;
  fileName: string;
  certificateNumber: string;
}

// ============================================================================
//  SELECTS / HELPERS
// ============================================================================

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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function clampDimension(value: number): number {
  const parsed = Number.isFinite(value) ? Math.round(value) : 0;
  return Math.min(12_000, Math.max(200, parsed));
}

/**
 * Only assets from the platform's public `event-assets` bucket are fetched by
 * the PDF generator. This prevents the stored URL from turning into an SSRF
 * primitive if an organizer ever manages to write an arbitrary URL.
 */
export function isCertificateBackgroundUrl(value: string): boolean {
  const rawBase = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!rawBase) return false;

  try {
    const url = new URL(value);
    const base = new URL(rawBase);

    return (
      url.origin === base.origin &&
      url.pathname.startsWith(
        `/storage/v1/object/public/${EVENT_ASSET_BUCKET}/`,
      )
    );
  } catch {
    return false;
  }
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

function sniffImageType(bytes: Uint8Array): "png" | "jpeg" | null {
  const startsWith = (signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);

  if (startsWith(PNG_SIGNATURE)) return "png";
  if (startsWith(JPEG_SIGNATURE)) return "jpeg";

  return null;
}

// ============================================================================
//  ORGANIZER: TEMPLATE SETUP
// ============================================================================

export async function getCertificateSetup(
  eventId: string,
  userId: string,
): Promise<CertificateSetupData> {
  const event = await getEventForManager(eventId, userId);

  const [template, confirmed, checkedIn, issued] = await Promise.all([
    prisma.certificateTemplate.findFirst({
      where: { eventId: event.id, isActive: true },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        backgroundUrl: true,
        backgroundWidth: true,
        backgroundHeight: true,
        orientation: true,
        fields: true,
        updatedAt: true,
      },
    }),
    prisma.registration.count({
      where: {
        eventId: event.id,
        status: "CONFIRMED",
        event: { deletedAt: null },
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
    prisma.certificate.count({
      where: { eventId: event.id, status: "ISSUED" },
    }),
  ]);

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
    template: template
      ? {
          id: template.id,
          name: template.name,
          backgroundUrl: template.backgroundUrl,
          backgroundWidth: template.backgroundWidth,
          backgroundHeight: template.backgroundHeight,
          orientation: template.orientation,
          fields: parseCertificateFields(
            template.fields,
            template.backgroundWidth,
            template.backgroundHeight,
          ),
          updatedAt: template.updatedAt.toISOString(),
        }
      : null,
    stats: { confirmed, checkedIn, issued },
  };
}

export async function saveCertificateTemplate(
  input: SaveCertificateTemplateInput,
): Promise<CertificateSetupData> {
  const event = await getEventForManager(input.eventId, input.userId);
  const backgroundUrl = input.backgroundUrl.trim();

  if (!isCertificateBackgroundUrl(backgroundUrl)) {
    throw new AppError(
      "VALIDATION",
      "Latar sertifikat harus diunggah melalui unggahan gambar event.",
    );
  }

  const width = clampDimension(input.backgroundWidth);
  const height = clampDimension(input.backgroundHeight);
  const fields = parseCertificateFields(input.fields, width, height);
  fields.canvas = { width, height };

  const orientation: CertificateOrientation =
    input.orientation ?? (width >= height ? "LANDSCAPE" : "PORTRAIT");
  const name = (input.name?.trim() || `Sertifikat ${event.title}`).slice(0, 120);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.certificateTemplate.findFirst({
      where: { eventId: event.id, isActive: true },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });

    let templateId: string;

    if (existing) {
      const updated = await tx.certificateTemplate.update({
        where: { id: existing.id },
        data: {
          name,
          backgroundUrl,
          backgroundWidth: width,
          backgroundHeight: height,
          orientation,
          fields: fields as unknown as Prisma.InputJsonValue,
          isActive: true,
          version: { increment: 1 },
        },
        select: { id: true },
      });

      templateId = updated.id;
    } else {
      const created = await tx.certificateTemplate.create({
        data: {
          tenantId: event.tenantId,
          eventId: event.id,
          name,
          backgroundUrl,
          backgroundWidth: width,
          backgroundHeight: height,
          orientation,
          fields: fields as unknown as Prisma.InputJsonValue,
          isActive: true,
        },
        select: { id: true },
      });

      templateId = created.id;
    }

    await tx.certificateTemplate.updateMany({
      where: {
        eventId: event.id,
        isActive: true,
        id: { not: templateId },
      },
      data: { isActive: false },
    });

    await tx.event.update({
      where: { id: event.id },
      data: { certificateEnabled: input.enabled },
    });
  });

  return getCertificateSetup(event.id, input.userId);
}

// ============================================================================
//  ELIGIBILITY
// ============================================================================

async function getRequiredSurveyIds(eventId: string): Promise<string[]> {
  const surveys = await prisma.survey.findMany({
    where: {
      eventId,
      stage: { in: [...SURVEY_STAGES] },
      status: { in: ["ACTIVE", "CLOSED"] },
      isRequiredForCertificate: true,
    },
    select: { id: true },
  });

  return surveys.map((survey) => survey.id);
}

async function hasCompletedRequiredSurveys(
  registrationId: string,
  requiredSurveyIds: readonly string[],
): Promise<boolean> {
  if (requiredSurveyIds.length === 0) return true;

  const submitted = await prisma.surveyResponse.count({
    where: {
      registrationId,
      surveyId: { in: [...requiredSurveyIds] },
    },
  });

  return submitted >= requiredSurveyIds.length;
}

/**
 * Strict attendee-side gate required by the sprint:
 * CONFIRMED + checked in + all certificate-required surveys submitted.
 *
 * Organizer settings (certificate enabled / template present) are intentionally
 * checked by the download action and the UI, not here.
 */
export async function checkCertificateEligibility(
  registrationId: string,
): Promise<boolean> {
  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: {
      id: true,
      eventId: true,
      status: true,
      checkedInAt: true,
      event: { select: { deletedAt: true } },
    },
  });

  if (
    !registration ||
    registration.event.deletedAt ||
    registration.status !== "CONFIRMED" ||
    !registration.checkedInAt
  ) {
    return false;
  }

  const requiredSurveyIds = await getRequiredSurveyIds(registration.eventId);

  return hasCompletedRequiredSurveys(registrationId, requiredSurveyIds);
}

// ============================================================================
//  PDF GENERATION
// ============================================================================

function sanitizePdfText(value: string): string {
  const cleaned = value
    // Standard PDF fonts use WinAnsi; drop characters they cannot encode.
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned.length > 0 ? cleaned : "-";
}

function createCertificateNumber(
  registrationCode: string,
  issuedAt: Date,
): string {
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `CERT-${issuedAt.getUTCFullYear()}-${registrationCode}-${suffix}`.slice(
    0,
    60,
  );
}

function createVerificationCode(): string {
  return randomBytes(8).toString("hex");
}

function safeFileName(value: string): string {
  return value
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "peserta";
}

interface DrawableText {
  text: string;
  font: PDFFont;
}

function drawField(
  page: PDFPage,
  field: CertificateFieldsConfig["fields"][CertificateFieldKey],
  drawable: DrawableText,
): void {
  const color = hexToRgb01(field.color) ?? { r: 0.07, g: 0.09, b: 0.15 };
  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();

  let size = field.fontSize;
  let textWidth = drawable.font.widthOfTextAtSize(drawable.text, size);

  if (field.maxWidth > 0 && textWidth > field.maxWidth) {
    size = Math.max(6, (field.maxWidth / textWidth) * size);
    textWidth = drawable.font.widthOfTextAtSize(drawable.text, size);
  }

  let x = field.x;

  if (field.align === "center") {
    x -= textWidth / 2;
  } else if (field.align === "right") {
    x -= textWidth;
  }

  x = Math.min(Math.max(0, x), Math.max(0, pageWidth - textWidth));
  const y = Math.min(
    Math.max(0, pageHeight - field.y),
    Math.max(0, pageHeight - size),
  );

  page.drawText(drawable.text, {
    x,
    y,
    size,
    font: drawable.font,
    color: rgb(color.r, color.g, color.b),
  });
}

async function loadBackgroundBytes(url: string): Promise<Uint8Array> {
  if (!isCertificateBackgroundUrl(url)) {
    throw new AppError(
      "CERTIFICATE_TEMPLATE_MISSING",
      "Latar sertifikat tidak valid. Unggah ulang gambar latar oleh panitia.",
    );
  }

  let response: Response;

  try {
    response = await fetch(url, { cache: "no-store" });
  } catch (error) {
    console.error("[certificate] Background fetch failed:", error);
    throw new AppError(
      "CERTIFICATE_TEMPLATE_MISSING",
      "Gambar latar sertifikat tidak dapat diambil. Hubungi panitia.",
    );
  }

  if (!response.ok) {
    throw new AppError(
      "CERTIFICATE_TEMPLATE_MISSING",
      "Gambar latar sertifikat tidak dapat diambil. Hubungi panitia.",
    );
  }

  const bytes = new Uint8Array(await response.arrayBuffer());

  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BACKGROUND_BYTES) {
    throw new AppError(
      "CERTIFICATE_TEMPLATE_MISSING",
      "Ukuran gambar latar sertifikat tidak didukung.",
    );
  }

  return bytes;
}

export async function generateCertificatePdf(
  input: GenerateCertificateInput,
): Promise<GeneratedCertificate> {
  const registration = await prisma.registration.findUnique({
    where: { id: input.registrationId },
    select: {
      id: true,
      tenantId: true,
      eventId: true,
      userId: true,
      attendeeName: true,
      attendeeEmail: true,
      registrationCode: true,
      status: true,
      checkedInAt: true,
      certificateEligibleAt: true,
      certificateIssuedAt: true,
      event: {
        select: {
          id: true,
          title: true,
          slug: true,
          timezone: true,
          certificateEnabled: true,
          deletedAt: true,
          tenant: { select: { name: true, slug: true } },
        },
      },
      certificate: {
        select: {
          id: true,
          status: true,
          certificateNumber: true,
          verificationCode: true,
          issuedAt: true,
        },
      },
    },
  });

  if (!registration) {
    throw new AppError("REGISTRATION_NOT_FOUND", "Pendaftaran tidak ditemukan.");
  }

  const ownsRegistration =
    registration.userId === input.user.id ||
    normalizeEmail(registration.attendeeEmail) === normalizeEmail(input.user.email);

  if (!ownsRegistration) {
    // Do not reveal whether another attendee's registration exists.
    throw new AppError(
      "FORBIDDEN",
      "Anda tidak berhak mengunduh sertifikat ini.",
    );
  }

  if (registration.event.deletedAt) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  if (registration.certificate?.status === "REVOKED") {
    throw new AppError(
      "CERTIFICATE_NOT_ELIGIBLE",
      "Sertifikat ini telah dicabut oleh panitia.",
    );
  }

  if (!registration.event.certificateEnabled) {
    throw new AppError(
      "CERTIFICATE_DISABLED",
      "Sertifikat belum diaktifkan oleh panitia.",
    );
  }

  if (registration.status !== "CONFIRMED") {
    throw new AppError(
      "CERTIFICATE_NOT_ELIGIBLE",
      "Sertifikat hanya tersedia untuk peserta dengan pendaftaran terkonfirmasi.",
    );
  }

  if (!registration.checkedInAt) {
    throw new AppError(
      "CERTIFICATE_NOT_ELIGIBLE",
      "Sertifikat tersedia setelah kehadiran Anda tercatat (check-in).",
    );
  }

  const [template, requiredSurveyIds] = await Promise.all([
    prisma.certificateTemplate.findFirst({
      where: { eventId: registration.eventId, isActive: true },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        backgroundUrl: true,
        backgroundWidth: true,
        backgroundHeight: true,
        fields: true,
      },
    }),
    getRequiredSurveyIds(registration.eventId),
  ]);

  if (!template) {
    throw new AppError(
      "CERTIFICATE_TEMPLATE_MISSING",
      "Template sertifikat belum disiapkan oleh panitia.",
    );
  }

  const surveysCompleted = await hasCompletedRequiredSurveys(
    registration.id,
    requiredSurveyIds,
  );

  if (!surveysCompleted) {
    throw new AppError(
      "CERTIFICATE_NOT_ELIGIBLE",
      "Isi kuesioner evaluasi terlebih dahulu untuk membuka sertifikat.",
    );
  }

  const backgroundBytes = await loadBackgroundBytes(template.backgroundUrl);
  const imageType = sniffImageType(backgroundBytes);

  if (!imageType) {
    throw new AppError(
      "CERTIFICATE_TEMPLATE_MISSING",
      "Format gambar latar sertifikat tidak didukung. Gunakan PNG atau JPG.",
    );
  }

  const config = parseCertificateFields(
    template.fields,
    template.backgroundWidth,
    template.backgroundHeight,
  );
  const pageWidth = clampDimension(template.backgroundWidth);
  const pageHeight = clampDimension(template.backgroundHeight);

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Sertifikat ${registration.event.title}`);
  pdf.setAuthor(registration.event.tenant.name);
  pdf.setSubject("Sertifikat keikutsertaan");
  pdf.setCreator("Atmacara");

  const background =
    imageType === "png"
      ? await pdf.embedPng(backgroundBytes)
      : await pdf.embedJpg(backgroundBytes);

  const page = pdf.addPage([pageWidth, pageHeight]);
  page.drawImage(background, {
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
  });

  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const issuedAt = new Date();
  const issuedDateLabel = formatDate(
    issuedAt.toISOString(),
    registration.event.timezone,
  );

  const values: Record<CertificateFieldKey, DrawableText> = {
    fullName: {
      text: sanitizePdfText(registration.attendeeName),
      font: boldFont,
    },
    registrationCode: {
      text: sanitizePdfText(registration.registrationCode),
      font: regularFont,
    },
    issuedDate: {
      text: sanitizePdfText(issuedDateLabel),
      font: regularFont,
    },
  };

  for (const key of CERTIFICATE_FIELD_KEYS) {
    drawField(page, config.fields[key], values[key]);
  }

  const pdfBytes = await pdf.save({ useObjectStreams: false });
  const certificateNumber =
    registration.certificate?.certificateNumber ??
    createCertificateNumber(registration.registrationCode, issuedAt);
  const verificationCode =
    registration.certificate?.verificationCode ?? createVerificationCode();
  const recipientName = registration.attendeeName.slice(0, 160);

  await prisma.$transaction(async (tx) => {
    await tx.certificate.upsert({
      where: { registrationId: registration.id },
      update: {
        templateId: template.id,
        recipientName,
        status: "ISSUED",
        issuedAt: registration.certificate?.issuedAt ?? issuedAt,
        downloadedAt: issuedAt,
        revokedAt: null,
        revokedReason: null,
      },
      create: {
        tenantId: registration.tenantId,
        eventId: registration.eventId,
        registrationId: registration.id,
        templateId: template.id,
        certificateNumber,
        verificationCode,
        status: "ISSUED",
        recipientName,
        issuedAt,
        downloadedAt: issuedAt,
      },
    });

    await tx.registration.update({
      where: { id: registration.id },
      data: {
        certificateEligibleAt: registration.certificateEligibleAt ?? issuedAt,
        certificateIssuedAt: registration.certificateIssuedAt ?? issuedAt,
      },
    });
  });

  return {
    base64: Buffer.from(pdfBytes).toString("base64"),
    fileName: `Sertifikat-${safeFileName(registration.attendeeName)}-${registration.registrationCode}.pdf`,
    certificateNumber,
  };
}
