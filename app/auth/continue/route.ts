import { NextResponse } from "next/server";

import { getViewer, getViewerHome } from "@/lib/auth/access";

/**
 * Role-aware landing after sign-in, OAuth, or email confirmation.
 *
 * Authority model:
 * - SUPER_ADMIN → platform console (`/admin`)
 * - tenant member → organizer dashboard (`/dashboard`)
 * - attendee → tickets portal (`/my-tickets`)
 *
 * This keeps a platform admin out of an empty organizer workspace and gives new
 * attendees a useful first screen instead of "no workspace" chrome.
 */
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const viewer = await getViewer();

  if (!viewer) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  return NextResponse.redirect(new URL(getViewerHome(viewer), origin));
}
