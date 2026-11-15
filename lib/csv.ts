/**
 * RFC 4180-compatible CSV generation.
 *
 * The output is prefixed with a UTF-8 BOM so Microsoft Excel (which assumes the
 * system ANSI code page for `.csv`) renders Indonesian characters correctly.
 * Line endings are CRLF, as required by the RFC and expected by Excel.
 */

/**
 * Quotes a cell only when needed (comma, quote or line break) and doubles any
 * embedded quotes. `null`/`undefined` become empty cells.
 */
export function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return "";

  const text = String(value);

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function toCsv(
  headers: readonly string[],
  rows: ReadonlyArray<readonly unknown[]>,
): string {
  const lines = [headers as readonly unknown[], ...rows].map((row) =>
    row.map(escapeCsvValue).join(","),
  );

  return `\uFEFF${lines.join("\r\n")}`;
}
