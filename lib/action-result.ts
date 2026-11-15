import { isAppError, type AppErrorCode } from "./errors";

/**
 * Uniform Server Action contract. Every action resolves (never throws) so a
 * Client Component can render errors without try/catch around the action call.
 *
 * `data` is only present on success and `error` only on failure, which keeps
 * discriminated union narrowing ergonomic:
 *
 *   const result = await createEventAction(input);
 *   if (!result.success) return showToast(result.error);
 *   router.push(`/events/${result.data.id}`);
 */
export type ActionSuccess<T> = {
  success: true;
  data: T;
  error?: never;
  code?: never;
};

export type ActionFailure = {
  success: false;
  data?: never;
  error: string;
  code: AppErrorCode | "INTERNAL";
};

export type ActionResult<T = null> = ActionSuccess<T> | ActionFailure;

/**
 * Runs an action body and converts thrown errors into `ActionFailure`.
 *
 * Keep this OUTSIDE any `"use server"` file: it is a plain helper, not an
 * action endpoint. Do not wrap functions that call `redirect()`: `redirect()`
 * works by throwing a framework control-flow error, which must propagate.
 */
export async function runAction<T>(
  body: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    return { success: true, data: await body() };
  } catch (error) {
    if (isAppError(error)) {
      return { success: false, error: error.message, code: error.code };
    }

    // Never leak Prisma/driver internals (SQL, connection strings, stack) to
    // the browser. Keep the detail in server logs only.
    console.error("[server-action] Unhandled error:", error);
    return {
      success: false,
      error: "Terjadi kesalahan pada server. Silakan coba lagi.",
      code: "INTERNAL",
    };
  }
}
