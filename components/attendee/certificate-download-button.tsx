"use client";

import { useState } from "react";
import type { VariantProps } from "class-variance-authority";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { downloadCertificateAction } from "@/actions/certificate";
import { Button, buttonVariants } from "@/components/ui/button";

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

/**
 * Requests the PDF from a Server Action and triggers a browser download.
 * The PDF is generated on demand, so it always reflects the attendee name and
 * registration code held by the database.
 */
export function CertificateDownloadButton({
  registrationId,
  className,
  variant = "default",
  size = "default",
}: {
  registrationId: string;
  className?: string;
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
}) {
  const [loading, setLoading] = useState(false);

  async function handleDownload() {
    if (loading) return;

    setLoading(true);

    try {
      const result = await downloadCertificateAction({ registrationId });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      const bytes = base64ToBytes(result.data.base64);
      const buffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(buffer).set(bytes);
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = result.data.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      toast.success("Sertifikat berhasil diunduh.");
    } catch {
      toast.error(
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      onClick={() => void handleDownload()}
      disabled={loading}
      variant={variant}
      size={size}
      className={className}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Download className="size-4" />
      )}
      {loading ? "Menyiapkan PDF..." : "Unduh Sertifikat (PDF)"}
    </Button>
  );
}
