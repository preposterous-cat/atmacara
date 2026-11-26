"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Download, Loader2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { registerForEventAction } from "@/actions/registration";
import { createPaymentAction } from "@/actions/payment";
import { uploadPaymentProofAction } from "@/actions/payment-proof";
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
import { TicketQr } from "@/components/attendee/ticket-qr";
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
  attendeePhone: z.string().trim().min(7, "Nomor HP minimal 7 karakter.").max(32, "Nomor HP maksimal 32 karakter.").regex(/^[+\d][\d\s().-]*$/, "Format nomor HP tidak valid."),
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
    "Pendaftaran diterima. Panitia akan meninjau sebelum konfirmasi.",
  PENDING_PAYMENT:
    "Pendaftaran diterima. Hubungi panitia untuk menyelesaikan pembayaran.",
  WAITLISTED: "Pendaftaran Anda berada di daftar tunggu event ini.",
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
  paymentInfo,
}: {
  eventId: string;
  requiresApproval: boolean;
  isPaid: boolean;
  paymentInfo: {
    method: "GATEWAY" | "BANK_TRANSFER" | "QRIS" | "BANK_AND_QRIS";
    bankName: string | null;
    bankAccountNumber: string | null;
    bankAccountName: string | null;
    instructions: string | null;
    qrisImageUrl: string | null;
  };
}) {
  const [ticket, setTicket] = useState<RegistrationTicket | null>(null);
  const [error, setError] = useState<{ message: string; code?: string } | null>(
    null,
  );
  const router = useRouter();

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      attendeeName: "",
      attendeeEmail: "",
      attendeePhone: "",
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
        attendeePhone: values.attendeePhone,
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
      // Refresh the server-rendered quota/registration panel so it no longer
      // shows the pre-registration count while the ticket card is visible.
      router.refresh();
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
        paymentInfo={{ method: paymentInfo.method, bankName: paymentInfo.bankName, bankAccountNumber: paymentInfo.bankAccountNumber, bankAccountName: paymentInfo.bankAccountName, instructions: paymentInfo.instructions, qrisImageUrl: paymentInfo.qrisImageUrl }}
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
              ? "Event ini berbayar. Setelah mendaftar, status pembayaran menunggu konfirmasi panitia."
              : "Isi data Anda. Kode tiket langsung terbit setelah pendaftaran."}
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
                      ? "Mohon maaf, seluruh kursi untuk event ini sudah terisi. Silakan coba event lain di direktori."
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
                      Dipakai panitia untuk mencocokkan pendaftaran Anda.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="attendeePhone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nomor HP</FormLabel>
                    <FormControl>
                      <Input type="tel" placeholder="08xx atau +62xx" autoComplete="tel" {...field} />
                    </FormControl>
                    <FormDescription>Digunakan untuk membantu pemulihan tiket bersama email pendaftaran.</FormDescription>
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
                {isSubmitting ? "Memproses pendaftaran..." : "Daftar sekarang"}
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
  paymentInfo,
}: {
  ticket: RegistrationTicket;
  onReset: () => void;
  paymentInfo: { method: string; bankName: string | null; bankAccountNumber: string | null; bankAccountName: string | null; instructions: string | null; qrisImageUrl: string | null };
}) {
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofSubmitted, setProofSubmitted] = useState(false);

  async function submitProof() {
    if (!proofFile) return;
    setProofBusy(true);
    try {
      const result = await uploadPaymentProofAction({ registrationId: ticket.id, qrToken: ticket.qrToken, file: proofFile });
      if (!result.success) toast.error(result.error);
      else { setProofSubmitted(true); toast.success("Bukti pembayaran terkirim untuk diverifikasi panitia."); }
    } finally {
      setProofBusy(false);
    }
  }
  function downloadTicket() {
    const svg = document.querySelector<SVGSVGElement>("[data-ticket-qr]");
    if (!svg) return;
    const image = document.createElement("img");
    const source = new XMLSerializer().serializeToString(svg);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      const link = document.createElement("a");
      link.download = `tiket-${ticket.registrationCode}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  }

  return (
    <Card className="border-deep-forest/25">
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-5 text-deep-forest" />
          <CardTitle>Pendaftaran berhasil</CardTitle>
        </div>
        <CardDescription>
          {TICKET_STATUS_MESSAGES[ticket.status]}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        {ticket.status === "PENDING_PAYMENT" && paymentInfo.method === "GATEWAY" ? <Button type="button" className="w-full" onClick={async () => {
          const result = await createPaymentAction({ registrationId: ticket.id, qrToken: ticket.qrToken });
          if (result.success) window.location.assign(result.data.redirectUrl);
          else toast.error(result.error);
        }}>Lanjutkan pembayaran</Button> : null}
        {ticket.status === "PENDING_PAYMENT" && paymentInfo.method !== "GATEWAY" ? (
          <div className="space-y-3 rounded-lg border bg-muted/40 p-4 text-sm">
            <p className="font-medium">Instruksi pembayaran manual</p>
            {paymentInfo.method === "BANK_TRANSFER" || paymentInfo.method === "BANK_AND_QRIS" ? <p>{paymentInfo.bankName} · {paymentInfo.bankAccountNumber} · a.n. {paymentInfo.bankAccountName}</p> : null}
            {paymentInfo.method === "QRIS" || paymentInfo.method === "BANK_AND_QRIS" ? paymentInfo.qrisImageUrl ? <Image src={paymentInfo.qrisImageUrl} alt="QRIS pembayaran" width={320} height={320} unoptimized className="mx-auto max-h-64 w-auto rounded-md" /> : null : null}
            {paymentInfo.instructions ? <p>{paymentInfo.instructions}</p> : null}
            <p>Setelah membayar, unggah bukti di sini. Panitia memverifikasi sebelum tiket dikonfirmasi. Jika bukti ditolak atau halaman ditutup, gunakan pemulihan tiket melalui email.</p>
            <label className="block space-y-2"><span className="font-medium">Bukti transfer (PNG/JPG, maks. 5 MB)</span><input type="file" accept="image/png,image/jpeg" onChange={(event) => setProofFile(event.target.files?.[0] ?? null)} /></label>
            <Button type="button" className="w-full" disabled={!proofFile || proofBusy || proofSubmitted} onClick={submitProof}>{proofBusy ? "Mengirim bukti..." : proofSubmitted ? "Bukti menunggu verifikasi" : "Kirim bukti pembayaran"}</Button>
          </div>
        ) : null}
        {ticket.status === "CONFIRMED" ? <div className="mx-auto w-full max-w-56">
          <TicketQr value={ticket.qrToken} label={`QR tiket ${ticket.registrationCode}`} />
        </div> : null}
        <div className="rounded-xl border border-dashed bg-muted/40 p-4 text-center">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Kode tiket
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
          Simpan atau ambil tangkapan layar halaman ini sekarang. QR dan kode
          tiket diperlukan saat check-in. Tautan pemulihan melalui email belum
          tersedia; jangan bagikan QR atau kode tiket kepada orang lain.
        </p>

        {ticket.status === "CONFIRMED" ? <Button type="button" variant="outline" className="w-full" onClick={downloadTicket}>
          <Download className="size-4" />
          Unduh QR tiket
        </Button> : null}

        <Button variant="outline" className="w-full" onClick={onReset}>
          Daftarkan peserta lain
        </Button>
      </CardContent>
    </Card>
  );
}
