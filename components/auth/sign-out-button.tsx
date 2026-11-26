"use client";

import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";

import { signOut } from "@/actions/auth";
import { Button } from "@/components/ui/button";

/**
 * Ends the Supabase session and returns to the login page.
 *
 * The server action also revalidates the layout, so any cached server-rendered
 * user data is cleared before the redirect lands.
 */
export function SignOutButton({ className }: { className?: string }) {
  const [isPending, setIsPending] = useState(false);

  async function handleSignOut() {
    setIsPending(true);

    try {
      // `signOut()` redirects; the thrown redirect error is handled by Next.js.
      await signOut();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={className}
      onClick={() => void handleSignOut()}
      disabled={isPending}
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <LogOut className="size-4" />
      )}
      <span className="hidden sm:inline">{isPending ? "Keluar..." : "Keluar"}</span>
    </Button>
  );
}
