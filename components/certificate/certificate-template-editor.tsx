"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { saveCertificateTemplateAction } from "@/actions/certificate";
import { ImageUploadField } from "@/components/events/image-upload-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  CERTIFICATE_FIELD_KEYS,
  CERTIFICATE_FIELD_LABELS,
  defaultCertificateFields,
  isCertificateHexColor,
  type CertificateFieldKey,
  type CertificateFieldsConfig,
  type CertificateTextAlign,
} from "@/lib/certificate";
import type { CertificateSetupData } from "@/services/certificate";

const ALIGN_OPTIONS: Array<{ value: CertificateTextAlign; label: string }> = [
  { value: "left", label: "Kiri" },
  { value: "center", label: "Tengah" },
  { value: "right", label: "Kanan" },
];

function scaleFields(
  fields: CertificateFieldsConfig,
  width: number,
  height: number,
): CertificateFieldsConfig {
  const scaleX = width / fields.canvas.width;
  const scaleY = height / fields.canvas.height;
  const scaleFont = Math.min(scaleX, scaleY);
  const scale = (value: number) => Math.max(0, Math.round(value));

  return {
    canvas: { width, height },
    fields: {
      fullName: {
        ...fields.fields.fullName,
        x: scale(fields.fields.fullName.x * scaleX),
        y: scale(fields.fields.fullName.y * scaleY),
        fontSize: Math.max(6, scale(fields.fields.fullName.fontSize * scaleFont)),
        maxWidth: scale(fields.fields.fullName.maxWidth * scaleX),
      },
      registrationCode: {
        ...fields.fields.registrationCode,
        x: scale(fields.fields.registrationCode.x * scaleX),
        y: scale(fields.fields.registrationCode.y * scaleY),
        fontSize: Math.max(
          6,
          scale(fields.fields.registrationCode.fontSize * scaleFont),
        ),
        maxWidth: scale(fields.fields.registrationCode.maxWidth * scaleX),
      },
      issuedDate: {
        ...fields.fields.issuedDate,
        x: scale(fields.fields.issuedDate.x * scaleX),
        y: scale(fields.fields.issuedDate.y * scaleY),
        fontSize: Math.max(
          6,
          scale(fields.fields.issuedDate.fontSize * scaleFont),
        ),
        maxWidth: scale(fields.fields.issuedDate.maxWidth * scaleX),
      },
    },
  };
}

function sampleDate(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "long",
      timeZone,
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString("id-ID");
  }
}

