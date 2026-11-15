import type { z } from "zod";
import { AppError } from "./errors";

/**
 * Validates untrusted Server Action input and converts Zod issues into an
 * `AppError` with code VALIDATION. Only the first issue is surfaced to keep
 * form error rendering simple; the full issue list stays server-side.
 */
export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.output<T> {
  const result = schema.safeParse(input);

  if (!result.success) {
    const issue = result.error.issues[0];
    throw new AppError(
      "VALIDATION",
      issue?.message ?? "Data yang dikirim tidak valid.",
    );
  }

  return result.data;
}
