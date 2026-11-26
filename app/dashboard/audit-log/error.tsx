"use client";

import { RouteError } from "@/components/dashboard/route-error";

export default function AuditLogError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError title="Audit Log tidak dapat dimuat" description="Riwayat aktivitas belum dapat diambil. Coba lagi beberapa saat lagi." reset={reset} />;
}
