"use server";

import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { createMidtransPayment } from "@/services/payment";

const paymentSchema = z.object({ registrationId: z.string().uuid(), qrToken: z.string().min(43).max(64) });

export async function createPaymentAction(input: z.input<typeof paymentSchema>): Promise<ActionResult<{ redirectUrl: string }>> {
  return runAction(async () => createMidtransPayment(paymentSchema.parse(input).registrationId, paymentSchema.parse(input).qrToken));
}
