"use client";

import { useState } from "react";
import { reviewPaymentProofAction } from "@/actions/payment-proof";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function PaymentProofReview({ proof }: { proof: { id: string; url: string; status: string; rejectionReason: string | null } }) {
  const [busy, setBusy] = useState(false);
  async function review(approved: boolean) {
    setBusy(true);
    const result = await reviewPaymentProofAction({ proofId: proof.id, approved, rejectionReason: approved ? undefined : window.prompt("Alasan penolakan") ?? undefined });
    setBusy(false);
    if (!result.success) toast.error(result.error);
    else { toast.success(approved ? "Pembayaran disetujui." : "Bukti ditolak."); window.location.reload(); }
  }
  return <div className="space-y-2 rounded-lg border p-3"><a href={proof.url} target="_blank" rel="noreferrer" className="text-sm text-deep-teal underline">Lihat bukti pembayaran</a>{proof.status === "PENDING" ? <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => review(true)}>Setujui</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => review(false)}>Tolak</Button></div> : <p className="text-xs text-muted-foreground">Status: {proof.status}{proof.rejectionReason ? ` · ${proof.rejectionReason}` : ""}</p>}</div>;
}
