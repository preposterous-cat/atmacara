import {
  Award,
  CheckCircle2,
  ClipboardList,
  LockKeyhole,
} from "lucide-react";

import { CertificateDownloadButton } from "@/components/attendee/certificate-download-button";
import { SurveyForm } from "@/components/attendee/survey-form";
import { formatDateTime } from "@/lib/format";
import type {
  PostEventCertificateView,
  PostEventSurveyView,
  PostEventView,
} from "@/services/post-event";

const SURVEY_REASON_TEXT: Record<
  Exclude<NonNullable<PostEventSurveyView["reason"]>, null>,
  string
> = {
  NOT_CONFIRMED:
    "Kuesioner hanya tersedia untuk peserta dengan pendaftaran terkonfirmasi.",
  NOT_CHECKED_IN:
    "Kuesioner tersedia setelah kehadiran Anda tercatat (check-in).",
  EVENT_NOT_STARTED: "Kuesioner dibuka setelah acara dimulai.",
  SURVEY_NOT_OPEN: "Kuesioner belum dibuka oleh panitia.",
  SURVEY_CLOSED: "Kuesioner sudah ditutup oleh panitia.",
};

const CERTIFICATE_REASON_TEXT: Record<
  Exclude<NonNullable<PostEventCertificateView["reason"]>, null>,
  string
> = {
  DISABLED: "Sertifikat belum diaktifkan oleh panitia.",
  NO_TEMPLATE: "Panitia belum menyiapkan template sertifikat.",
  NOT_CONFIRMED:
    "Sertifikat hanya tersedia untuk peserta dengan pendaftaran terkonfirmasi.",
  NOT_CHECKED_IN:
    "Sertifikat terbuka setelah kehadiran Anda tercatat (check-in).",
  SURVEY_REQUIRED:
    "Isi kuesioner evaluasi terlebih dahulu untuk membuka sertifikat.",
  REVOKED: "Sertifikat ini telah dicabut oleh panitia.",
};

/**
 * Shared "after the event" block. Rendered on the public event page and inside
 * past/ongoing ticket cards; the server has already filtered out events that
 * have not started and attendees without access.
 */
export function PostEventPanel({
  view,
  timeZone,
}: {
  view: PostEventView;
  timeZone: string;
}) {
  const { survey, certificate } = view;

  if (!survey && !certificate.enabled) return null;

  return (
    <section className="space-y-4 rounded-xl border border-line bg-parchment p-5">
      <div className="flex items-center gap-2">
        <Award className="size-4 text-deep-forest" />
        <h3 className="font-heading text-base font-medium text-forest-ink">
          Evaluasi &amp; sertifikat
        </h3>
      </div>

      {survey ? (
        <SurveyBlock
          registrationId={view.registrationId}
          survey={survey}
          timeZone={timeZone}
        />
      ) : null}

      {certificate.enabled ? (
        <CertificateBlock
          registrationId={view.registrationId}
          certificate={certificate}
          timeZone={timeZone}
        />
      ) : null}
    </section>
  );
}

function SurveyBlock({
  registrationId,
  survey,
  timeZone,
}: {
  registrationId: string;
  survey: PostEventSurveyView;
  timeZone: string;
}) {
  return (
    <div className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-2 text-sm font-medium">
        <ClipboardList className="size-4 text-muted-foreground" />
        {survey.title}
      </div>

      {survey.state === "SUBMITTED" ? (
        <div className="flex items-start gap-2 rounded-lg border border-success-border bg-success-soft p-3 text-sm text-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Kuesioner sudah dikirim</p>
            <p className="text-xs opacity-80">
              {survey.submittedAt
                ? formatDateTime(survey.submittedAt, timeZone)
                : "Terima kasih atas partisipasi Anda."}
            </p>
          </div>
        </div>
      ) : null}

      {survey.state === "OPEN" ? (
        <SurveyForm registrationId={registrationId} survey={survey} />
      ) : null}

      {survey.state === "UNAVAILABLE" ? (
        <StatusMessage
          icon={<LockKeyhole className="size-3.5" />}
          text={
            survey.reason
              ? SURVEY_REASON_TEXT[survey.reason]
              : "Kuesioner belum tersedia."
          }
        />
      ) : null}
    </div>
  );
}

function CertificateBlock({
  registrationId,
  certificate,
  timeZone,
}: {
  registrationId: string;
  certificate: PostEventCertificateView;
  timeZone: string;
}) {
  return (
    <div className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Award className="size-4 text-muted-foreground" />
        Sertifikat peserta
      </div>

      {certificate.eligible ? (
        <>
          <p className="text-sm text-muted-foreground">
            Sertifikat digital Anda sudah tersedia. Unduh sebagai berkas PDF.
          </p>
          <CertificateDownloadButton
            registrationId={registrationId}
            className="w-full sm:w-auto"
          />
          {certificate.issuedAt ? (
            <p className="text-xs text-muted-foreground">
              Diterbitkan pada{" "}
              {formatDateTime(certificate.issuedAt, timeZone)}.
            </p>
          ) : null}
        </>
      ) : (
        <StatusMessage
          icon={<LockKeyhole className="size-3.5" />}
          text={
            certificate.reason
              ? CERTIFICATE_REASON_TEXT[certificate.reason]
              : "Sertifikat belum tersedia."
          }
        />
      )}
    </div>
  );
}

function StatusMessage({
  icon,
  text,
}: {
  icon: React.ReactNode;
  text: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span>{text}</span>
    </div>
  );
}
