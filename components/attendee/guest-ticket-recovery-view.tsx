"use client";

import { useState } from "react";
import { requestGuestTicketRecoveryAction } from "@/actions/registration";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function GuestTicketRecoveryView() {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  async function requestLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await requestGuestTicketRecoveryAction({ attendeeEmail: email, attendeePhone: phone });
    setMessage(result.success
      ? "Jika data cocok, tiket akan dikirim ke email pendaftaran. Periksa kotak masuk dan spam."
      : result.error);
  }

  return <main className="mx-auto max-w-lg space-y-5 px-4 py-12">
    <h1 className="font-heading text-3xl text-forest-ink">Pemulihan tiket guest</h1>
    <form onSubmit={requestLink} className="space-y-3 rounded-xl border bg-paper-white p-5">
      <p className="text-sm text-lichen-gray">Masukkan email dan nomor HP yang digunakan saat mendaftar. Jika cocok, nomor tiket dan QR akan dikirim ke email tersebut.</p>
      <Input required type="email" autoComplete="email" placeholder="Email pendaftaran" value={email} onChange={(event) => setEmail(event.target.value)} />
      <Input required type="tel" autoComplete="tel" placeholder="Nomor HP pendaftaran" value={phone} onChange={(event) => setPhone(event.target.value)} />
      <Button className="w-full" type="submit">Kirim tiket ke email</Button>
      {message ? <p role="status" className="text-sm">{message}</p> : null}
    </form>
  </main>;
}
