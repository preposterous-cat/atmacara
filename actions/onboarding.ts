"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getSiteOrigin } from "@/lib/auth/site-url";
import { mapSignUpError } from "@/lib/auth/signup-errors";
import { syncSupabaseUser } from "@/lib/auth/sync-user";
import { createClient } from "@/lib/supabase/server";
import { provisionTenantForNewUser } from "@/services/onboarding";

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

const signUpWithTenantSchema = z.object({
  name: displayNameSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email wajib diisi.")
    .max(254, "Email terlalu panjang.")
    .email("Format email tidak valid."),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter.")
    .max(72, "Password maksimal 72 karakter."),
  organizationName: organizationNameSchema,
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

  const { name, email, password, organizationName } = parsed.data;
  const origin = await getSiteOrigin();
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // `name` feeds the auth trigger; `organization_name` is kept in auth
      // metadata as an audit trail for the tenant created right below.
      data: { name, organization_name: organizationName },
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    return { ok: false, error: mapSignUpError(error) };
  }

  if (!data.user) {
    return { ok: false, error: "Pendaftaran gagal. Silakan coba lagi." };
  }

  // For an email that is already registered, Supabase returns an obfuscated
  // user with no identities. Provisioning a tenant here would hand a stranger's
  // account an OWNER membership, so bail out with a neutral message.
  const isNewIdentity = (data.user.identities?.length ?? 0) > 0;

  if (!isNewIdentity) {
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

  let tenantSlug: string;

  try {
    const tenant = await provisionTenantForNewUser({
      userId: prismaUser.id,
      organizationName,
    });
    tenantSlug = tenant.tenantSlug;
  } catch (provisionError) {
    // The identity now exists, so a retry of the form would fail with
    // "email already registered". Surface an actionable message instead.
    console.error("[onboarding] Tenant provisioning failed:", provisionError);
    return {
      ok: false,
      error:
        "Akun berhasil dibuat, tetapi instansi gagal disiapkan. Silakan masuk lalu hubungi dukungan.",
    };
  }

  revalidatePath("/", "layout");

  // Auto-confirm projects return a session immediately: the client can go
  // straight to the dashboard.
  if (data.session) {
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
      "Pendaftaran berhasil. Kami mengirim tautan konfirmasi ke email Anda — buka tautan tersebut, lalu masuk ke dashboard.",
  };
}
