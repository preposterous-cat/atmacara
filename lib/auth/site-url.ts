import "server-only";

import { headers } from "next/headers";

/**
 * Absolute origin used for Supabase email confirmation / OAuth callbacks.
 *
 * In production set `NEXT_PUBLIC_SITE_URL` so links never depend on request
 * headers (proxy/CDN hosts can differ from the public origin).
 */
export async function getSiteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");

  if (!host) return "http://localhost:3000";

  const protocol =
    headerStore.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "production" ? "https" : "http");

  return `${protocol}://${host}`;
}
