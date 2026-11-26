"use server";

import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import { assignEventStaff, getEventStaff, removeEventStaff } from "@/services/event-staff";

const schema = z.object({ eventId: z.string().uuid(), staffUserId: z.string().uuid() });
const assignSchema = schema.extend({ role: z.literal("CHECKIN_OPERATOR") });

export async function getEventStaffAction(input: { eventId: string }) {
  return runAction(async () => getEventStaff(parseInput(schema.pick({ eventId: true }), input).eventId, (await requireCurrentUser()).id));
}

export async function assignEventStaffAction(input: { eventId: string; staffUserId: string; role: z.infer<typeof assignSchema>["role"] }): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(assignSchema, input);
    await assignEventStaff(parsed.eventId, parsed.staffUserId, parsed.role, (await requireCurrentUser()).id);
    return null;
  });
}

export async function removeEventStaffAction(input: { eventId: string; staffUserId: string }): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(schema, input);
    await removeEventStaff(parsed.eventId, parsed.staffUserId, (await requireCurrentUser()).id);
    return null;
  });
}
