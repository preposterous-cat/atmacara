"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { requireDashboardViewer } from "@/lib/auth/access";
import { updateUserProfile } from "@/services/profile";
import { deleteUserAvatar, uploadUserAvatar } from "@/services/storage";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(160),
  bio: z.string().trim().max(280, "Bio maksimal 280 karakter."),
  avatar: z.custom<File | null | undefined>(
    (value) => value == null || (typeof File !== "undefined" && value instanceof File),
    "Berkas avatar tidak valid.",
  ).optional(),
});

export type UpdateProfileInput = z.input<typeof profileSchema>;

export async function updateProfileAction(
  input: UpdateProfileInput,
): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = profileSchema.parse(input);
    const user = await requireCurrentUser();
    const { tenant } = await requireDashboardViewer();
    let uploadedAvatarUrl: string | undefined;
    try {
      uploadedAvatarUrl = parsed.avatar
        ? (await uploadUserAvatar({ userId: user.id, file: parsed.avatar })).url
        : undefined;
      const previousAvatarUrl = await updateUserProfile({
        userId: user.id,
        tenantId: tenant.id,
        name: parsed.name,
        bio: parsed.bio,
        avatarUrl: uploadedAvatarUrl,
      });

      if (uploadedAvatarUrl && previousAvatarUrl && previousAvatarUrl !== uploadedAvatarUrl) {
        await deleteUserAvatar(previousAvatarUrl);
      }
    } catch (error) {
      if (uploadedAvatarUrl) await deleteUserAvatar(uploadedAvatarUrl);
      throw error;
    }
    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard");
    return null;
  });
}
