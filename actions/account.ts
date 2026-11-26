"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { getSiteOrigin } from "@/lib/auth/site-url";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Password saat ini wajib diisi."),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter.").max(72),
});

const emailSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(254),
});

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = passwordSchema.parse(input);
    const user = await requireCurrentUser();
    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.currentPassword,
    });
    if (signInError) throw new AppError("UNAUTHORIZED", "Password saat ini salah.");

    const { error } = await supabase.auth.updateUser({ password: parsed.newPassword });
    if (error) throw new AppError("INTERNAL", "Password baru gagal disimpan. Coba lagi.");
    revalidatePath("/dashboard/settings");
    return null;
  });
}

export async function requestEmailChangeAction(input: {
  email: string;
}): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = emailSchema.parse(input);
    const user = await requireCurrentUser();
    if (parsed.email === user.email.toLowerCase()) {
      throw new AppError("VALIDATION", "Email baru harus berbeda dari email saat ini.");
    }
    const supabase = await createClient();
    const origin = await getSiteOrigin();
    const { error } = await supabase.auth.updateUser(
      { email: parsed.email },
      { emailRedirectTo: `${origin}/auth/callback?next=/dashboard/settings` },
    );
    if (error) throw new AppError("INTERNAL", "Permintaan perubahan email gagal. Coba lagi.");
    return null;
  });
}
