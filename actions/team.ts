"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import {
  acceptTeamInvitation,
  inviteTeamMember,
  revokeTeamInvitation,
  resendTeamInvitation,
  setTeamMemberStatus,
  updateTeamMemberRole,
} from "@/services/team";

const uuidSchema = z.string().uuid("ID tidak valid.");
const assignableRoleSchema = z.enum([
  "ADMIN",
  "ORGANIZER",
  "STAFF",
  "FINANCE",
]);

const inviteSchema = z.object({
  tenantId: uuidSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email wajib diisi.")
    .max(254, "Email terlalu panjang.")
    .email("Format email tidak valid."),
  role: assignableRoleSchema,
});

const updateRoleSchema = z.object({
  tenantId: uuidSchema,
  membershipId: uuidSchema,
  role: assignableRoleSchema,
});

const updateStatusSchema = z.object({
  tenantId: uuidSchema,
  membershipId: uuidSchema,
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

const revokeInvitationSchema = z.object({
  tenantId: uuidSchema,
  invitationId: uuidSchema,
});

const resendInvitationSchema = z.object({
  tenantId: uuidSchema,
  invitationId: uuidSchema,
});

const acceptInvitationSchema = z.object({
  token: z.string().trim().min(20).max(64),
});

export type InviteTeamMemberInput = z.input<typeof inviteSchema>;
export type UpdateTeamMemberRoleInput = z.input<typeof updateRoleSchema>;
export type UpdateTeamMemberStatusInput = z.input<typeof updateStatusSchema>;
export type RevokeTeamInvitationInput = z.input<typeof revokeInvitationSchema>;
export type ResendTeamInvitationInput = z.input<typeof resendInvitationSchema>;
export type AcceptTeamInvitationInput = z.input<typeof acceptInvitationSchema>;

export async function inviteTeamMemberAction(
  input: InviteTeamMemberInput,
): Promise<
  ActionResult<{
    invitationId: string;
    token: string;
    emailSent: boolean;
    emailMessage: string;
  }>
> {
  return runAction(async () => {
    const parsed = parseInput(inviteSchema, input);
    const user = await requireCurrentUser();

    const result = await inviteTeamMember({
      tenantId: parsed.tenantId,
      actorId: user.id,
      email: parsed.email,
      role: parsed.role,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/team");
    return result;
  });
}

export async function updateTeamMemberRoleAction(
  input: UpdateTeamMemberRoleInput,
): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(updateRoleSchema, input);
    const user = await requireCurrentUser();

    await updateTeamMemberRole({
      tenantId: parsed.tenantId,
      actorId: user.id,
      membershipId: parsed.membershipId,
      role: parsed.role,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/team");
    return null;
  });
}

export async function updateTeamMemberStatusAction(
  input: UpdateTeamMemberStatusInput,
): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(updateStatusSchema, input);
    const user = await requireCurrentUser();

    await setTeamMemberStatus({
      tenantId: parsed.tenantId,
      actorId: user.id,
      membershipId: parsed.membershipId,
      status: parsed.status,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/team");
    return null;
  });
}

export async function revokeTeamInvitationAction(
  input: RevokeTeamInvitationInput,
): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(revokeInvitationSchema, input);
    const user = await requireCurrentUser();

    await revokeTeamInvitation({
      tenantId: parsed.tenantId,
      actorId: user.id,
      invitationId: parsed.invitationId,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/team");
    return null;
  });
}

export async function resendTeamInvitationAction(
  input: ResendTeamInvitationInput,
): Promise<ActionResult<{ token: string; emailSent: boolean; emailMessage: string }>> {
  return runAction(async () => {
    const parsed = parseInput(resendInvitationSchema, input);
    const user = await requireCurrentUser();
    const result = await resendTeamInvitation({
      tenantId: parsed.tenantId,
      actorId: user.id,
      invitationId: parsed.invitationId,
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/team");
    return result;
  });
}

export async function acceptTeamInvitationAction(
  input: AcceptTeamInvitationInput,
): Promise<ActionResult<{ tenantId: string; tenantSlug: string }>> {
  return runAction(async () => {
    const parsed = parseInput(acceptInvitationSchema, input);
    const user = await requireCurrentUser();

    const result = await acceptTeamInvitation({
      token: parsed.token,
      userId: user.id,
    });

    revalidatePath("/", "layout");
    return result;
  });
}
