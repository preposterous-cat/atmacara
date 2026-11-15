import Link from "next/link";
import {
  CalendarClock,
  CircleAlert,
  Lock,
  LogIn,
  Ticket,
  Video,
} from "lucide-react";

import { CopyButton } from "@/components/events/copy-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  MEETING_UNLOCK_MINUTES,
  type MeetingAccess,
} from "@/services/meeting-access";

/**
 * Attendee-facing meeting panel. Renders nothing for offline events, and shows
 * an explanatory state instead of the credentials for every hidden reason
 * (`services/meeting-access.ts` is the single source of truth).
 */
export function MeetingAccessPanel({
  access,
  timeZone,
  platformLabel,
  loginHref,
}: {
  access: MeetingAccess;
  timeZone: string;
  platformLabel: string;
  loginHref: string;
}) {
  if (access.reason === "NOT_ONLINE") return null;

  if (access.reason === "AVAILABLE" && access.meetingUrl) {
    return (
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2">
            <Video className="size-4 text-primary" />
            Link meeting
          </CardTitle>
          <CardDescription>
            {platformLabel} · khusus peserta terkonfirmasi.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          <a
            href={access.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants(), "w-full gap-2")}
          >
            <Video className="size-4" />
            Gabung meeting
          </a>

          {access.meetingPassword ? (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Password meeting</p>
              <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2">
                <code className="truncate font-mono text-sm">
                  {access.meetingPassword}
                </code>
                <CopyButton value={access.meetingPassword} />
              </div>
            </div>
          ) : null}

          <p className="break-all text-xs text-muted-foreground">
            {access.meetingUrl}
          </p>
        </CardContent>
      </Card>
    );
  }

  switch (access.reason) {
    case "LOGIN_REQUIRED":
      return (
        <MeetingNotice
          icon={<LogIn className="size-4" />}
          title="Masuk untuk melihat link meeting"
          description="Link dan password meeting hanya dapat dibuka oleh peserta yang sudah masuk dan terdaftar."
        >
          <Link
            href={loginHref}
            className={cn(buttonVariants({ variant: "outline" }), "w-full")}
          >
            Masuk ke akun saya
          </Link>
        </MeetingNotice>
      );

    case "REGISTRATION_REQUIRED":
      return (
        <MeetingNotice
          icon={<Ticket className="size-4" />}
          title="Khusus peserta terdaftar"
          description="Akun Anda belum terdaftar pada event ini. Selesaikan pendaftaran terlebih dahulu untuk membuka link meeting."
        />
      );

    case "REGISTRATION_PENDING":
      return (
        <MeetingNotice
          icon={<CalendarClock className="size-4" />}
          title="Pendaftaran belum dikonfirmasi"
          description={
            access.registrationStatus === "PENDING_PAYMENT"
              ? "Selesaikan pembayaran tiket Anda. Link meeting terbuka setelah pendaftaran berstatus terkonfirmasi."
              : access.registrationStatus === "PENDING_APPROVAL"
                ? "Pendaftaran Anda masih ditinjau panitia. Link meeting terbuka setelah disetujui."
                : access.registrationStatus === "WAITLISTED"
                  ? "Anda masih berada di daftar tunggu. Link meeting terbuka bila kursi tersedia dan pendaftaran dikonfirmasi."
                  : "Status pendaftaran Anda tidak aktif. Hubungi panitia untuk informasi lebih lanjut."
          }
        />
      );

    case "TOO_EARLY":
      return (
        <MeetingNotice
          icon={<CalendarClock className="size-4" />}
          title="Link meeting belum dibuka"
          description={`Link dan password akan otomatis muncul ${MEETING_UNLOCK_MINUTES} menit sebelum acara dimulai${
            access.availableAt
              ? `, yaitu ${formatDateTime(access.availableAt, timeZone)}`
              : ""
          }.`}
        />
      );

    case "EVENT_ENDED":
      return (
        <MeetingNotice
          icon={<CircleAlert className="size-4" />}
          title="Acara telah berakhir"
          description="Link meeting untuk acara ini sudah tidak ditampilkan."
        />
      );

    case "NO_MEETING_URL":
    default:
      return (
        <MeetingNotice
          icon={<Lock className="size-4" />}
          title="Link meeting belum tersedia"
          description="Panitia belum menambahkan tautan meeting untuk event ini. Silakan periksa kembali atau hubungi penyelenggara."
        />
      );
  }
}

function MeetingNotice({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <Alert>
      {icon}
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{description}</AlertDescription>
      {children ? <div className="col-span-2 mt-3">{children}</div> : null}
    </Alert>
  );
}
