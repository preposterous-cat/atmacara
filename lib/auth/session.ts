import "server-only";

import { cache } from "react";

import { AppError } from "@/lib/errors";
import type { GlobalRole } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

export interface CurrentUser {
  id: string;
  authUserId: string;
  email: string;
  name: string;
  globalRole: GlobalRole;
}

/**
 * Resolves the authenticated Supabase identity to its local Prisma user.
 *
 * `getClaims()` verifies the JWT (locally through JWKS when available) — do not
 * trust `getSession()` for authorization. The Prisma row is created by the
 * `auth.users` trigger / `syncSupabaseUser()` from Sprint 1.
 *
 * Wrapped in React `cache()` so a layout, a nav and the page body share one
 * verification + user lookup per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const authUserId = data?.claims?.sub;

  if (error || typeof authUserId !== "string" || authUserId.length === 0) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { authUserId },
    select: {
      id: true,
      authUserId: true,
      email: true,
      name: true,
      globalRole: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (!user || !user.isActive || user.deletedAt || !user.authUserId) {
    return null;
  }

  return {
    id: user.id,
    authUserId: user.authUserId,
    email: user.email,
    name: user.name,
    globalRole: user.globalRole,
  };
});

export async function requireCurrentUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();

  if (!user) {
    throw new AppError(
      "UNAUTHORIZED",
      "Anda harus masuk untuk melakukan tindakan ini.",
    );
  }

  return user;
}
