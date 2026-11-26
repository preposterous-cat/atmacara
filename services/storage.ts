import "server-only";

import { randomBytes } from "node:crypto";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import {
  assertTenantRole,
  EVENT_MANAGER_ROLES,
} from "@/lib/auth/authorize";
import {
  EVENT_ASSET_BUCKET,
  EVENT_ASSET_MAX_BYTES,
  formatMegabytes,
  isEventAssetKind,
  maxBytesForAssetKind,
  type EventAssetKind,
  type EventImageMimeType,
} from "@/lib/event-assets";
import { AppError } from "@/lib/errors";
import { readImageDimensions } from "@/lib/image-size";
import { prisma } from "@/lib/prisma";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient as createRequestSupabaseClient } from "@/lib/supabase/server";

/**
 * ============================================================================
 *  EVENT ASSETS (Supabase Storage)
 * ============================================================================
 * Bucket: public `event-assets`. See `prisma/sql/storage_event_assets.sql` for
 * the one-time bucket + policy setup.
 *
 * Uploads always flow through a Server Action, so the browser never holds a
 * storage credential. The service-role key is preferred (bypasses RLS and works
 * for every organizer); without it we fall back to the cookie-bound Supabase
 * server client, and the RLS policies in the SQL file decide whether the
 * request is allowed. Either way the tenant/role check below runs first.
 */

export {
  EVENT_ASSET_BUCKET,
  EVENT_ASSET_MAX_BYTES,
  isEventAssetKind,
  type EventAssetKind,
  type EventImageMimeType,
};

export interface UploadEventAssetInput {
  tenantId: string;
  userId: string;
  /** `null`/omitted while the event is still a draft. */
  eventId?: string | null;
  kind: EventAssetKind;
  file: File;
}

export interface EventAssetUpload {
  /** Public URL stored on `Event.coverImageUrl` / `Event.virtualBackgroundUrl`. */
  url: string;
  /** Object path inside the bucket (useful for later cleanup). */
  path: string;
  kind: EventAssetKind;
  mimeType: EventImageMimeType;
  size: number;
  /** Native pixel size, used by the certificate coordinate editor. */
  width: number | null;
  height: number | null;
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];

async function uploadExpenseReceipt(params: { tenantId: string; userId: string; expenseId: string; file: File }): Promise<{ url: string; path: string; size: number }> {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: ["OWNER", "ADMIN", "FINANCE", "ORGANIZER"] });
  const expense = await prisma.eventExpense.findFirst({ where: { id: params.expenseId, tenantId: params.tenantId }, select: { id: true, status: true, receiptPath: true } });
  if (!expense) throw new AppError("NOT_FOUND", "Pengeluaran tidak ditemukan.");
  if (expense.status !== "PENDING") throw new AppError("CONFLICT", "Bukti hanya dapat diunggah untuk pengeluaran yang menunggu persetujuan.");
  if (!(params.file instanceof File) || params.file.size === 0 || params.file.size > 5 * 1024 * 1024) throw new AppError("VALIDATION", "Bukti harus berupa file maksimal 5 MB.");
  const header = new Uint8Array(await params.file.slice(0, 8).arrayBuffer());
  const isPdf = PDF_SIGNATURE.every((byte, index) => header[index] === byte);
  const isImage = Boolean(detectImageMimeType(header));
  if (!isPdf && !isImage) throw new AppError("VALIDATION", "Bukti harus berupa PDF, PNG, atau JPG.");
  if (params.file.type && !["application/pdf", "image/png", "image/jpeg"].includes(params.file.type)) throw new AppError("VALIDATION", "Format file bukti tidak didukung.");
  const imageMimeType = isPdf ? null : detectImageMimeType(header);
  const mimeType = isPdf ? "application/pdf" : imageMimeType!;
  const extension = isPdf ? "pdf" : extensionFor(imageMimeType!);
  const path = `${params.tenantId}/expense-receipts/${params.expenseId}/${Date.now()}-${randomBytes(6).toString("hex")}.${extension}`;
  const bytes = new Uint8Array(await params.file.arrayBuffer());
  const supabase = await getStorageClient();
  const { error } = await supabase.storage.from(EVENT_ASSET_BUCKET).upload(path, bytes, { cacheControl: "3600", contentType: mimeType, upsert: false });
  if (error) throw new AppError("STORAGE_UPLOAD_FAILED", "Bukti gagal diunggah. Periksa konfigurasi bucket.");
  const url = supabase.storage.from(EVENT_ASSET_BUCKET).getPublicUrl(path).data.publicUrl;
  await prisma.eventExpense.updateMany({ where: { id: expense.id, tenantId: params.tenantId, status: "PENDING" }, data: { receiptPath: path, receiptUrl: url } });
  return { url, path, size: bytes.byteLength };
}

