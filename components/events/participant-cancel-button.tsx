"use client";

import { useState } from "react";
import { toast } from "sonner";

import { cancelRegistrationAction } from "@/actions/registration";
import { Button } from "@/components/ui/button";

export function ParticipantCancelButton({
  registrationId,
}: {
  registrationId: string;
}) {
  const [pending, setPending] = useState(false);

  async function cancel() {
    if (!window.confirm("Batalkan pendaftaran peserta ini? Kuota akan dilepas.")) return;
    setPending(true);
    const result = await cancelRegistrationAction({ registrationId, reason: "Dibatalkan oleh pengelola event" });
    if (!result.success) toast.error(result.error);
    else { toast.success("Pendaftaran dibatalkan."); window.location.reload(); }
    setPending(false);
  }

  return <Button type="button" variant="destructive" size="sm" onClick={cancel} disabled={pending}>{pending ? "Membatalkan..." : "Batalkan"}</Button>;
}
