/**
 * URL-safe slug generation shared by tenant onboarding (and reusable for any
 * future entity). Slugs are stored in `VarChar(63)` columns, so the length is
 * capped before adding a uniqueness suffix.
 */

export const MAX_SLUG_LENGTH = 63;

export interface SlugifyOptions {
  /** Used when the input contains no latin alphanumerics at all. */
  fallback?: string;
  /** Hard cap for the slug body (defaults to the column limit). */
  maxLength?: number;
}

/**
 * Normalizes an arbitrary display name into `a-z0-9` words separated by single
 * hyphens. Accents are folded (NFKD) so "Universitas Padjadjaran" and
 * "Université" both produce stable ASCII slugs.
 */
export function slugify(
  value: string,
  options: SlugifyOptions = {},
): string {
  const maxLength = Math.min(
    options.maxLength ?? MAX_SLUG_LENGTH,
    MAX_SLUG_LENGTH,
  );

  const base = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, maxLength)
    // A cut in the middle of a word leaves a dangling separator.
    .replace(/^-+|-+$/g, "");

  return base || (options.fallback ?? "item");
}

/**
 * Appends a short random suffix while keeping the result inside the column
 * limit. Used when the base slug is already taken.
 */
export function withSlugSuffix(
  base: string,
  suffix: string,
  maxLength = MAX_SLUG_LENGTH,
): string {
  const trimmedSuffix = suffix.replace(/[^a-z0-9]/g, "").slice(0, 12);

  if (!trimmedSuffix) return base.slice(0, maxLength);

  const room = Math.max(1, maxLength - trimmedSuffix.length - 1);
  return `${base.slice(0, room).replace(/-+$/g, "")}-${trimmedSuffix}`;
}
