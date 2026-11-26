import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import {
  Award,
  ChevronLeft,
  CircleAlert,
  CircleCheck,
  Download,
  Users,
} from "lucide-react";

import { getCertificateSetupAction } from "@/actions/certificate";
import {
  getSurveyManagerAction,
  getSurveyRecapAction,
} from "@/actions/survey";
import { CertificateTemplateEditor } from "@/components/certificate/certificate-template-editor";
import { SurveyManager } from "@/components/survey/survey-manager";
import { SurveyRecapPanel } from "@/components/survey/survey-recap";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireDashboardViewer } from "@/lib/auth/access";
import { cn } from "@/lib/utils";
import type { SurveyManagerData } from "@/services/survey";

export const metadata: Metadata = {
  title: "Sertifikat & Survei",
};

export default function CertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Suspense fallback={<CertificatePageSkeleton />}>
        <CertificatePageSection params={params} />
      </Suspense>
    </div>
  );
}

async function CertificatePageSection({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connection();

  await requireDashboardViewer();

  const [setupResult, managerResult, recapResult] = await Promise.all([
    getCertificateSetupAction({ eventId: id }),
    getSurveyManagerAction({ eventId: id }),
    getSurveyRecapAction({ eventId: id }),
  ]);

  if (!setupResult.success) {
    return (
      <div className="space-y-4">
        <BackLink href={`/dashboard/events/${id}`} />
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Sertifikat tidak dapat dibuka</AlertTitle>
          <AlertDescription>{setupResult.error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const setup = setupResult.data;
  const manager: SurveyManagerData | null = managerResult.success
    ? managerResult.data
    : null;
  const recap = recapResult.success ? recapResult.data : null;

  return (
    <div className="space-y-6">
      <BackLink href={`/dashboard/events/${setup.event.id}`} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Sertifikat &amp; survei
            </h1>
            <Badge variant={setup.event.certificateEnabled ? "default" : "outline"}>
              {setup.event.certificateEnabled
                ? "Sertifikat aktif"
                : "Sertifikat nonaktif"}
            </Badge>
            <Badge variant="outline">
              {setup.template ? "Template siap" : "Belum ada template"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {setup.event.title}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={<Users className="size-4" />}
          label="Peserta terkonfirmasi"
          value={setup.stats.confirmed}
        />
        <StatCard
          icon={<CircleCheck className="size-4" />}
          label="Sudah check-in"
          value={setup.stats.checkedIn}
        />
        <StatCard
          icon={<Download className="size-4" />}
          label="Sertifikat terbit"
          value={setup.stats.issued}
        />
      </div>

      {!managerResult.success ? (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Kuesioner tidak dapat dimuat</AlertTitle>
          <AlertDescription>{managerResult.error}</AlertDescription>
        </Alert>
      ) : null}

      {!recapResult.success ? (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Rekap kuesioner tidak dapat dimuat</AlertTitle>
          <AlertDescription>{recapResult.error}</AlertDescription>
        </Alert>
      ) : null}

      <CertificateTemplateEditor
        eventId={setup.event.id}
        tenantId={setup.event.tenantId}
        timeZone={setup.event.timezone}
        initialTemplate={setup.template}
        initialEnabled={setup.event.certificateEnabled}
      />

      {manager ? <SurveyManager initial={manager} /> : null}

      <SurveyRecapPanel recap={recap} timeZone={setup.event.timezone} />

      <Card size="sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="size-4 text-primary" />
            Alur sertifikat
          </CardTitle>
          <CardDescription>
            Sertifikat hanya dapat diunduh peserta yang memenuhi seluruh syarat
            berikut.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>1. Pendaftaran berstatus terkonfirmasi (CONFIRMED).</p>
          <p>2. Kehadiran tercatat melalui check-in.</p>
          <p>
            3. Kuesioner yang ditandai “wajib untuk sertifikat” sudah dikirim.
          </p>
          <p>
            4. Sertifikat diaktifkan dan template latar sudah disimpan pada
            halaman ini.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function BackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "-ml-2 text-muted-foreground",
      )}
    >
      <ChevronLeft className="size-4" />
      Kembali ke detail event
    </Link>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: number;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription className="flex items-center gap-2">
          {icon}
          {label}
        </CardDescription>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function CertificatePageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
