"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { exportFinanceReportAction } from "@/actions/finance";

export function FinanceReportExport({ eventId, from, to }: { eventId: string; from: string; to: string }) {
  const [loading, setLoading] = useState(false);

  async function download() {
    setLoading(true);
    try {
      const result = await exportFinanceReportAction({ eventId, from, to });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      const blob = new Blob([result.data.content], { type: result.data.mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.data.filename;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      toast.success(`Laporan ${result.data.rowCount} event diunduh (${result.data.currency}).`);
    } catch {
      toast.error("Laporan belum dapat diunduh. Periksa koneksi lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return <button type="button" onClick={download} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal disabled:opacity-60">{loading ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}{loading ? "Menyusun laporan..." : "Unduh CSV"}</button>;
}
