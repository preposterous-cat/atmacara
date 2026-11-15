"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

/**
 * Browser client for Client Components (realtime, OAuth helpers, etc.).
 * `createBrowserClient` is already a singleton internally, so calling this
 * function repeatedly is safe.
 */
export function createClient() {
  const { url, key } = getSupabaseEnv();
  return createBrowserClient(url, key);
}
