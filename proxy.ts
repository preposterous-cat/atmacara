import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 renamed Middleware to Proxy. The default runtime is Node.js, so
 * this file may use Node APIs, but it must NOT import Prisma (no DB queries in
 * the proxy). Session verification uses Supabase JWT claims only.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  /**
   * Run on every page/action so the session is refreshed app-wide, while
   * excluding static assets. Authorization redirects are limited to
   * /dashboard/* inside updateSession().
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|woff|woff2)$).*)",
  ],
};
