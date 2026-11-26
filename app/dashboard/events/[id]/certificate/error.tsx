"use client";

import { RouteError } from "@/components/dashboard/route-error";

export default function CertificateError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError title="Sertifikat tidak dapat dimuat" description="Pengaturan sertifikat belum dapat diambil. Coba lagi beberapa saat lagi." reset={reset} />;
}
