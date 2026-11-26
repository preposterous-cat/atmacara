"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";

export function RouteError({
  title = "Halaman tidak dapat dimuat",
  description = "Terjadi masalah saat memuat data. Coba lagi atau kembali ke dashboard.",
  reset,
}: {
  title?: string;
  description?: string;
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[24rem] max-w-xl items-center justify-center px-4">
      <div className="w-full rounded-xl border border-danger/20 bg-paper-white p-8 text-center shadow-paper">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <TriangleAlert className="size-6" />
        </span>
        <h1 className="mt-4 font-heading text-xl font-semibold text-forest-ink">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-lichen-gray">{description}</p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white transition-colors hover:bg-deep-teal focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <RefreshCw className="size-4" />
          Coba lagi
        </button>
      </div>
    </div>
  );
}
