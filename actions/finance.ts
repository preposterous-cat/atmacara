"use server";

import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { getViewer } from "@/lib/auth/access";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import { buildFinanceReportCsv } from "@/services/finance";

const financeReportSchema = z.object({
  eventId: z.string().uuid().optional().or(z.literal("")),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export type ExportFinanceReportInput = z.input<typeof financeReportSchema>;

export async function exportFinanceReportAction(input: ExportFinanceReportInput): Promise<ActionResult<Awaited<ReturnType<typeof buildFinanceReportCsv>>>> {
  return runAction(async () => {
    const filters = parseInput(financeReportSchema, input);
    const user = await requireCurrentUser();
    const viewer = await getViewer();
    if (!viewer?.tenant) throw new Error("Tenant tidak ditemukan.");
    return buildFinanceReportCsv({ tenantId: viewer.tenant.id, userId: user.id, filters });
  });
}
