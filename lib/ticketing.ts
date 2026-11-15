import "server-only";

import { randomBytes, randomInt } from "node:crypto";

/**
 * QR / ticket primitives.
 *
 * Security rules enforced here:
 *  - The QR payload is an opaque, high-entropy secret. It contains NO attendee
 *    name, email, phone, user id, or sequential database id. Anyone who scans a
 *    leaked QR gets a random string and nothing else.
 *  - Tokens are generated with `node:crypto` (CSPRNG), never `Math.random()`.
 *  - The human-readable booking code is short enough to type/say out loud, but
 *    still millions of combinations; uniqueness is enforced by the DB and
 *    retried by the registration service.
 */

/** 32 bytes = 256 bits of entropy. base64url output is 43 characters. */
export const QR_TOKEN_BYTES = 32;

/**
 * Crockford-like alphabet: no 0/O, 1/I/L. Removes the classic "was that a zero
 * or an O?" support burden when a participant reads their code over the phone.
 */
const TICKET_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const TICKET_CODE_BODY_LENGTH = 5;
const DEFAULT_TICKET_PREFIX = "EVT";
const MAX_PREFIX_LENGTH = 5;
const MIN_PREFIX_LENGTH = 2;

const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const TICKET_CODE_PATTERN = /^[A-Z0-9]{2,5}-[2-9A-HJ-KM-NP-Z]{5}$/;

/**
 * Returns a 43-character base64url string backed by 32 random bytes
 * (256 bits). Safe to store in `Registration.qrToken` (VarChar(64), UNIQUE).
 */
export function generateQrToken(): string {
  return randomBytes(QR_TOKEN_BYTES).toString("base64url");
}

/**
 * Returns a short, human-readable booking code, e.g. `EVT-9A2KF`.
 *
 * `prefix` is sanitized to 2–5 A–Z/0–9 characters; anything else falls back to
 * `EVT`. Uniqueness is NOT checked here — `registerForEvent()` relies on the
 * UNIQUE constraint and retries the transaction on a collision.
 */
export function generateTicketCode(prefix: string = DEFAULT_TICKET_PREFIX): string {
  const normalizedPrefix = normalizeTicketPrefix(prefix);

  let body = "";
  for (let index = 0; index < TICKET_CODE_BODY_LENGTH; index += 1) {
    // randomInt() uses rejection sampling internally, so no modulo bias.
    body += TICKET_CODE_ALPHABET[randomInt(TICKET_CODE_ALPHABET.length)];
  }

  return `${normalizedPrefix}-${body}`;
}

export function normalizeTicketPrefix(prefix: string): string {
  const cleaned = prefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, MAX_PREFIX_LENGTH);

  return cleaned.length >= MIN_PREFIX_LENGTH
    ? cleaned
    : DEFAULT_TICKET_PREFIX;
}

/**
 * Validates the shape and canonical encoding of a QR token before any database
 * lookup. Used by the (future) check-in endpoint to reject malformed scans
 * cheaply instead of sending garbage to Postgres.
 */
export function isValidQrToken(token: string): boolean {
  if (!QR_TOKEN_PATTERN.test(token)) return false;

  const decoded = Buffer.from(token, "base64url");

  // Reject non-canonical encodings (e.g. trailing bits set) so one token maps
  // to exactly one string.
  return (
    decoded.length === QR_TOKEN_BYTES &&
    decoded.toString("base64url") === token
  );
}

export function isValidTicketCode(code: string): boolean {
  return TICKET_CODE_PATTERN.test(code);
}