/**
 * Detects the real image type from the file header. The browser-provided
 * `file.type` is user-controlled metadata and cannot be trusted alone.
 */
function detectImageMimeType(header: Uint8Array): EventImageMimeType | null {
  const startsWith = (signature: number[]) =>
    signature.every((byte, index) => header[index] === byte);

  if (startsWith(PNG_SIGNATURE)) return "image/png";
  if (startsWith(JPEG_SIGNATURE)) return "image/jpeg";

  return null;
}

/**
 * Validates type and size on the server. Throws a user-safe `AppError`; callers
 * do not need to inspect the raw file again.
 */
export async function validateEventImage(
  file: File,
  kind: EventAssetKind = "cover",
): Promise<EventImageMimeType> {
  if (!(file instanceof File) || file.size === 0) {
    throw new AppError(
      "VALIDATION",
      "Berkas gambar tidak valid atau kosong.",
    );
  }

  const maxBytes = maxBytesForAssetKind(kind);

  if (file.size > maxBytes) {
    throw new AppError(
      "VALIDATION",
      `Ukuran gambar maksimal ${formatMegabytes(maxBytes)}.`,
    );
  }

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const detected = detectImageMimeType(header);

  if (!detected) {
    throw new AppError(
      "VALIDATION",
      "Format gambar harus PNG atau JPG.",
    );
  }

  // Some browsers send an empty MIME type for drag-and-drop files. Only reject
  // when a conflicting type is explicitly provided.
  if (file.type && file.type !== detected) {
    throw new AppError(
      "VALIDATION",
      "Tipe file tidak sesuai dengan isi gambar. Unggah ulang sebagai PNG/JPG.",
    );
  }

  return detected;
}

export async function uploadUserAvatar(params: {
  userId: string;
  file: File;
}): Promise<{ url: string; path: string }> {
  if (!(params.file instanceof File) || params.file.size === 0) {
    throw new AppError("VALIDATION", "Berkas avatar tidak valid atau kosong.");
  }
  if (params.file.size > AVATAR_MAX_BYTES) {
    throw new AppError("VALIDATION", "Ukuran avatar maksimal 2 MB.");
  }
  const header = new Uint8Array(await params.file.slice(0, 12).arrayBuffer());
  const mimeType = detectImageMimeType(header);
  if (!mimeType || (params.file.type && params.file.type !== mimeType)) {
    throw new AppError("VALIDATION", "Format avatar harus PNG atau JPG.");
  }
  const path = `avatars/${params.userId}/${Date.now()}-${randomBytes(6).toString("hex")}.${extensionFor(mimeType)}`;
  const bytes = new Uint8Array(await params.file.arrayBuffer());
  try {
    const supabase = await getStorageClient();
    const { error } = await supabase.storage.from(EVENT_ASSET_BUCKET).upload(path, bytes, {
      cacheControl: "31536000",
      contentType: mimeType,
      upsert: false,
    });
    if (error) throw new AppError("STORAGE_UPLOAD_FAILED", "Avatar gagal diunggah. Coba lagi.");
    return { url: supabase.storage.from(EVENT_ASSET_BUCKET).getPublicUrl(path).data.publicUrl, path };
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error("[storage] Unexpected avatar upload error:", error);
    throw new AppError("STORAGE_UPLOAD_FAILED", "Layanan penyimpanan belum siap. Coba lagi.");
  }
}

