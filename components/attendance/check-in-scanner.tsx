"use client";

import type { Html5Qrcode } from "html5-qrcode";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  CircleAlert,
  Loader2,
  QrCode,
  ScanLine,
  Users,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { scanTicketAction } from "@/actions/attendance";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatNumber } from "@/lib/format";
import type {
  AttendanceTotals,
  CheckInRecord,
} from "@/services/attendance";

/**
 * html5-qrcode needs a stable DOM id. There is exactly one scanner per page, so
 * a constant id is safe and avoids React `useId` characters that break the
 * library's internal `getElementById` lookups.
 */
const READER_ELEMENT_ID = "atmacara-qr-reader";
const FEED_LIMIT = 25;
/** Ignore the same QR re-decoded by the camera within this window. */
const CAMERA_DEDUPE_MS = 8_000;

type CameraState = "idle" | "starting" | "running" | "error";

type ScanOutcome =
  | { kind: "success"; record: CheckInRecord; duplicate: boolean }
  | { kind: "error"; message: string; code: string };

const METHOD_LABELS: Record<CheckInRecord["method"], string> = {
  QR_SCAN: "Pindai QR",
  SELF_CHECK_IN: "Absensi mandiri",
  MANUAL: "Input manual",
  IMPORT: "Impor",
};

const STATUS_LABELS: Record<CheckInRecord["status"], string> = {
  PRESENT: "Hadir",
  LATE: "Terlambat",
};

function formatTime(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeStyle: "short",
      timeZone,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function newClientEventId(): string | undefined {
  try {
    return globalThis.crypto?.randomUUID?.();
  } catch {
    return undefined;
  }
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Vibration is a progressive enhancement only.
  }
}

