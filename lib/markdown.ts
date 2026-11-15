/**
 * Markdown is stored as plain text and rendered with `react-markdown`, which
 * never executes raw HTML. These helpers only do storage-level hygiene:
 * normalize line endings, drop control characters, and remove embedded
 * script/style/iframe blocks so a malicious payload never enters the database
 * (and never ends up in exports or emails that might render it).
 *
 * No HTML parser dependency is required: `react-markdown` escapes everything
 * that is not Markdown, and links with unsafe protocols (`javascript:`,
 * `data:`) are stripped by its default `urlTransform`.
 */

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const EMBEDDED_ACTIVE_CONTENT =
  /<\s*(script|style|iframe|object|embed|form|meta|link)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const DANGLING_ACTIVE_TAG =
  /<\s*\/?\s*(script|style|iframe|object|embed|form|meta|link)\b[^>]*>/gi;
const NULL_BYTES = /\u0000/g;

export const MARKDOWN_MAX_LENGTH = 50_000;

export function sanitizeMarkdown(
  value: string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;

  const cleaned = value
    .replace(/\r\n?/g, "\n")
    .replace(NULL_BYTES, "")
    .replace(CONTROL_CHARACTERS, "")
    .replace(EMBEDDED_ACTIVE_CONTENT, "")
    .replace(DANGLING_ACTIVE_TAG, "")
    .replace(/[ \t]+$/gm, "")
    .trim();

  return cleaned.length > 0 ? cleaned : null;
}
