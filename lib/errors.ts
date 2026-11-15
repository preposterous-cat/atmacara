/**
 * Domain error with a stable machine-readable code and a message that is safe
 * to show to end users. Services throw `AppError`; Server Actions translate it
 * into a uniform `ActionResult` — raw Prisma/Node errors never reach the client.
 */
export type AppErrorCode =
  | "VALIDATION"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "TENANT_INACTIVE"
  | "NOT_FOUND"
  | "EVENT_NOT_FOUND"
  | "EVENT_NOT_PUBLISHED"
  | "EVENT_ENDED"
  | "EVENT_CANCELLED"
  | "REGISTRATION_NOT_OPEN"
  | "REGISTRATION_CLOSED"
  | "QUOTA_FULL"
  | "DUPLICATE_REGISTRATION"
  | "REGISTRATION_NOT_FOUND"
  | "INVALID_STATUS_TRANSITION"
  | "CONFLICT"
  | "INTERNAL";

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
