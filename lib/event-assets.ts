/**
 * Shared (isomorphic) event-asset constants. Kept outside `services/storage.ts`
 * so Client Components can validate files before uploading without importing a
 * `server-only` module.
 */

export const EVENT_ASSET_BUCKET = "event-assets";

/** 3 MB is comfortably within the 6 MB Server Action body limit. */
export const EVENT_ASSET_MAX_BYTES = 3 * 1024 * 1024;

/**
 * Certificate artwork is usually exported at print resolution (e.g. A4
 * 300 dpi), so it gets a larger budget while staying under the 6 MB Server
 * Action body limit.
 */
export const CERTIFICATE_BACKGROUND_MAX_BYTES = 5 * 1024 * 1024;

/** Per-kind upload ceiling used by both the picker and the server. */
export function maxBytesForAssetKind(kind: EventAssetKind): number {
  return kind === "certificate-background"
    ? CERTIFICATE_BACKGROUND_MAX_BYTES
    : EVENT_ASSET_MAX_BYTES;
}

export const EVENT_ASSET_ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
] as const;

export type EventImageMimeType =
  (typeof EVENT_ASSET_ALLOWED_MIME_TYPES)[number];

export type EventAssetKind =
  | "cover"
  | "virtual-background"
  | "certificate-background"
  | "event-person"
  | "agenda"
  | "partner-logo"
  | "qris";

export function isEventAssetKind(value: unknown): value is EventAssetKind {
  return (
    value === "cover" ||
    value === "virtual-background" ||
    value === "certificate-background"
    || value === "event-person"
    || value === "agenda"
    || value === "partner-logo"
    || value === "qris"
  );
}

export function formatMegabytes(bytes: number): string {
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
}
