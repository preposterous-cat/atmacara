import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm, LoginPageFooter } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Masuk",
};

function normalizeNextPath(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;

  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/dashboard";
  }

  return candidate;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/30 p-4">
      <div className="w-full max-w-sm">
        <Suspense fallback={<LoginSkeleton />}>
          <LoginSection searchParams={searchParams} />
        </Suspense>
        <div className="mt-4">
          <LoginPageFooter />
        </div>
      </div>
    </div>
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
  return <div className="h-[26rem] animate-pulse rounded-xl bg-muted" />;
}
