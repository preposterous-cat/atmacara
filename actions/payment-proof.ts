"use server";

import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireCurrentUser } from "@/lib/auth/session";
import { parseInput } from "@/lib/validation";
import { uploadPaymentProof, reviewPaymentProof } from "@/services/payment-proof";

const uploadSchema = z.object({ registrationId: z.string().uuid(), qrToken: z.string().min(43).max(64), file: z.custom<File>((value) => typeof File !== "undefined" && value instanceof File, "Berkas tidak valid.") });
const reviewSchema = z.object({ proofId: z.string().uuid(), approved: z.boolean(), rejectionReason: z.string().trim().max(500).optional() });

export async function uploadPaymentProofAction(input: z.input<typeof uploadSchema>): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(uploadSchema, input);
    await uploadPaymentProof({ ...parsed, file: parsed.file });
    return null;
  });
}

export async function reviewPaymentProofAction(input: z.input<typeof reviewSchema>): Promise<ActionResult<null>> {
  return runAction(async () => {
    const parsed = parseInput(reviewSchema, input);
    const user = await requireCurrentUser();
    await reviewPaymentProof({ ...parsed, userId: user.id });
    return null;
  });
}
