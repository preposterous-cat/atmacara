/**
 * Structural helpers for Prisma known errors. We intentionally avoid importing
 * `Prisma.PrismaClientKnownRequestError` so this module stays usable from any
 * server-side context without pulling the whole runtime namespace in.
 */

function getCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return null;
}

export function isUniqueViolation(error: unknown): boolean {
  return getCode(error) === "P2002";
}

export function getPrismaErrorCode(error: unknown): string | null {
  return getCode(error);
}

/** Transaction rolled back due to a deadlock / serialization conflict. */
export function isRetryableWriteConflict(error: unknown): boolean {
  return getCode(error) === "P2034";
}

/** Prisma could not get a connection from the pool before `maxWait`. */
export function isConnectionPoolTimeout(error: unknown): boolean {
  return getCode(error) === "P2024";
}

/**
 * Normalizes P2002 `meta.target` to a lowercase comma-separated string.
 * Prisma reports either an array of field names (normal unique constraints)
 * or the raw index name (for indexes created by raw SQL, e.g. partial ones).
 */
function getUniqueTarget(error: unknown): string {
  if (!isUniqueViolation(error)) return "";

  const meta = (error as { meta?: { target?: unknown } }).meta;
  const target = meta?.target;

  if (Array.isArray(target)) return target.map(String).join(",").toLowerCase();
  if (typeof target === "string") return target.toLowerCase();
  return "";
}

/**
 * A random ticket code or QR token collided (birthday problem). The caller can
 * safely retry the whole transaction with fresh values.
 */
export function isTicketValueCollision(error: unknown): boolean {
  const target = getUniqueTarget(error);
  return (
    isUniqueViolation(error) &&
    (target.includes("registrationcode") || target.includes("qrtoken"))
  );
}

/**
 * The PostgreSQL partial unique index `registrations_active_ticket_uq` rejected
 * a concurrent duplicate registration for the same event + email.
 */
export function isActiveTicketCollision(error: unknown): boolean {
  const target = getUniqueTarget(error);
  return (
    isUniqueViolation(error) &&
    (target.includes("attendeemail") ||
      target.includes("registrations_active_ticket_uq"))
  );
}
