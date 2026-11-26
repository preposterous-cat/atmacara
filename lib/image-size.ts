/**
 * Minimal, dependency-free PNG/JPEG dimension reader.
 *
 * The certificate template stores the native pixel size of its background so
 * the PDF page and the coordinate editor can share the same canvas space. The
 * upload happens server-side, so we parse the header instead of trusting
 * browser metadata.
 */

export interface ImageDimensions {
  width: number;
  height: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** JPEG SOF markers (C0–CF except C4, C8, CC which are not frame headers). */
const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce,
  0xcf,
]);

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function readPngSize(bytes: Uint8Array): ImageDimensions | null {
  // Signature (8) + IHDR length (4) + "IHDR" (4) + width (4) + height (4).
  if (bytes.length < 24) return null;
  if (!startsWith(bytes, PNG_SIGNATURE)) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);

  if (width <= 0 || height <= 0) return null;

  return { width, height };
}

function readJpegSize(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 4) return null;
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;

  let offset = 2;

  while (offset + 3 < bytes.length) {
    // Markers are byte-aligned; tolerate stray padding bytes.
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    let marker = bytes[offset + 1];

    // 0xFF is padding and 0x00 is a stuffed byte inside entropy data.
    while (marker === 0xff) {
      offset += 1;
      marker = bytes[offset + 1];
    }

    if (marker === 0x00) {
      offset += 2;
      continue;
    }

    // Standalone markers without a length field.
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    if (offset + 4 > bytes.length) return null;

    const segmentLength = (bytes[offset + 2] << 8) | bytes[offset + 3];

    if (segmentLength < 2) return null;

    if (JPEG_SOF_MARKERS.has(marker)) {
      // length (2) + precision (1) + height (2) + width (2)
      if (offset + 9 > bytes.length) return null;

      const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8];

      if (width <= 0 || height <= 0) return null;

      return { width, height };
    }

    offset += 2 + segmentLength;
  }

  return null;
}

/**
 * Returns `null` for unsupported/corrupt images. Callers already validate the
 * MIME type with magic bytes, so `null` here only means the header is damaged.
 */
export function readImageDimensions(
  bytes: Uint8Array,
): ImageDimensions | null {
  return readPngSize(bytes) ?? readJpegSize(bytes);
}
