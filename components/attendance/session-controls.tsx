"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CalendarClock, DoorOpen, Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";

import {
  closeSessionAction,
  openSessionAction,
} from "@/actions/attendance";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateTime } from "@/lib/format";
import type { AttendanceSessionMode } from "@/lib/generated/prisma/enums";
import type { AttendanceSessionSummary } from "@/services/attendance";

const MODE_OPTIONS: Array<{
  value: AttendanceSessionMode;
  label: string;
  description: string;
}> = [
  {
    value: "OFFLINE_QR",
    label: "Offline (QR)",
    description: "Peserta hadir di lokasi dan tiketnya dipindai panitia.",
  },
  {
    value: "ONLINE_SELF",
    label: "Online (mandiri)",
    description: "Peserta online menekan tombol Hadir di halaman event.",
  },
  {
    value: "HYBRID",
    label: "Hybrid",
    description: "QR untuk peserta offline sekaligus tombol Hadir online.",
  },
];

const MODE_LABELS: Record<AttendanceSessionMode, string> = {
  OFFLINE_QR: "Offline (QR)",
  ONLINE_SELF: "Online (mandiri)",
  HYBRID: "Hybrid",
};

export function SessionControls({
  eventId,
  canManage,
  activeSession,
  defaultName,
  defaultMode,
  timeZone,
}: {
  eventId: string;
  canManage: boolean;
  activeSession: AttendanceSessionSummary | null;
  defaultName: string;
  defaultMode: AttendanceSessionMode;
  timeZone: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [mode, setMode] = useState<AttendanceSessionMode>(defaultMode);
  const [closesAt, setClosesAt] = useState("");
  const [isOpening, setIsOpening] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  async function handleOpen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isOpening) return;

    setIsOpening(true);

    try {
      const result = await openSessionAction({
        eventId,
        name,
        mode,
        // `datetime-local` has no timezone; convert to an absolute instant so
        // the server does not interpret it in its own timezone.
        closesAt: closesAt ? new Date(closesAt).toISOString() : null,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Sesi absensi dibuka.");
      router.refresh();
    } catch {
      toast.error(
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setIsOpening(false);
    }
  }

  async function handleClose() {
    if (!activeSession || isClosing) return;

    setIsClosing(true);

    try {
      const result = await closeSessionAction({
        sessionId: activeSession.id,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Sesi absensi ditutup.");
      router.refresh();
    } catch {
      toast.error(
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setIsClosing(false);
    }
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <DoorOpen className="size-4" />
            Sesi absensi
          </CardTitle>
          {activeSession ? (
            <Badge variant="secondary">Dibuka</Badge>
          ) : (
            <Badge variant="outline">Tertutup</Badge>
          )}
        </div>
        <CardDescription>
          Sesi menentukan kapan peserta boleh check-in.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {activeSession ? (
          <>
            <div className="space-y-1">
              <p className="text-sm font-medium">{activeSession.name}</p>
              <p className="text-xs text-muted-foreground">
                {MODE_LABELS[activeSession.mode]} · dibuka{" "}
                {formatDateTime(activeSession.opensAt, timeZone)}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarClock className="size-3.5" />
                {activeSession.closesAt
                  ? `Ditutup otomatis ${formatDateTime(activeSession.closesAt, timeZone)}`
                  : "Berlangsung sampai ditutup manual"}
              </p>
            </div>

            {canManage ? (
              <Button
                variant="outline"
                onClick={() => void handleClose()}
                disabled={isClosing}
              >
                {isClosing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <LockKeyhole className="size-4" />
                )}
                Tutup sesi
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Hanya Owner, Admin, atau Organizer yang dapat menutup sesi.
              </p>
            )}
          </>
        ) : canManage ? (
          <form onSubmit={handleOpen} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="session-name">Nama sesi</Label>
              <Input
                id="session-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                placeholder="Contoh: Check-in Hari H"
                disabled={isOpening}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-mode">Mode absensi</Label>
              <Select
                items={MODE_OPTIONS.map(({ value, label }) => ({
                  value,
                  label,
                }))}
                value={mode}
                onValueChange={(value) => {
                  if (value) setMode(value as AttendanceSessionMode);
                }}
              >
                <SelectTrigger id="session-mode" className="w-full">
                  <SelectValue placeholder="Pilih mode" />
                </SelectTrigger>
                <SelectContent>
                  {MODE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {MODE_OPTIONS.find((option) => option.value === mode)
                  ?.description ?? ""}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-closes-at">
                Tutup otomatis (opsional)
              </Label>
              <Input
                id="session-closes-at"
                type="datetime-local"
                value={closesAt}
                onChange={(event) => setClosesAt(event.target.value)}
                disabled={isOpening}
              />
              <p className="text-xs text-muted-foreground">
                Kosongkan untuk menutup sesi secara manual.
              </p>
            </div>

            <Button type="submit" disabled={isOpening || name.trim().length < 2}>
              {isOpening ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <DoorOpen className="size-4" />
              )}
              Buka sesi absensi
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada sesi absensi yang dibuka. Anda tetap dapat memindai tiket;
            kehadiran dicatat tanpa sesi (ad-hoc).
          </p>
        )}
      </CardContent>
    </Card>
  );
}
