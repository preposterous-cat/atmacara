"use server";

import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import {
  buildEventAttendeeCsv,
  type EventAttendeeReportExport,
} from "@/services/reports";

const exportEventAttendeesSchema = z.object({
  eventId: z.string().uuid("ID event tidak valid."),
});

export type ExportEventAttendeesActionInput = z.input<
  typeof exportEventAttendeesSchema
>;

/**
 * Builds the SPJ attendee/attendance recap for an event and returns it as CSV
 * text. The client turns it into a Blob download; nothing is written to disk
 * server-side, so there are no temporary files to clean up.
 *
 * Authorization (tenant membership + OWNER/ADMIN/ORGANIZER role) is enforced by
 * the service, which never trusts the client-provided event id for scoping.
 */
export async function exportEventAttendeesAction(
  input: ExportEventAttendeesActionInput,
): Promise<ActionResult<EventAttendeeReportExport>> {
  return runAction(async () => {
    const parsed = parseInput(exportEventAttendeesSchema, input);
    const user = await requireCurrentUser();

    return buildEventAttendeeCsv(parsed.eventId, user.id);
  });
}
