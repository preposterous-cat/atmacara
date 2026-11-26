import { NextResponse } from "next/server";
import { syncSupabaseUser } from "@/lib/auth/sync-user";
import { createClient } from "@/lib/supabase/server";

/**
 * Only allow same-origin relative paths. Rejects absolute URLs and
 * protocol-relative paths such as `//evil.example`.
 */
function safeNextPath(value: string | null): string {
  if (!value) return "/auth/continue";

  try {
    const parsed = new URL(value, "http://internal.local");
    if (parsed.origin !== "http://internal.local") return "/auth/continue";
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return "/auth/continue";
  }
}

/**
 * OAuth / email-confirmation callback (PKCE exchange).
 * Route Handlers can write cookies, so this is where Supabase persists the
 * session after Google login or after the user clicks the confirmation link.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = safeNextPath(requestUrl.searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=auth_callback_missing_code", requestUrl.origin),
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    console.error("[auth/callback] Code exchange failed:", error?.message);
    return NextResponse.redirect(
      new URL("/login?error=auth_callback_failed", requestUrl.origin),
    );
  }

  // Belt-and-suspenders: the SQL trigger already mirrors new users, but this
  // also handles pre-existing attendee rows / trigger-less environments.
  try {
    await syncSupabaseUser(data.user);
  } catch (syncError) {
    console.error("[auth/callback] User sync failed:", syncError);
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL("/login?error=account_sync_failed", requestUrl.origin),
    );
  }

  // Invitation acceptance remains an explicit action on the invite page. This
  // prevents an email-confirmation or OAuth callback from consuming a token.
  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
