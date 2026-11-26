"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { uploadEventAssetAction } from "@/actions/storage";
import {
  EVENT_ASSET_ALLOWED_MIME_TYPES,
  formatMegabytes,
  maxBytesForAssetKind,
  type EventAssetKind,
} from "@/lib/event-assets";
import { cn } from "@/lib/utils";
import type { EventAssetUpload } from "@/services/storage";

const ALLOWED_MIME_LABEL = "PNG atau JPG";

function isAllowedMimeType(value: string): boolean {
  return (EVENT_ASSET_ALLOWED_MIME_TYPES as readonly string[]).includes(value);
}

/**
 * File picker that uploads to Supabase Storage through a Server Action and
 * reports back only the public URL. Size/type are validated here for instant
 * feedback and again on the server (including magic-byte checks).
 */
export function ImageUploadField({
  tenantId,
  eventId,
  kind,
  value,
  onChange,
  onUploaded,
  disabled,
  name,
  alt,
  aspect = "video",
}: {
  tenantId: string;
  eventId?: string;
  kind: EventAssetKind;
  value: string | null;
  onChange: (url: string | null) => void;
  /** Optional metadata callback (e.g. native image size). */
  onUploaded?: (asset: EventAssetUpload) => void;
  disabled?: boolean;
  name?: string;
  alt: string;
  aspect?: "video" | "wide";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const busy = disabled || uploading;
  const maxBytes = maxBytesForAssetKind(kind);
  const maxBytesLabel = formatMegabytes(maxBytes);

  async function handleFile(file: File) {
    if (file.type && !isAllowedMimeType(file.type)) {
      toast.error("Format gambar harus PNG atau JPG.");
      return;
    }

    if (file.size > maxBytes) {
      toast.error(`Ukuran gambar maksimal ${maxBytesLabel}.`);
      return;
    }

    setUploading(true);

    try {
      const result = await uploadEventAssetAction({
        tenantId,
        eventId: eventId ?? null,
        kind,
        file,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      onChange(result.data.url);
      onUploaded?.(result.data);
      toast.success("Gambar berhasil diunggah.");
    } catch {
      toast.error(
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        name={name}
        accept="image/png,image/jpeg"
        className="sr-only"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void handleFile(file);
        }}
      />

      {value ? (
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-lg border bg-muted",
            aspect === "wide" ? "aspect-[21/9]" : "aspect-video",
          )}
        >
          <Image
            src={value}
            alt={alt}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 640px"
            className="object-cover"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-8 text-center transition-colors",
            "hover:border-primary/50 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60",
            aspect === "wide" ? "min-h-28" : "min-h-36",
          )}
        >
          {uploading ? (
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          ) : (
            <ImagePlus className="size-6 text-muted-foreground" />
          )}
          <span className="text-sm font-medium">
            {uploading ? "Mengunggah gambar..." : "Pilih gambar"}
          </span>
          <span className="text-xs text-muted-foreground">
            {ALLOWED_MIME_LABEL}, maksimal {maxBytesLabel}
          </span>
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-[29px] border border-forest-ink bg-transparent px-3 text-sm font-medium text-forest-ink transition-colors hover:bg-meadow disabled:pointer-events-none disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ImagePlus className="size-4" />
          )}
          {value ? "Ganti gambar" : "Unggah gambar"}
        </button>

        {value ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onChange(null)}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-[29px] px-3 text-sm font-medium text-forest-ink transition-colors hover:bg-meadow disabled:pointer-events-none disabled:opacity-50"
          >
            <Trash2 className="size-4" />
            Hapus
          </button>
        ) : null}
      </div>

      {value ? (
        <p className="break-all font-mono text-xs text-muted-foreground">
          {value}
        </p>
      ) : null}
    </div>
  );
}