/**
 * Removes an avatar previously created by `uploadUserAvatar`.
 * External URLs and URLs from another bucket are ignored deliberately.
 */
export async function deleteUserAvatar(url: string | null | undefined): Promise<void> {
  const marker = `/storage/v1/object/public/${EVENT_ASSET_BUCKET}/`;
  if (!url?.includes(marker)) return;

  const path = decodeURIComponent(url.split(marker)[1] ?? "");
  if (!path.startsWith("avatars/") || path.split("/").length !== 3) return;

  try {
    const supabase = await getStorageClient();
    const { error } = await supabase.storage.from(EVENT_ASSET_BUCKET).remove([path]);
    if (error) console.error("[storage] Old avatar cleanup failed:", error.message);
  } catch (error) {
    console.error("[storage] Unexpected old avatar cleanup error:", error);
  }
}

function extensionFor(mimeType: EventImageMimeType): "png" | "jpg" {
  return mimeType === "image/png" ? "png" : "jpg";
}

function createStoragePath(params: {
  tenantId: string;
  eventId?: string | null;
  kind: EventAssetKind;
  extension: string;
}): string {
  const folder = params.eventId ?? "drafts";
  const suffix = randomBytes(6).toString("hex");

  return `${params.tenantId}/${folder}/${params.kind}/${Date.now()}-${suffix}.${params.extension}`;
}

async function getStorageClient() {
  const { url } = getSupabaseEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (serviceRoleKey) {
    return createSupabaseClient(url, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    });
  }

  return createRequestSupabaseClient();
}

/**
 * Authorizes the caller, validates the image and uploads it to the public
 * `event-assets` bucket. Filenames are generated server-side from the detected
 * MIME type, so a user filename can never influence the object path.
 */
export async function uploadExpenseReceiptActionService(params: { tenantId: string; userId: string; expenseId: string; file: File }) {
  return uploadExpenseReceipt(params);
}

export async function uploadEventAsset(
  input: UploadEventAssetInput,
): Promise<EventAssetUpload> {
  await assertTenantRole(prisma, {
    tenantId: input.tenantId,
    userId: input.userId,
    roles: EVENT_MANAGER_ROLES,
  });

  if (input.eventId) {
    const event = await prisma.event.findFirst({
      where: {
        id: input.eventId,
        tenantId: input.tenantId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!event) {
      throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
    }
  }

  const mimeType = await validateEventImage(input.file, input.kind);
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const dimensions = readImageDimensions(bytes);
  const path = createStoragePath({
    tenantId: input.tenantId,
    eventId: input.eventId,
    kind: input.kind,
    extension: extensionFor(mimeType),
  });

  try {
    const supabase = await getStorageClient();
    const { error } = await supabase.storage
      .from(EVENT_ASSET_BUCKET)
      .upload(path, bytes, {
        cacheControl: "31536000",
        contentType: mimeType,
        upsert: false,
      });

    if (error) {
      console.error("[storage] Upload failed:", error.message);
      throw new AppError(
        "STORAGE_UPLOAD_FAILED",
        "Gambar gagal diunggah. Periksa konfigurasi bucket lalu coba lagi.",
      );
    }

    const { data } = supabase.storage
      .from(EVENT_ASSET_BUCKET)
      .getPublicUrl(path);

    return {
      url: data.publicUrl,
      path,
      kind: input.kind,
      mimeType,
      size: bytes.byteLength,
      width: dimensions?.width ?? null,
      height: dimensions?.height ?? null,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;

    console.error("[storage] Unexpected upload error:", error);
    throw new AppError(
      "STORAGE_UPLOAD_FAILED",
      "Layanan penyimpanan belum siap. Hubungi administrator lalu coba lagi.",
    );
  }
}
