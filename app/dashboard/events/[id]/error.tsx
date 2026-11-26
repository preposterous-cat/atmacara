"use client";

import { RouteError } from "@/components/dashboard/route-error";

export default function EventError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError title="Detail event tidak dapat dimuat" description="Data event sedang tidak tersedia atau terjadi gangguan sementara." reset={reset} />;
}
