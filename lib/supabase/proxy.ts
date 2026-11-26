import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";

const CACHE_HEADERS = ["cache-control", "expires", "pragma"] as const;

/**
 * Copies refreshed auth cookies (and the no-store cache headers) onto a
 * response other than the one built by `setAll`. Without this, a redirect
 * could drop a just-refreshed session and sign the user out.
 */
function withSessionCookies(url: URL, source: NextResponse) {
  const redirectResponse = NextResponse.redirect(url);

  source.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  for (const header of CACHE_HEADERS) {
    const value = source.headers.get(header);
    if (value) redirectResponse.headers.set(header, value);
  }

  return redirectResponse;
}

/**
 * Refreshes the Supabase session and performs an OPTIMISTIC auth check.
 * Real authorization must still happen in the data-access layer / Server
 * Actions, because Proxy only sees the request, not the database.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // Make the new token visible to Server Components on this pass...
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        // ...and persist it to the browser.
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });

        // Supabase requires these headers so a CDN never caches a response
        // containing someone else's session cookie.
        Object.entries(headers).forEach(([name, value]) => {
          response.headers.set(name, value);
        });
      },
    },
  });

  // Do not run other logic between createServerClient and getClaims():
  // a token refresh must be able to write its cookies to `response`.
  // getClaims() verifies the JWT signature (locally with JWKS when possible).
  const { data, error } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub) && !error;

  const { pathname } = request.nextUrl;
  const isDashboard =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  // `/my-tickets` is the attendee portal; proxy only performs the optimistic
  // redirect. The page re-checks the session and redirects on its own.
  const isMyTickets =
    pathname === "/my-tickets" || pathname.startsWith("/my-tickets/");
  // Platform console. Role checks (SUPER_ADMIN) need the database, so they stay
  // in the page/service layer; the proxy only keeps anonymous visitors out.
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  if ((isDashboard || isMyTickets || isAdmin) && !isAuthenticated) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", pathname);
    return withSessionCookies(loginUrl, response);
  }

  return response;
}
