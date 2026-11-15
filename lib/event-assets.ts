/**
 * Shared (isomorphic) event-asset constants. Kept outside `services/storage.ts`
 * so Client Components can validate files before uploading without importing a
 * `server-only` module.
 */

export const EVENT_ASSET_BUCKET = "event-assets";

/** 3 MB is comfortably within the 6 MB Server Action body limit. */
export const EVENT_ASSET_MAX_BYTES = 3 * 1024 * 1024;

export const EVENT_ASSET_ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
] as const;

export type EventImageMimeType =
  (typeof EVENT_ASSET_ALLOWED_MIME_TYPES)[number];

export type EventAssetKind = "cover" | "virtual-background";

export function isEventAssetKind(value: unknown): value is EventAssetKind {
  return value === "cover" || value === "virtual-background";
}

export function formatMegabytes(bytes: number): string {
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
}
