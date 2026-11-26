"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { requireDashboardViewer } from "@/lib/auth/access";
import { updateNotificationPreferences } from "@/services/profile";

const preferencesSchema = z.object({
  muteAll: z.boolean(),
  newOrderEmail: z.boolean(),
  newMessagePush: z.boolean(),
  weeklyDigest: z.boolean(),
  productUpdates: z.boolean(),
  featureAnnouncements: z.boolean(),
});

export type NotificationPreferencesInput = z.input<typeof preferencesSchema>;

export async function updateNotificationPreferencesAction(
  input: NotificationPreferencesInput,
): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = preferencesSchema.parse(input);
    const user = await requireCurrentUser();
    const { tenant } = await requireDashboardViewer();
    await updateNotificationPreferences({ userId: user.id, tenantId: tenant.id, preferences: parsed });
    revalidatePath("/dashboard/settings");
    return null;
  });
}
