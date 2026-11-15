"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { uploadEventAssetAction } from "@/actions/storage";
import { Button } from "@/components/ui/button";
import {
  EVENT_ASSET_ALLOWED_MIME_TYPES,
  EVENT_ASSET_MAX_BYTES,
  formatMegabytes,
  type EventAssetKind,
} from "@/lib/event-assets";
import { cn } from "@/lib/utils";

const MAX_BYTES_LABEL = formatMegabytes(EVENT_ASSET_MAX_BYTES);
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
  disabled?: boolean;
  name?: string;
  alt: string;
  aspect?: "video" | "wide";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const busy = disabled || uploading;

  async function handleFile(file: File) {
    if (file.type && !isAllowedMimeType(file.type)) {
      toast.error("Format gambar harus PNG atau JPG.");
      return;
    }

    if (file.size > EVENT_ASSET_MAX_BYTES) {
      toast.error(`Ukuran gambar maksimal ${MAX_BYTES_LABEL}.`);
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
            {ALLOWED_MIME_LABEL}, maksimal {MAX_BYTES_LABEL}
          </span>
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ImagePlus className="size-4" />
          )}
          {value ? "Ganti gambar" : "Unggah gambar"}
        </Button>

        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => onChange(null)}
          >
            <Trash2 className="size-4" />
            Hapus
          </Button>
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
