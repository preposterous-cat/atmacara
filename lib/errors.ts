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
  | "TICKET_INVALID"
  | "ALREADY_CHECKED_IN"
  | "REGISTRATION_NOT_CONFIRMED"
  | "NOT_REGISTERED"
  | "ATTENDANCE_SESSION_CLOSED"
  | "ATTENDANCE_SESSION_NOT_FOUND"
  | "ATTENDANCE_NOT_ELIGIBLE"
  | "SURVEY_NOT_FOUND"
  | "SURVEY_NOT_OPEN"
  | "SURVEY_CLOSED"
  | "SURVEY_NOT_ELIGIBLE"
  | "SURVEY_ALREADY_SUBMITTED"
  | "CERTIFICATE_DISABLED"
  | "CERTIFICATE_NOT_ELIGIBLE"
  | "CERTIFICATE_TEMPLATE_MISSING"
  | "STORAGE_UPLOAD_FAILED"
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
