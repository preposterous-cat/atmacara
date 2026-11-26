"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Loader2,
  LogIn,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import { selfCheckInAction } from "@/actions/attendance";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SelfCheckInState } from "@/services/attendance";

/**
 * Attendee-facing self check-in for ONLINE/HYBRID events. Rendered only while
 * the organizer has an open self-service attendance session.
 */
export function SelfCheckInPanel({
  eventId,
  state,
  loginHref,
  timeZone,
}: {
  eventId: string;
  state: SelfCheckInState;
  loginHref: string;
  timeZone: string;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkedInAt, setCheckedInAt] = useState(state.checkedInAt);
  const [error, setError] = useState<string | null>(null);

  const isCheckedIn = Boolean(checkedInAt) || state.alreadyCheckedIn;

  async function handleCheckIn() {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await selfCheckInAction({ eventId });

      if (!result.success) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      setCheckedInAt(result.data.checkedInAt);
      toast.success("Kehadiran Anda berhasil dikonfirmasi.");
      router.refresh();
    } catch {
      const message =
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="border-deep-forest/25">
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <UserCheck className="size-4" />
          Absensi peserta
        </CardTitle>
        <CardDescription>
          {state.sessionName
            ? `Sesi "${state.sessionName}" sedang dibuka.`
            : "Konfirmasi kehadiran Anda untuk event ini."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {isCheckedIn ? (
          <Alert>
            <CheckCircle2 className="size-4 text-deep-forest" />
            <AlertTitle>Kehadiran tercatat</AlertTitle>
            <AlertDescription>
              {checkedInAt
                ? `Anda tercatat hadir pada ${formatDateTime(checkedInAt, timeZone)}.`
                : "Anda sudah tercatat hadir pada event ini."}
            </AlertDescription>
          </Alert>
        ) : state.requiresLogin ? (
          <>
            <p className="text-sm text-muted-foreground">
              Masuk dengan akun yang Anda gunakan saat mendaftar untuk
              mengonfirmasi kehadiran.
            </p>
            <Link
              href={loginHref}
              className={cn(buttonVariants({ variant: "default" }), "w-full")}
            >
              <LogIn className="size-4" />
              Masuk untuk konfirmasi kehadiran
            </Link>
          </>
        ) : !state.registered ? (
          <Alert>
            <CircleAlert className="size-4" />
            <AlertTitle>Belum terdaftar</AlertTitle>
            <AlertDescription>
              Akun ini belum memiliki pendaftaran terkonfirmasi untuk event.
              Daftar terlebih dahulu menggunakan email yang sama.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Tekan tombol di bawah saat Anda benar-benar mengikuti acara. Waktu
              konfirmasi akan dicatat sebagai bukti kehadiran.
            </p>
            <Button
              onClick={() => void handleCheckIn()}
              disabled={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UserCheck className="size-4" />
              )}
              {isSubmitting
                ? "Mengonfirmasi kehadiran…"
                : "Konfirmasi Kehadiran (Hadir)"}
            </Button>
          </>
        )}

        {error ? (
          <Alert variant="destructive">
            <CircleAlert className="size-4" />
            <AlertTitle>Gagal konfirmasi</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
