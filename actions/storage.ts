"use server";

import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { getViewer } from "@/lib/auth/access";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import {
  uploadEventAsset,
  uploadExpenseReceiptActionService,
  type EventAssetUpload,
} from "@/services/storage";

const uuidSchema = z.string().uuid("ID tidak valid.");

const uploadEventAssetSchema = z.object({
  tenantId: uuidSchema,
  eventId: uuidSchema.nullish(),
  kind: z.enum(["cover", "virtual-background", "certificate-background", "event-person", "agenda", "partner-logo", "qris"], {
    message: "Jenis aset tidak valid.",
  }),
  file: z.custom<File>(
    (value) => typeof File !== "undefined" && value instanceof File,
    "Berkas tidak valid.",
  ),
});

const uploadExpenseReceiptSchema = z.object({
  tenantId: uuidSchema,
  expenseId: uuidSchema,
  file: z.custom<File>((value) => typeof File !== "undefined" && value instanceof File, "Berkas tidak valid."),
});

export type UploadEventAssetActionInput = z.input<
  typeof uploadEventAssetSchema
>;

/**
 * Uploads an event banner / virtual background to Supabase Storage.
 *
 * Tenant membership + role are checked inside the service; size, MIME type and
 * magic bytes are validated server-side. The browser only receives the public
 * URL to store on the event record.
 */
export async function uploadEventAssetAction(
  input: UploadEventAssetActionInput,
): Promise<ActionResult<EventAssetUpload>> {
  return runAction(async () => {
    const parsed = parseInput(uploadEventAssetSchema, input);
    const user = await requireCurrentUser();

    return uploadEventAsset({
      tenantId: parsed.tenantId,
      eventId: parsed.eventId ?? null,
      kind: parsed.kind,
      file: parsed.file,
      userId: user.id,
    });
  });
}

export type UploadExpenseReceiptInput = z.input<typeof uploadExpenseReceiptSchema>;

export async function uploadExpenseReceiptAction(input: UploadExpenseReceiptInput): Promise<ActionResult<{ url: string; path: string; size: number }>> {
  return runAction(async () => {
    const parsed = parseInput(uploadExpenseReceiptSchema, input);
    const user = await requireCurrentUser();
    const viewer = await getViewer();
    if (!viewer?.tenant || viewer.tenant.id !== parsed.tenantId) throw new Error("Workspace tidak ditemukan.");
    return uploadExpenseReceiptActionService({ tenantId: viewer.tenant.id, userId: user.id, expenseId: parsed.expenseId, file: parsed.file });
  });
}
