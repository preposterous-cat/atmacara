"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { registerForEventAction } from "@/actions/registration";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { RegistrationStatus } from "@/lib/generated/prisma/enums";
import type { RegistrationTicket } from "@/services/registration";

const registrationSchema = z.object({
  attendeeName: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(160, "Nama maksimal 160 karakter."),
  attendeeEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email terlalu panjang.")
    .email("Format email tidak valid."),
  attendeeOrganization: z
    .string()
    .trim()
    .max(200, "Nama instansi maksimal 200 karakter.")
    .optional(),
});

type RegistrationFormValues = z.infer<typeof registrationSchema>;

const TICKET_STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING_APPROVAL: "Menunggu persetujuan",
  PENDING_PAYMENT: "Menunggu pembayaran",
  WAITLISTED: "Daftar tunggu",
  CONFIRMED: "Terkonfirmasi",
  CANCELLED: "Dibatalkan",
  EXPIRED: "Kedaluwarsa",
  REFUNDED: "Dikembalikan",
  REJECTED: "Ditolak",
};

const TICKET_STATUS_MESSAGES: Record<RegistrationStatus, string> = {
  PENDING_APPROVAL:
    "Pendaftaran diterima. Panitia akan meninjau dan menghubungi Anda melalui email.",
  PENDING_PAYMENT:
    "Pendaftaran diterima. Selesaikan pembayaran dalam 30 menit agar kursi Anda tidak dilepas.",
  WAITLISTED:
    "Anda masuk daftar tunggu. Kami akan menghubungi Anda jika ada kursi tersedia.",
  CONFIRMED:
    "Pendaftaran berhasil. Simpan kode tiket ini untuk check-in pada hari acara.",
  CANCELLED: "Pendaftaran ini telah dibatalkan.",
  EXPIRED: "Pendaftaran ini telah kedaluwarsa.",
  REFUNDED: "Pembayaran untuk pendaftaran ini telah dikembalikan.",
  REJECTED: "Pendaftaran ini ditolak oleh panitia.",
};

export function PublicRegistrationForm({
  eventId,
  requiresApproval,
  isPaid,
}: {
  eventId: string;
  requiresApproval: boolean;
  isPaid: boolean;
}) {
  const [ticket, setTicket] = useState<RegistrationTicket | null>(null);
  const [error, setError] = useState<{ message: string; code?: string } | null>(
    null,
  );

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      attendeeName: "",
      attendeeEmail: "",
      attendeeOrganization: "",
    },
  });

  const isSubmitting = form.formState.isSubmitting;
  const isQuotaFull = error?.code === "QUOTA_FULL";

  async function onSubmit(values: RegistrationFormValues) {
    setError(null);

    try {
      const result = await registerForEventAction({
        eventId,
        attendeeName: values.attendeeName,
        attendeeEmail: values.attendeeEmail,
        attendeeOrganization:
          values.attendeeOrganization?.trim() || undefined,
        source: "public_page",
      });

      if (!result.success) {
        setError({ message: result.error, code: result.code });
        toast.error(result.error);
        return;
      }

      setTicket(result.data);
      toast.success("Pendaftaran berhasil.");
    } catch {
      const message =
        "Tidak dapat menghubungi server. Periksa koneksi Anda lalu coba lagi.";
      setError({ message });
      toast.error(message);
    }
  }

  if (ticket) {
    return (
      <TicketSuccess
        ticket={ticket}
        onReset={() => {
          setTicket(null);
          setError(null);
          form.reset();
        }}
      />
    );
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Daftar sebagai peserta</CardTitle>
        <CardDescription>
          {requiresApproval
            ? "Pendaftaran akan ditinjau oleh panitia sebelum dikonfirmasi."
            : isPaid
              ? "Setelah mendaftar, Anda akan menerima instruksi pembayaran."
              : "Isi data Anda. Konfirmasi dikirim ke email yang terdaftar."}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <div className="space-y-4">
              {error ? (
                <Alert variant="destructive" aria-live="polite">
                  <AlertTitle>
                    {isQuotaFull
                      ? "Kuota pendaftaran sudah penuh"
                      : "Pendaftaran gagal"}
                  </AlertTitle>
                  <AlertDescription>
                    {isQuotaFull
                      ? "Mohon maaf, seluruh kursi untuk event ini sudah terisi. Silakan hubungi panitia untuk informasi daftar tunggu."
                      : error.message}
                  </AlertDescription>
                </Alert>
              ) : null}

              <FormField
                control={form.control}
                name="attendeeName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nama lengkap</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Nama sesuai identitas"
                        autoComplete="name"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="attendeeEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="nama@instansi.com"
                        autoComplete="email"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Kode tiket dan informasi acara dikirim ke email ini.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="attendeeOrganization"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Instansi</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Nama perusahaan / kampus / komunitas"
                        autoComplete="organization"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>Opsional.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Ticket className="size-4" />
                )}
                {isSubmitting ? "Memproses pendaftaran..." : "Daftar Sekarang"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function TicketSuccess({
  ticket,
  onReset,
}: {
  ticket: RegistrationTicket;
  onReset: () => void;
}) {
  return (
    <Card className="border-emerald-500/30">
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-5 text-emerald-600" />
          <CardTitle>Pendaftaran berhasil</CardTitle>
        </div>
        <CardDescription>
          {TICKET_STATUS_MESSAGES[ticket.status]}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div className="rounded-xl border border-dashed bg-muted/40 p-4 text-center">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Kode Tiket
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.2em]">
            {ticket.registrationCode}
          </p>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Status</span>
            <Badge variant="outline">
              {TICKET_STATUS_LABELS[ticket.status]}
            </Badge>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Nama</span>
            <span className="text-right font-medium">{ticket.attendeeName}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Email</span>
            <span className="text-right font-medium break-all">
              {ticket.attendeeEmail}
            </span>
          </div>
        </div>

        <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
          Simpan kode tiket ini. Panitia akan memindai QR tiket Anda saat
          check-in. Jangan bagikan kode tiket kepada orang lain.
        </p>

        <Button variant="outline" className="w-full" onClick={onReset}>
          Daftarkan peserta lain
        </Button>
      </CardContent>
    </Card>
  );
}