/** `<input type="color">` only accepts 7-character hex values. */
function colorInputValue(value: string): string {
  if (!isCertificateHexColor(value)) return "#111827";

  const hex = value.replace(/^#/, "");

  if (hex.length === 3) {
    return `#${hex
      .split("")
      .map((part) => part + part)
      .join("")}`;
  }

  return `#${hex.slice(0, 6)}`;
}

export function CertificateTemplateEditor({
  eventId,
  tenantId,
  timeZone,
  initialTemplate,
  initialEnabled,
}: {
  eventId: string;
  tenantId: string;
  timeZone: string;
  initialTemplate: CertificateSetupData["template"];
  initialEnabled: boolean;
}) {
  const router = useRouter();
  const [backgroundUrl, setBackgroundUrl] = useState(
    initialTemplate?.backgroundUrl ?? null,
  );
  const [dimensions, setDimensions] = useState(() => ({
    width: initialTemplate?.backgroundWidth ?? 2000,
    height: initialTemplate?.backgroundHeight ?? 1414,
  }));
  const [fields, setFields] = useState<CertificateFieldsConfig>(() =>
    initialTemplate
      ? initialTemplate.fields
      : defaultCertificateFields(2000, 1414),
  );
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);

  function updateField(
    key: CertificateFieldKey,
    patch: Partial<CertificateFieldsConfig["fields"][CertificateFieldKey]>,
  ) {
    setFields((previous) => ({
      ...previous,
      fields: {
        ...previous.fields,
        [key]: { ...previous.fields[key], ...patch },
      },
    }));
  }

  async function handleSave() {
    if (saving) return;

    if (!backgroundUrl) {
      toast.error("Unggah gambar latar sertifikat terlebih dahulu.");
      return;
    }

    setSaving(true);

    try {
      const result = await saveCertificateTemplateAction({
        eventId,
        backgroundUrl,
        backgroundWidth: dimensions.width,
        backgroundHeight: dimensions.height,
        orientation: dimensions.width >= dimensions.height ? "LANDSCAPE" : "PORTRAIT",
        fields: {
          canvas: dimensions,
          fields: fields.fields,
        },
        enabled,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Template sertifikat berhasil disimpan.");
      router.refresh();
    } catch {
      toast.error(
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  }

  const samples: Record<CertificateFieldKey, string> = {
    fullName: "Nama Peserta Contoh",
    registrationCode: "REG-ABC123",
    issuedDate: sampleDate(timeZone),
  };

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Template sertifikat</CardTitle>
        <CardDescription>
          Unggah latar PNG/JPG, lalu atur posisi teks. Koordinat dihitung dari
          sudut kiri atas dalam piksel gambar.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-6 pt-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <ImageUploadField
            tenantId={tenantId}
            eventId={eventId}
            kind="certificate-background"
            value={backgroundUrl}
            onChange={setBackgroundUrl}
            onUploaded={(asset) => {
              if (!asset.width || !asset.height) {
                toast.error(
                  "Dimensi gambar tidak terbaca. Gunakan PNG atau JPG yang valid.",
                );
                return;
              }

              const width = asset.width;
              const height = asset.height;
              setDimensions({ width, height });
              setFields((previous) => scaleFields(previous, width, height));
            }}
            alt="Latar sertifikat"
            aspect="wide"
          />

          {backgroundUrl ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Pratinjau tata letak</p>
                <p className="text-xs text-muted-foreground">
                  {dimensions.width} × {dimensions.height} px
                </p>
              </div>
              <div
                className="relative w-full overflow-hidden rounded-lg border bg-muted"
                style={{
                  aspectRatio: `${dimensions.width} / ${dimensions.height}`,
                  containerType: "inline-size",
                }}
              >
                <Image
                  src={backgroundUrl}
                  alt="Pratinjau latar sertifikat"
                  fill
                  unoptimized
                  sizes="(max-width: 1024px) 100vw, 640px"
                  className="object-cover"
                />
                {CERTIFICATE_FIELD_KEYS.map((key) => {
                  const field = fields.fields[key];
                  const align = field.align;
                  const translateX =
                    align === "center" ? "-50%" : align === "right" ? "-100%" : "0";

                  return (
                    <span
                      key={key}
                      className="pointer-events-none absolute whitespace-nowrap"
                      style={{
                        left: `${(field.x / dimensions.width) * 100}%`,
                        top: `${(field.y / dimensions.height) * 100}%`,
                        transform: `translate(${translateX}, -100%)`,
                        fontSize: `${(field.fontSize / dimensions.width) * 100}cqw`,
                        color: field.color,
                        fontWeight: key === "fullName" ? 700 : 500,
                      }}
                    >
                      {samples[key]}
                    </span>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Pratinjau menggunakan contoh teks. Hasil PDF memakai nama, kode
                registrasi, dan tanggal terbit sebenarnya.
              </p>
            </div>
          ) : (
            <Alert>
              <AlertTitle>Belum ada latar sertifikat</AlertTitle>
              <AlertDescription>
                Unggah gambar latar terlebih dahulu untuk mengaktifkan pratinjau
                dan koordinat teks.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
            <div className="space-y-1">
              <Label htmlFor="certificate-enabled">Aktifkan sertifikat</Label>
              <p className="text-xs text-muted-foreground">
                Tombol unduh muncul untuk peserta yang memenuhi syarat.
              </p>
            </div>
            <Switch
              id="certificate-enabled"
              checked={enabled}
              onCheckedChange={setEnabled}
            />
          </div>

          {CERTIFICATE_FIELD_KEYS.map((key) => {
            const field = fields.fields[key];

            return (
              <div key={key} className="space-y-3 rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {CERTIFICATE_FIELD_LABELS[key]}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="X"
                    value={field.x}
                    max={dimensions.width}
                    onChange={(value) => updateField(key, { x: value })}
                  />
                  <NumberField
                    label="Y (dari atas)"
                    value={field.y}
                    max={dimensions.height}
                    onChange={(value) => updateField(key, { y: value })}
                  />
                  <NumberField
                    label="Ukuran font"
                    value={field.fontSize}
                    min={6}
                    max={600}
                    onChange={(value) => updateField(key, { fontSize: value })}
                  />
                  <NumberField
                    label="Lebar maks."
                    value={field.maxWidth}
                    max={dimensions.width}
                    onChange={(value) => updateField(key, { maxWidth: value })}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    Warna
                    <input
                      type="color"
                      value={colorInputValue(field.color)}
                      onChange={(event) =>
                        updateField(key, { color: event.target.value })
                      }
                      className="h-8 w-10 cursor-pointer rounded border bg-transparent p-0.5"
                      aria-label={`Warna teks ${CERTIFICATE_FIELD_LABELS[key]}`}
                    />
                  </label>

                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    Perataan
                    <select
                      value={field.align}
                      onChange={(event) =>
                        updateField(key, {
                          align: event.target.value as CertificateTextAlign,
                        })
                      }
                      className="h-8 rounded-lg border bg-transparent px-2 text-sm"
                    >
                      {ALIGN_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            );
          })}

          <Button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="w-full"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {saving ? "Menyimpan..." : "Simpan template"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function NumberField({
  label,
  value,
  min = 0,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="space-y-1 text-xs text-muted-foreground">
      <span>{label}</span>
      <Input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(event) => {
          const parsed = Number(event.target.value);
          if (Number.isFinite(parsed)) {
            onChange(Math.min(max, Math.max(min, Math.round(parsed))));
          }
        }}
      />
    </label>
  );
}
