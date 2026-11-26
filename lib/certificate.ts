/**
 * Shared certificate-template layout helpers.
 *
 * Coordinates are expressed in the background image's pixel space, measured
 * from the TOP-LEFT corner (the convention used by design tools). The PDF
 * generator converts Y to PDF coordinates when drawing.
 */

export const CERTIFICATE_FIELD_KEYS = [
  "fullName",
  "registrationCode",
  "issuedDate",
] as const;

export type CertificateFieldKey = (typeof CERTIFICATE_FIELD_KEYS)[number];

export type CertificateTextAlign = "left" | "center" | "right";

export interface CertificateTextField {
  /** Horizontal anchor in background pixels. */
  x: number;
  /** Vertical anchor in background pixels, measured from the top. */
  y: number;
  fontSize: number;
  /** `#RRGGBB` (or `#RGB`). */
  color: string;
  align: CertificateTextAlign;
  /** Text is scaled down when wider than this value. 0 disables the limit. */
  maxWidth: number;
}

export interface CertificateFieldsConfig {
  canvas: { width: number; height: number };
  fields: Record<CertificateFieldKey, CertificateTextField>;
}

export const CERTIFICATE_FIELD_LABELS: Record<CertificateFieldKey, string> = {
  fullName: "Nama peserta",
  registrationCode: "Nomor registrasi",
  issuedDate: "Tanggal terbit",
};

const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const DEFAULT_COLOR = "#111827";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeColor(value: unknown, fallback: string): string {
  return typeof value === "string" && HEX_COLOR_PATTERN.test(value.trim())
    ? value.trim()
    : fallback;
}

function normalizeAlign(
  value: unknown,
  fallback: CertificateTextAlign,
): CertificateTextAlign {
  return value === "left" || value === "center" || value === "right"
    ? value
    : fallback;
}

export function isCertificateHexColor(value: string): boolean {
  return HEX_COLOR_PATTERN.test(value.trim());
}

/** Converts `#RGB` / `#RRGGBB` / `#RRGGBBAA` into pdf-lib's 0–1 RGB scale. */
export function hexToRgb01(
  value: string,
): { r: number; g: number; b: number } | null {
  const hex = value.trim().replace(/^#/, "");

  if (hex.length === 3) {
    const [r, g, b] = hex.split("").map((part) => parseInt(part + part, 16));
    return { r: r / 255, g: g / 255, b: b / 255 };
  }

  if (hex.length === 6 || hex.length === 8) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);

    if ([r, g, b].some((part) => Number.isNaN(part))) return null;

    return { r: r / 255, g: g / 255, b: b / 255 };
  }

  return null;
}

export function defaultCertificateFields(
  width: number,
  height: number,
): CertificateFieldsConfig {
  const w = clamp(Math.round(width), 200, 12_000);
  const h = clamp(Math.round(height), 200, 12_000);
  const base = Math.min(w, h);

  return {
    canvas: { width: w, height: h },
    fields: {
      fullName: {
        x: Math.round(w / 2),
        y: Math.round(h * 0.46),
        fontSize: Math.max(18, Math.round(base * 0.055)),
        color: DEFAULT_COLOR,
        align: "center",
        maxWidth: Math.round(w * 0.8),
      },
      registrationCode: {
        x: Math.round(w / 2),
        y: Math.round(h * 0.62),
        fontSize: Math.max(10, Math.round(base * 0.022)),
        color: "#374151",
        align: "center",
        maxWidth: Math.round(w * 0.6),
      },
      issuedDate: {
        x: Math.round(w / 2),
        y: Math.round(h * 0.68),
        fontSize: Math.max(10, Math.round(base * 0.022)),
        color: "#374151",
        align: "center",
        maxWidth: Math.round(w * 0.6),
      },
    },
  };
}

function parseTextField(
  value: unknown,
  fallback: CertificateTextField,
  canvas: { width: number; height: number },
): CertificateTextField {
  if (!isRecord(value)) return fallback;

  const maxFontSize = Math.max(12, Math.round(Math.min(canvas.width, canvas.height) * 0.25));

  return {
    x: clamp(Math.round(toFiniteNumber(value.x, fallback.x)), 0, canvas.width),
    y: clamp(Math.round(toFiniteNumber(value.y, fallback.y)), 0, canvas.height),
    fontSize: clamp(
      Math.round(toFiniteNumber(value.fontSize, fallback.fontSize)),
      6,
      maxFontSize,
    ),
    color: normalizeColor(value.color, fallback.color),
    align: normalizeAlign(value.align, fallback.align),
    maxWidth: clamp(
      Math.round(toFiniteNumber(value.maxWidth, fallback.maxWidth)),
      0,
      canvas.width,
    ),
  };
}

/**
 * Accepts the canonical shape written by the editor, legacy hand-written
 * templates (e.g. `recipientName`) and malformed JSON. Every returned value is
 * safe to hand to the PDF renderer.
 */
export function parseCertificateFields(
  value: unknown,
  fallbackWidth: number,
  fallbackHeight: number,
): CertificateFieldsConfig {
  const canvasSource = isRecord(value) && isRecord(value.canvas) ? value.canvas : null;
  const width = clamp(
    Math.round(toFiniteNumber(canvasSource?.width, fallbackWidth)),
    200,
    12_000,
  );
  const height = clamp(
    Math.round(toFiniteNumber(canvasSource?.height, fallbackHeight)),
    200,
    12_000,
  );
  const defaults = defaultCertificateFields(width, height);
  const fieldSource =
    isRecord(value) && isRecord(value.fields) ? value.fields : isRecord(value) ? value : {};
  const legacyNameKey = isRecord(fieldSource) ? fieldSource.fullName ?? fieldSource.recipientName : undefined;

  return {
    canvas: { width, height },
    fields: {
      fullName: parseTextField(
        legacyNameKey,
        defaults.fields.fullName,
        defaults.canvas,
      ),
      registrationCode: parseTextField(
        fieldSource.registrationCode,
        defaults.fields.registrationCode,
        defaults.canvas,
      ),
      issuedDate: parseTextField(
        fieldSource.issuedDate,
        defaults.fields.issuedDate,
        defaults.canvas,
      ),
    },
  };
}
