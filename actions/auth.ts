"use server";

import type { AuthError, User as SupabaseUser } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { syncSupabaseUser } from "@/lib/auth/sync-user";
import { createClient } from "@/lib/supabase/server";

export type AuthResult =
  | {
      ok: true;
      message?: string;
      needsEmailConfirmation?: boolean;
    }
  | {
      ok: false;
      error: string;
    };

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email wajib diisi.")
  .max(254, "Email terlalu panjang.")
  .email("Format email tidak valid.");

const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter.")
  .max(72, "Password maksimal 72 karakter.");

const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi."),
});

const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(160, "Nama maksimal 160 karakter."),
});

/**
 * Absolute origin used for Supabase email confirmation / OAuth callbacks.
 * In production, set NEXT_PUBLIC_SITE_URL so links never depend on headers.
 */
async function getSiteOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host") ?? headerStore.get("host");

  if (!host) return "http://localhost:3000";

  const protocol =
    headerStore.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "production" ? "https" : "http");

  return `${protocol}://${host}`;
}

function mapSignUpError(error: AuthError): string {
  if (error.status === 429) {
    return "Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.";
  }
  if (error.code === "weak_password") {
    return "Password terlalu lemah. Gunakan kombinasi huruf dan angka.";
  }
  if (error.code === "signup_disabled") {
    return "Pendaftaran akun sedang dinonaktifkan.";
  }
  return "Pendaftaran gagal. Periksa kembali data Anda.";
}

async function mirrorUser(user: SupabaseUser): Promise<boolean> {
  try {
    await syncSupabaseUser(user);
    return true;
  } catch (error) {
    console.error("[auth] Failed to sync Supabase user to Prisma:", error);
    return false;
  }
}

/**
 * Email + password sign-in.
 * Returns a serializable result so the UI can render validation errors.
 */
export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthResult> {
  const parsed = signInSchema.safeParse({ email, password });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data login tidak valid.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    // Deliberately generic: never reveal whether an email is registered.
    return { ok: false, error: "Email atau password salah." };
  }

  if (!(await mirrorUser(data.user))) {
    // Avoid a half-authenticated state if the Prisma mirror cannot be written.
    await supabase.auth.signOut();
    return {
      ok: false,
      error: "Akun berhasil diverifikasi tetapi database sedang tidak tersedia. Coba lagi.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Email + password sign-up with metadata used by the auth trigger to populate
 * public.users.name. Supports both "confirm email" and "auto-confirm" projects.
 */
export async function signUpWithEmail(
  email: string,
  password: string,
  name: string,
): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse({ email, password, name });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.",
    };
  }

  const origin = await getSiteOrigin();
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { name: parsed.data.name },
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    return { ok: false, error: mapSignUpError(error) };
  }

  // Auto-confirm enabled: a session already exists, so mirror immediately.
  if (data.user && data.session) {
    if (!(await mirrorUser(data.user))) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: "Akun dibuat tetapi profil gagal disiapkan. Coba lagi.",
      };
    }

    revalidatePath("/", "layout");
    return { ok: true };
  }

  // Email confirmation required. The SQL trigger inserts public.users as soon
  // as auth.users receives the row, so no session is needed here.
  return {
    ok: true,
    needsEmailConfirmation: true,
    message:
      "Pendaftaran berhasil. Silakan cek email Anda untuk mengonfirmasi akun.",
  };
}

/**
 * Clears the Supabase session cookies and returns to the login page.
 */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();

  revalidatePath("/", "layout");
  redirect("/login");
}

/**
 * Starts the Google OAuth flow (PKCE). The code verifier is stored in an
 * httpOnly cookie by @supabase/ssr and exchanged in /auth/callback.
 *
 * Requires Google to be enabled in Supabase Auth and
 * `<origin>/auth/callback` to be listed in the project's Redirect URLs.
 */
export async function signInWithGoogle(): Promise<AuthResult> {
  const origin = await getSiteOrigin();
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=/dashboard`,
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error || !data.url) {
    return {
      ok: false,
      error: "Gagal memulai login Google. Silakan coba lagi.",
    };
  }

  redirect(data.url);
}
