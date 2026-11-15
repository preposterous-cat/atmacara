import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";

/**
 * Request-scoped Supabase client for:
 * - Server Components (read-only cookies)
 * - Server Actions (can set cookies)
 * - Route Handlers (can set cookies)
 *
 * In Next.js 16 `cookies()` is async. A new client MUST be created for every
 * request because it reads that request's session cookies.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = getSupabaseEnv();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // proxy.ts refreshes and persists the session on every request.
        }
      },
    },
  });
}
