"use client";

import { RouteError } from "@/components/dashboard/route-error";

export default function CheckInError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError title="Check-in tidak dapat dimuat" description="Sesi attendance belum dapat dibuka. Coba lagi atau kembali ke detail event." reset={reset} />;
}
