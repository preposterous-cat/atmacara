"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import { updateTenantWorkspaceSettings } from "@/services/tenant-settings";

const schema = z.object({
  tenantId: z.string().uuid("ID workspace tidak valid."),
  name: z.string().trim().min(2, "Nama workspace minimal 2 karakter.").max(160),
  legalName: z.string().trim().max(200).nullable(),
  organizationType: z.enum([
    "GOVERNMENT", "UNIVERSITY", "SCHOOL", "CORPORATE",
    "EVENT_ORGANIZER", "COMMUNITY", "NON_PROFIT", "OTHER",
  ]),
  timezone: z.enum(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "Asia/Singapore"]),
  locale: z.enum(["id-ID", "en-US"]),
  supportEmail: z.string().trim().email("Format email support tidak valid.").max(160).nullable(),
  emailFromName: z.string().trim().max(120).nullable(),
  emailFromEmail: z.string().trim().email("Format email pengirim tidak valid.").max(160).nullable(),
});

export type UpdateTenantWorkspaceSettingsInput = z.input<typeof schema>;

export async function updateTenantWorkspaceSettingsAction(
  input: UpdateTenantWorkspaceSettingsInput,
): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(schema, input);
    const user = await requireCurrentUser();
    await updateTenantWorkspaceSettings({ ...parsed, actorId: user.id });
    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard");
    return null;
  });
}
