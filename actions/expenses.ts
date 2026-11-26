"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { getViewer } from "@/lib/auth/access";
import { requireCurrentUser } from "@/lib/auth/session";
import { expenseInputSchema, expenseReviewSchema } from "@/lib/expense-schema";
import { parseInput } from "@/lib/validation";
import { createExpense, reviewExpense } from "@/services/expenses";

export type CreateExpenseInput = z.input<typeof expenseInputSchema>;
export type ReviewExpenseInput = z.input<typeof expenseReviewSchema>;

export async function createExpenseAction(input: CreateExpenseInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const parsed = parseInput(expenseInputSchema, input);
    const user = await requireCurrentUser();
    const viewer = await getViewer();
    if (!viewer?.tenant) throw new Error("Workspace tidak ditemukan.");
    const result = await createExpense({ tenantId: viewer.tenant.id, userId: user.id, input: parsed });
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/finance/expenses");
    revalidatePath("/dashboard/finance/reports");
    return result;
  });
}

export async function reviewExpenseAction(input: ReviewExpenseInput): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(expenseReviewSchema, input);
    const user = await requireCurrentUser();
    const viewer = await getViewer();
    if (!viewer?.tenant) throw new Error("Workspace tidak ditemukan.");
    await reviewExpense({ tenantId: viewer.tenant.id, userId: user.id, expenseId: parsed.expenseId, decision: parsed.decision, reviewNote: parsed.reviewNote });
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/finance/expenses");
    revalidatePath("/dashboard/finance/reports");
    return null;
  });
}
