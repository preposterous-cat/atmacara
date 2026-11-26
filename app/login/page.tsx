import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Masuk",
};

function normalizeNextPath(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;

  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    // Resolve the landing surface from the account's actual authority instead of
    // sending every account to the organizer dashboard.
    return "/auth/continue";
  }

  return candidate;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <AuthShell mode="login">
      <Suspense fallback={<LoginSkeleton />}>
        <LoginSection searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function LoginSection({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  return <LoginForm nextPath={normalizeNextPath(params.next)} />;
}

function LoginSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="size-12 rounded-2xl bg-parchment" />
      <div className="mt-8 h-9 w-3/4 rounded-xl bg-parchment" />
      <div className="h-4 w-full rounded-full bg-parchment" />
      <div className="grid grid-cols-2 gap-3 pt-3">
        <div className="h-12 rounded-xl bg-parchment" />
        <div className="h-12 rounded-xl bg-parchment" />
      </div>
      <div className="h-4 w-40 rounded-full bg-parchment" />
      <div className="h-12 rounded-xl bg-parchment" />
      <div className="h-12 rounded-xl bg-parchment" />
      <div className="h-12 rounded-xl bg-forest-ink/10" />
    </div>
  );
}
