"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getSiteOrigin } from "@/lib/auth/site-url";
import { mapSignUpError } from "@/lib/auth/signup-errors";
import { syncSupabaseUser } from "@/lib/auth/sync-user";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { provisionTenantForNewUser } from "@/services/onboarding";
import { acceptTeamInvitation } from "@/services/team";

/**
 * Self-service signup: creates the Supabase identity, lets the SQL trigger
 * mirror it into `public.users`, then provisions the tenant + OWNER membership.
 *
 * Serializable result (no throw) so the form can render errors inline. We do
 * not call `redirect()` here: the browser is redirected client-side after the
 * action resolves, which also lets us show the "confirm your email" state when
 * the Supabase project requires email confirmation.
 */
export type OnboardingResult =
  | {
      ok: true;
      /** True when Supabase sent a confirmation email and no session exists. */
      needsEmailConfirmation: boolean;
      message?: string;
      tenantSlug?: string;
      invitationAccepted?: boolean;
    }
  | {
      ok: false;
      error: string;
    };

const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Nama minimal 2 karakter.")
  .max(160, "Nama maksimal 160 karakter.");

const organizationNameSchema = z
  .string()
  .trim()
  .min(2, "Nama instansi minimal 2 karakter.")
  .max(160, "Nama instansi maksimal 160 karakter.")
  .transform((value) => value.replace(/\s+/g, " "));

const optionalOrganizationNameSchema = z.preprocess(
  (value) => (typeof value === "string" && !value.trim() ? undefined : value),
  organizationNameSchema.optional(),
);

const signUpWithTenantSchema = z.object({
  name: displayNameSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email wajib diisi.")
    .max(254, "Email terlalu panjang.")
    .email("Format email tidak valid.")
    .optional(),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter.")
    .max(72, "Password maksimal 72 karakter."),
  organizationName: optionalOrganizationNameSchema,
  inviteToken: z.string().trim().min(1).max(256).optional(),
}).refine((value) => Boolean(value.inviteToken || value.organizationName), {
  message: "Nama instansi wajib diisi.",
  path: ["organizationName"],
});

export type SignUpWithTenantInput = z.input<typeof signUpWithTenantSchema>;

export async function signUpWithTenantAction(
  input: SignUpWithTenantInput,
): Promise<OnboardingResult> {
  const parsed = signUpWithTenantSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.",
    };
  }

  const { name, password, inviteToken } = parsed.data;
  let email = parsed.data.email;
  const organizationName = parsed.data.organizationName ?? "";
  const origin = await getSiteOrigin();
  const supabase = await createClient();
  const callbackNext = inviteToken
    ? `/invite/${encodeURIComponent(inviteToken)}`
    : "/dashboard";

  if (inviteToken) {
    const invitation = await getPendingInvitation(inviteToken, email);
    if (!invitation) {
      return {
        ok: false,
        error: "Undangan tidak valid atau email tidak sesuai.",
      };
    }
    email = invitation.email;
  } else if (!email) {
    return { ok: false, error: "Email wajib diisi." };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name,
        ...(inviteToken ? {} : { organization_name: organizationName }),
      },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(callbackNext)}`,
    },
  });

  if (error) {
    return { ok: false, error: mapSignUpError(error) };
  }

  if (!data.user) {
    return { ok: false, error: "Pendaftaran gagal. Silakan coba lagi." };
  }

  // Supabase returns an obfuscated user with no identities for registered emails.
  const isNewIdentity = (data.user.identities?.length ?? 0) > 0;

  if (!isNewIdentity) {
    if (inviteToken) {
      return {
        ok: false,
        error:
          "Email ini sudah terdaftar. Masuk menggunakan akun tersebut untuk menerima undangan. Jika aksesnya keliru, hubungi Owner atau Admin workspace terkait untuk menghapus Anda dari anggota.",
      };
    }
    return {
      ok: true,
      needsEmailConfirmation: true,
      message:
        "Jika email ini belum terdaftar, kami telah mengirim tautan konfirmasi. Periksa kotak masuk Anda.",
    };
  }

  let prismaUser: { id: string };

  try {
    // Idempotent: the SQL trigger normally created this row already.
    prismaUser = await syncSupabaseUser(data.user);
  } catch (syncError) {
    console.error("[onboarding] User sync failed:", syncError);
    return {
      ok: false,
      error:
        "Akun dibuat tetapi profil gagal disiapkan. Silakan coba masuk beberapa saat lagi.",
    };
  }

  let tenantSlug: string | undefined;
  if (!inviteToken) {
    try {
      const tenant = await provisionTenantForNewUser({
        userId: prismaUser.id,
        organizationName,
      });
      tenantSlug = tenant.tenantSlug;
    } catch (provisionError) {
      console.error("[onboarding] Tenant provisioning failed:", provisionError);
      return {
        ok: false,
        error:
          "Akun berhasil dibuat, tetapi instansi gagal disiapkan. Silakan masuk lalu hubungi dukungan.",
      };
    }
  }

  revalidatePath("/", "layout");

  // Auto-confirm projects return a session immediately: the client can go
  // straight to the dashboard.
  if (data.session) {
    if (inviteToken) {
      try {
        if (!(await getPendingInvitation(inviteToken, email))) {
          throw new Error("Invitation is no longer valid for this email.");
        }
        await acceptTeamInvitation({
          token: inviteToken,
          userId: prismaUser.id,
        });
      } catch (acceptError) {
        console.error("[onboarding] Invitation acceptance failed:", acceptError);
        return {
          ok: false,
          error:
            "Akun berhasil dibuat, tetapi undangan gagal diterima. Buka kembali link undangan.",
        };
      }
      revalidatePath("/", "layout");
      return {
        ok: true,
        needsEmailConfirmation: false,
        invitationAccepted: true,
      };
    }
    return {
      ok: true,
      needsEmailConfirmation: false,
      tenantSlug,
    };
  }

  return {
    ok: true,
    needsEmailConfirmation: true,
    tenantSlug,
    message:
      inviteToken
        ? "Akun dibuat. Konfirmasi email Anda, lalu buka kembali undangan untuk bergabung ke ruang kerja."
        : "Pendaftaran berhasil. Kami mengirim tautan konfirmasi ke email Anda — buka tautan tersebut, lalu masuk ke dashboard.",
  };
}

async function getPendingInvitation(token: string, email?: string) {
  const invitation = await prisma.tenantInvitation.findUnique({
    where: { token },
    select: {
      email: true,
      status: true,
      expiresAt: true,
      tenant: { select: { deletedAt: true, status: true } },
    },
  });
  return invitation &&
    invitation.status === "PENDING" &&
    invitation.expiresAt > new Date() &&
    (!email || invitation.email.toLowerCase() === email.toLowerCase()) &&
    !invitation.tenant.deletedAt &&
    !["SUSPENDED", "CANCELLED", "ARCHIVED"].includes(invitation.tenant.status)
    ? invitation
    : null;
}