export function CheckInScanner({
  eventId,
  sessionId,
  timeZone,
  initialTotals,
  initialRecent,
}: {
  eventId: string;
  /** Active session id, or null for ad-hoc check-in without a session. */
  sessionId: string | null;
  timeZone: string;
  initialTotals: AttendanceTotals;
  initialRecent: CheckInRecord[];
}) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);
  const lastCameraScanRef = useRef<{ token: string; at: number } | null>(null);

  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [totals, setTotals] = useState<AttendanceTotals>(initialTotals);
  const [feed, setFeed] = useState<CheckInRecord[]>(initialRecent);

  // Always stop the camera when the page unmounts or the user navigates away.
  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (!scanner) return;
      scanner
        .stop()
        .catch(() => undefined)
        .finally(() => {
          try {
            scanner.clear();
          } catch {
            // Element already unmounted.
          }
        });
    };
  }, []);

  async function recordScan(
    rawToken: string,
    source: "camera" | "manual",
  ): Promise<void> {
    const token = rawToken.trim();
    if (!token || processingRef.current) return;

    if (source === "camera") {
      const last = lastCameraScanRef.current;
      const now = Date.now();
      if (last && last.token === token && now - last.at < CAMERA_DEDUPE_MS) {
        return;
      }
      lastCameraScanRef.current = { token, at: now };
    }

    processingRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await scanTicketAction({
        eventId,
        qrToken: token,
        sessionId,
        clientEventId: newClientEventId(),
        method: source === "manual" ? "MANUAL" : "QR_SCAN",
      });

      if (!result.success) {
        setOutcome({
          kind: "error",
          message: result.error,
          code: result.code,
        });
        toast.error(result.error);
        vibrate([80, 60, 80]);
        return;
      }

      const record = result.data;
      setTotals(result.data.totals);
      setFeed((previous) => [
        record,
        ...previous.filter((item) => item.attendanceId !== record.attendanceId),
      ].slice(0, FEED_LIMIT));
      setOutcome({
        kind: "success",
        record,
        duplicate: result.data.alreadyCheckedIn,
      });
      vibrate(120);

      if (source === "manual") {
        setManualToken("");
      } else {
        // Keep suppressing the same QR while it stays in front of the camera.
        lastCameraScanRef.current = { token, at: Date.now() };
      }
    } catch {
      setOutcome({
        kind: "error",
        message:
          "Tidak dapat menghubungi server. Periksa koneksi lalu pindai ulang.",
        code: "INTERNAL",
      });
    } finally {
      processingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function startCamera(): Promise<void> {
    if (cameraState === "starting" || cameraState === "running") return;

    setCameraState("starting");
    setCameraError(null);

    let scanner: Html5Qrcode | null = null;

    try {
      const { Html5Qrcode: Scanner } = await import("html5-qrcode");
      scanner = new Scanner(READER_ELEMENT_ID, { verbose: false });
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 240, height: 240 },
          aspectRatio: 1,
        },
        (decodedText) => {
          void recordScan(decodedText, "camera");
        },
        () => {
          // Per-frame decode misses are expected; ignore them.
        },
      );

      setCameraState("running");
    } catch {
      scannerRef.current = null;

      // A failed `start()` can leave the library's DOM/instances behind.
      // Clear them so the user can retry after granting permission.
      if (scanner) {
        try {
          await scanner.stop();
        } catch {
          // Not started.
        }
        try {
          scanner.clear();
        } catch {
          // Element already cleaned up.
        }
      }

      setCameraState("error");
      setCameraError(
        "Kamera tidak dapat diakses. Berikan izin kamera pada browser atau gunakan input kode manual di bawah.",
      );
    }
  }

  async function stopCamera(): Promise<void> {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setCameraState("idle");

    if (!scanner) return;

    try {
      await scanner.stop();
      scanner.clear();
    } catch {
      // Camera already stopped or permission revoked mid-flight.
    }
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void recordScan(manualToken, "manual");
  }

  const remaining = Math.max(0, totals.registered - totals.checkedIn);
  const percentage =
    totals.registered === 0
      ? 0
      : Math.min(100, Math.round((totals.checkedIn / totals.registered) * 100));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ScanLine className="size-4" />
                Pemindai tiket
              </CardTitle>
              <CardDescription>
                Arahkan kamera ke QR tiket peserta, atau ketik kode tiket
                manual.
              </CardDescription>
            </div>
            {sessionId ? (
              <Badge variant="secondary">Sesi aktif</Badge>
            ) : (
              <Badge variant="outline">Tanpa sesi</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              label="Terdaftar"
              value={formatNumber(totals.registered)}
              icon={<Users className="size-4" />}
            />
            <StatTile
              label="Sudah hadir"
              value={formatNumber(totals.checkedIn)}
              icon={<CheckCircle2 className="size-4" />}
              tone="success"
            />
            <StatTile
              label="Belum hadir"
              value={formatNumber(remaining)}
              icon={<CircleAlert className="size-4" />}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Progres kehadiran</span>
              <span>{percentage}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div
              id={READER_ELEMENT_ID}
              className={
                cameraState === "running" || cameraState === "starting"
                  ? "mx-auto w-full max-w-sm overflow-hidden rounded-xl border bg-black"
                  : "hidden"
              }
            />

            <div className="flex flex-wrap items-center gap-2">
              {cameraState === "running" ? (
                <Button variant="outline" onClick={() => void stopCamera()}>
                  <CameraOff className="size-4" />
                  Hentikan kamera
                </Button>
              ) : (
                <Button
                  onClick={() => void startCamera()}
                  disabled={cameraState === "starting"}
                >
                  {cameraState === "starting" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Camera className="size-4" />
                  )}
                  {cameraState === "starting"
                    ? "Membuka kamera…"
                    : "Mulai kamera"}
                </Button>
              )}
              {cameraState === "running" ? (
                <span className="text-xs text-muted-foreground">
                  Kamera aktif — pindai berulang otomatis diabaikan.
                </span>
              ) : null}
            </div>

            {cameraError ? (
              <Alert>
                <CameraOff className="size-4" />
                <AlertTitle>Kamera tidak tersedia</AlertTitle>
                <AlertDescription>{cameraError}</AlertDescription>
              </Alert>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase">
              <span className="h-px flex-1 bg-border" />
              atau input manual
              <span className="h-px flex-1 bg-border" />
            </div>

            <form
              onSubmit={handleManualSubmit}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="manual-ticket">Kode tiket / QR token</Label>
                <Input
                  id="manual-ticket"
                  name="ticket"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Contoh: EVT-9A2KF"
                  value={manualToken}
                  onChange={(event) => setManualToken(event.target.value)}
                  disabled={isSubmitting}
                />
              </div>
              <Button
                type="submit"
                disabled={isSubmitting || manualToken.trim().length === 0}
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <QrCode className="size-4" />
                )}
                Check-in
              </Button>
            </form>

            {!sessionId ? (
              <p className="text-xs text-muted-foreground">
                Belum ada sesi absensi yang dibuka. Check-in tetap dicatat
                sebagai kehadiran tanpa sesi (ad-hoc).
              </p>
            ) : null}
          </div>

          {outcome ? <ScanOutcomeCard outcome={outcome} timeZone={timeZone} /> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-4" />
            Check-in terbaru
          </CardTitle>
          <CardDescription>
            Umpan langsung peserta yang baru saja tercatat hadir.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          {feed.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada peserta yang check-in.
            </p>
          ) : (
            <ul className="divide-y">
              {feed.map((entry) => (
                <li
                  key={entry.attendanceId || `${entry.registrationId}-${entry.checkedInAt}`}
                  className="flex items-center gap-3 py-3"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                    {initials(entry.attendeeName) || "?"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {entry.attendeeName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {entry.attendeeOrganization || entry.attendeeEmail}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs">{entry.registrationCode}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatTime(entry.checkedInAt, timeZone)} ·{" "}
                      {METHOD_LABELS[entry.method] ?? entry.method}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  icon: ReactNode;
  tone?: "default" | "success";
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </div>
      <p
        className={
          tone === "success"
            ? "mt-1 font-heading text-xl font-medium text-deep-forest"
            : "mt-1 font-heading text-xl font-semibold"
        }
      >
        {value}
      </p>
    </div>
  );
}

function ScanOutcomeCard({
  outcome,
  timeZone,
}: {
  outcome: ScanOutcome;
  timeZone: string;
}) {
  if (outcome.kind === "error") {
    return (
      <Alert variant="destructive">
        <CircleAlert className="size-4" />
        <AlertTitle>Tiket tidak dapat diproses</AlertTitle>
        <AlertDescription>
          <p>{outcome.message}</p>
          <p className="mt-1 font-mono text-[0.7rem] opacity-70">
            {outcome.code}
          </p>
        </AlertDescription>
      </Alert>
    );
  }

  const { record, duplicate } = outcome;

  return (
    <Alert>
      <CheckCircle2 className="size-4 text-deep-forest" />
      <AlertTitle>
        {duplicate ? "Peserta sudah tercatat hadir" : "Check-in berhasil"}
      </AlertTitle>
      <AlertDescription>
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            {record.attendeeName}
          </p>
          {record.attendeeOrganization ? (
            <p className="text-xs">{record.attendeeOrganization}</p>
          ) : null}
          <p className="text-xs">
            <span className="font-mono">{record.registrationCode}</span> ·{" "}
            {METHOD_LABELS[record.method] ?? record.method} ·{" "}
            {STATUS_LABELS[record.status] ?? record.status} ·{" "}
            {formatTime(record.checkedInAt, timeZone)}
          </p>
        </div>
      </AlertDescription>
    </Alert>
  );
}
