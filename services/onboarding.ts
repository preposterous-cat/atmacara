"use server";

import { randomBytes } from "node:crypto";

import { AppError } from "@/lib/errors";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import { slugify, withSlugSuffix } from "@/lib/slug";

/**
 * ============================================================================
 *  TENANT ONBOARDING
 * ============================================================================
 * A self-service signup produces three rows:
 *
 *   auth.users       (Supabase, plus the SQL trigger -> public.users)
 *   tenants          (TRIAL, slug derived from the institution name)
 *   memberships      (user <-> tenant, role OWNER, status ACTIVE)
 *
 * This service only owns the last two: the caller has already created the
 * Supabase identity and mirrored it into `public.users`.
 */

const MAX_SLUG_ATTEMPTS = 5;
const MAX_TENANT_NAME_LENGTH = 160;

export interface ProvisionTenantInput {
  /** `public.users.id` (not the Supabase auth id). */
  userId: string;
  /** Institution / organization display name supplied at signup. */
  organizationName: string;
}

export interface ProvisionTenantResult {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  /** False when the user already had a membership (idempotent retry). */
  created: boolean;
}

function normalizeOrganizationName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Creates the user's first tenant and OWNER membership.
 *
 * Idempotent by design: a duplicated submit, a retried action or a replayed
 * email confirmation must never create a second tenant for the same user. The
 * `(tenantId, userId)` unique constraint is the final guard.
 */
export async function provisionTenantForNewUser(
  input: ProvisionTenantInput,
): Promise<ProvisionTenantResult> {
  const name = normalizeOrganizationName(input.organizationName);

  if (name.length < 2 || name.length > MAX_TENANT_NAME_LENGTH) {
    throw new AppError(
      "VALIDATION",
      `Nama instansi harus 2–${MAX_TENANT_NAME_LENGTH} karakter.`,
    );
  }

  const existing = await findExistingMembership(input.userId);
  if (existing) return existing;

  const baseSlug = slugify(name, { fallback: "instansi", maxLength: 48 });

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
    const slug =
      attempt === 0
        ? baseSlug
        : withSlugSuffix(baseSlug, randomBytes(3).toString("hex"));

    try {
      return await prisma.$transaction(async (tx) => {
        // TRIAL is an active lifecycle state (see INACTIVE_TENANT_STATUSES),
        // so the dashboard works immediately after signup.
        const tenant = await tx.tenant.create({
          data: {
            slug,
            name,
            organizationType: "OTHER",
            deploymentMode: "SAAS",
            status: "TRIAL",
            country: "ID",
            timezone: "Asia/Jakarta",
            locale: "id-ID",
          },
          select: { id: true, slug: true, name: true },
        });

        await tx.membership.create({
          data: {
            tenantId: tenant.id,
            userId: input.userId,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: new Date(),
          },
        });

        return {
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
          tenantName: tenant.name,
          created: true,
        };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;

      // Either the slug is taken (retry with a suffix) or a concurrent submit
      // already created this membership (return the winner).
      const raced = await findExistingMembership(input.userId);
      if (raced) return raced;

      continue;
    }
  }

  throw new AppError(
    "CONFLICT",
    "Nama instansi ini sudah terlalu sering dipakai. Coba variasi nama lain.",
  );
}

async function findExistingMembership(
  userId: string,
): Promise<ProvisionTenantResult | null> {
  const membership = await prisma.membership.findFirst({
    where: { userId, status: { in: ["ACTIVE", "INVITED"] } },
    select: {
      tenantId: true,
      tenant: { select: { slug: true, name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) return null;

  return {
    tenantId: membership.tenantId,
    tenantSlug: membership.tenant.slug,
    tenantName: membership.tenant.name,
    created: false,
  };
}
