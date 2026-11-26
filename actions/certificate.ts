"use server";

import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import {
  generateCertificatePdf,
  getCertificateSetup,
  saveCertificateTemplate,
  type CertificateSetupData,
  type GeneratedCertificate,
} from "@/services/certificate";

// ============================================================================
//  SCHEMAS
// ============================================================================

const uuidSchema = z.string().uuid("ID tidak valid.");

const certificateTemplateSchema = z.object({
  eventId: uuidSchema,
  name: z.string().trim().max(120).nullish(),
  backgroundUrl: z
    .string()
    .trim()
    .min(1, "Unggah gambar latar terlebih dahulu.")
    .max(2048, "URL terlalu panjang."),
  backgroundWidth: z.number().int().min(200).max(12_000),
  backgroundHeight: z.number().int().min(200).max(12_000),
  orientation: z.enum(["LANDSCAPE", "PORTRAIT"]).optional(),
  fields: z.record(z.string(), z.unknown()),
  enabled: z.boolean(),
});

const eventIdSchema = z.object({ eventId: uuidSchema });
const registrationIdSchema = z.object({ registrationId: uuidSchema });

export type SaveCertificateTemplateActionInput = z.input<
  typeof certificateTemplateSchema
>;

// ============================================================================
//  ACTIONS
// ============================================================================

export async function getCertificateSetupAction(input: {
  eventId: string;
}): Promise<ActionResult<CertificateSetupData>> {
  return runAction(async () => {
    const { eventId } = parseInput(eventIdSchema, input);
    const user = await requireCurrentUser();

    return getCertificateSetup(eventId, user.id);
  });
}

export async function saveCertificateTemplateAction(
  input: SaveCertificateTemplateActionInput,
): Promise<ActionResult<CertificateSetupData>> {
  return runAction(async () => {
    const parsed = parseInput(certificateTemplateSchema, input);
    const user = await requireCurrentUser();

    return saveCertificateTemplate({
      eventId: parsed.eventId,
      userId: user.id,
      name: parsed.name ?? null,
      backgroundUrl: parsed.backgroundUrl,
      backgroundWidth: parsed.backgroundWidth,
      backgroundHeight: parsed.backgroundHeight,
      orientation: parsed.orientation,
      fields: parsed.fields,
      enabled: parsed.enabled,
    });
  });
}

/**
 * Renders the attendee's certificate PDF in memory and returns it as base64.
 * Ownership, attendance and survey gates are all re-checked server-side.
 */
export async function downloadCertificateAction(input: {
  registrationId: string;
}): Promise<ActionResult<GeneratedCertificate>> {
  return runAction(async () => {
    const { registrationId } = parseInput(registrationIdSchema, input);
    const user = await requireCurrentUser();

    return generateCertificatePdf({
      registrationId,
      user: { id: user.id, email: user.email },
    });
  });
}
