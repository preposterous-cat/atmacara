"use server";

import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import { connectMidtrans } from "@/services/payment-connection";

const schema = z.object({ tenantId: z.string().uuid(), label: z.string().trim().min(2).max(120), serverKey: z.string().trim().min(10).max(500), clientKey: z.string().trim().max(255).optional(), mode: z.enum(["SANDBOX", "PRODUCTION"]) });

export async function connectMidtransAction(input: z.input<typeof schema>): Promise<ActionResult<null>> {
  return runAction(async () => {
    const user = await requireCurrentUser();
    await connectMidtrans({ ...parseInput(schema, input), userId: user.id });
    return null;
  });
}
