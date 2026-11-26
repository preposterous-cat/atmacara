"use server";

import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import { createEventCommunicationDraft, deleteEventCommunicationDraft, listEventCommunicationDrafts, queueEventCommunicationDraft } from "@/services/event-communication";

const eventIdSchema = z.object({ eventId: z.string().uuid() });
const draftSchema = eventIdSchema.extend({
  name: z.string().trim().min(2, "Nama draft minimal 2 karakter.").max(120),
  subject: z.string().trim().min(2, "Subjek minimal 2 karakter.").max(200),
  body: z.string().trim().min(2, "Isi pesan minimal 2 karakter.").max(50_000),
  statuses: z.array(z.enum(["CONFIRMED", "PENDING_APPROVAL", "WAITLISTED"])).min(1),
});

export async function listEventCommunicationDraftsAction(input: { eventId: string }) {
  return runAction(async () => listEventCommunicationDrafts(parseInput(eventIdSchema, input).eventId, (await requireCurrentUser()).id));
}

export async function createEventCommunicationDraftAction(input: z.input<typeof draftSchema>): Promise<ActionResult<Awaited<ReturnType<typeof createEventCommunicationDraft>>>> {
  return runAction(async () => createEventCommunicationDraft(parseInput(draftSchema, input), (await requireCurrentUser()).id));
}

export async function deleteEventCommunicationDraftAction(input: { eventId: string; campaignId: string }): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(eventIdSchema.extend({ campaignId: z.string().uuid() }), input);
    await deleteEventCommunicationDraft(parsed.eventId, parsed.campaignId, (await requireCurrentUser()).id);
    return null;
  });
}

export async function queueEventCommunicationDraftAction(input: { eventId: string; campaignId: string }): Promise<ActionResult<{ campaignId: string }>> {
  return runAction(async () => {
    const parsed = parseInput(eventIdSchema.extend({ campaignId: z.string().uuid() }), input);
    return queueEventCommunicationDraft(parsed.eventId, parsed.campaignId, (await requireCurrentUser()).id);
  });
}
