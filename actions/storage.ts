"use server";

import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import {
  uploadEventAsset,
  type EventAssetUpload,
} from "@/services/storage";

const uuidSchema = z.string().uuid("ID tidak valid.");

const uploadEventAssetSchema = z.object({
  tenantId: uuidSchema,
  eventId: uuidSchema.nullish(),
  kind: z.enum(["cover", "virtual-background"], {
    message: "Jenis aset tidak valid.",
  }),
  file: z.custom<File>(
    (value) => typeof File !== "undefined" && value instanceof File,
    "Berkas tidak valid.",
  ),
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
