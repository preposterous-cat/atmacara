"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { exportEventAttendeesAction } from "@/actions/reports";
import { Button } from "@/components/ui/button";

/**
 * Downloads the SPJ attendee/attendance recap as a CSV file.
 *
 * The Server Action returns the CSV text; the browser converts it to a Blob so
 * the file is saved locally without a server-side temp file or a public URL.
 */
export function ExportAttendeesButton({ eventId }: { eventId: string }) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);

    try {
      const result = await exportEventAttendeesAction({ eventId });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      const blob = new Blob([result.data.content], {
        type: result.data.mimeType,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = result.data.filename;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      // Give the browser a tick to start the download before releasing memory.
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);

      toast.success(
        `Laporan SPJ diunduh (${result.data.rowCount} peserta, ${result.data.totals.attended} hadir).`,
      );
    } catch {
      toast.error(
        "Tidak dapat membuat laporan. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleExport}
      disabled={isExporting}
    >
      {isExporting ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Download className="size-4" />
      )}
      {isExporting ? "Menyusun..." : "Ekspor SPJ (CSV)"}
    </Button>
  );
}
