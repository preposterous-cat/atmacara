import "server-only";

import type { User as SupabaseUser } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";

function metadataString(
  metadata: Record<string, unknown>,
  ...keys: string[]
): string | null {
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Idempotent application-side mirror of the `auth.users` -> `public.users`
 * trigger. The SQL trigger remains the primary sync mechanism; this function
 * is defence-in-depth for OAuth callbacks and for local environments where
 * the trigger has not been installed yet.
 *
 * Security rule: never hijack an existing email that is already linked to a
 * different Supabase identity.
 */
export async function syncSupabaseUser(user: SupabaseUser) {
  const email = user.email?.trim().toLowerCase();

  if (!email) {
    throw new Error(
      "Supabase user has no email. This application requires email-based accounts.",
    );
  }

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName =
    metadataString(metadata, "name", "full_name", "display_name") ??
    email.split("@")[0];
  const avatarUrl = metadataString(
    metadata,
    "avatar_url",
    "picture",
    "avatar",
  );

  const emailVerifiedAt = user.email_confirmed_at
    ? new Date(user.email_confirmed_at)
    : null;

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ authUserId: user.id }, { email }],
    },
    select: { id: true, authUserId: true },
  });

  if (existing) {
    if (existing.authUserId && existing.authUserId !== user.id) {
      throw new Error(
        "This email is already linked to a different authentication account.",
      );
    }

    return prisma.user.update({
      where: { id: existing.id },
      data: {
        // Link a pre-existing attendee row to this Supabase identity.
        authUserId: user.id,
        email,
        lastLoginAt: new Date(),
        // Only fill missing values here: an app-edited profile must not be
        // overwritten by stale OAuth metadata on every login.
        avatarUrl: avatarUrl ?? undefined,
        emailVerifiedAt: emailVerifiedAt ?? undefined,
      },
    });
  }

  try {
    return await prisma.user.create({
      data: {
        authUserId: user.id,
        email,
        name: displayName,
        avatarUrl,
        emailVerifiedAt,
        lastLoginAt: new Date(),
      },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;

    // Concurrent trigger/action created the row between findFirst and create.
    const raced = await prisma.user.findFirst({
      where: { OR: [{ authUserId: user.id }, { email }] },
      select: { id: true, authUserId: true },
    });

    if (!raced) throw error;
    if (raced.authUserId && raced.authUserId !== user.id) {
      throw new Error(
        "This email is already linked to a different authentication account.",
      );
    }

    return prisma.user.update({
      where: { id: raced.id },
      data: {
        authUserId: user.id,
        email,
        lastLoginAt: new Date(),
        avatarUrl: avatarUrl ?? undefined,
        emailVerifiedAt: emailVerifiedAt ?? undefined,
      },
    });
  }
}
