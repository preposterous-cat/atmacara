"use client";

import { RouteError } from "@/components/dashboard/route-error";

export default function SettingsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError title="Settings tidak dapat dimuat" description="Pengaturan workspace belum dapat diambil. Data Anda tidak berubah." reset={reset} />;
}
