"use client";

import { useState } from "react";
import { connectMidtransAction } from "@/actions/payment-connection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function PaymentConnectionForm({ tenantId, connected }: { tenantId: string; connected: boolean }) {
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"SANDBOX" | "PRODUCTION">("SANDBOX");
  async function submit(formData: FormData) {
    setBusy(true);
    const result = await connectMidtransAction({ tenantId, label: String(formData.get("label") ?? "Midtrans"), serverKey: String(formData.get("serverKey") ?? ""), clientKey: String(formData.get("clientKey") ?? ""), mode });
    setBusy(false);
    if (!result.success) toast.error(result.error);
    else { toast.success("Akun Midtrans tersimpan dan terenkripsi."); window.location.reload(); }
  }
  return <form action={submit} className="space-y-3"><p className="text-sm text-muted-foreground">{connected ? "Akun Midtrans terhubung. Mengisi ulang Server Key akan mengganti kredensial tersimpan." : "Hubungkan akun Midtrans milik organizer. Pembayaran peserta akan masuk ke akun ini, bukan ke platform."}</p><label className="block space-y-1 text-sm">Nama koneksi<Input name="label" defaultValue="Midtrans organizer" required maxLength={120} /></label><label className="block space-y-1 text-sm">Server Key<Input name="serverKey" type="password" autoComplete="new-password" required minLength={10} /></label><label className="block space-y-1 text-sm">Client Key (opsional)<Input name="clientKey" type="password" autoComplete="new-password" /></label><label className="block space-y-1 text-sm">Mode<select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)} className="h-10 w-full rounded-lg border border-line bg-background px-3"><option value="SANDBOX">Sandbox</option><option value="PRODUCTION">Production</option></select></label><Button disabled={busy}>{busy ? "Menyimpan..." : connected ? "Perbarui koneksi" : "Simpan koneksi Midtrans"}</Button></form>;
}
