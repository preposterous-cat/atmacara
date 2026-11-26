import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { InviteAcceptance } from "@/components/team/invite-acceptance";
import { getCurrentUser } from "@/lib/auth/session";
import { getInvitationPreview } from "@/services/team";

export const metadata: Metadata = {
  title: "Undangan ruang kerja",
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<InviteSkeleton />}>
      <InviteSection params={params} />
    </Suspense>
  );
}

async function InviteSection({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  const user = await getCurrentUser();
  const invitation = await getInvitationPreview({
    token,
    userId: user?.id ?? null,
  });

  return (
    <InviteAcceptance
      token={token}
      invitation={invitation}
      userEmail={user?.email ?? null}
    />
  );
}

function InviteSkeleton() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-parchment px-4 py-12">
      <div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-paper-white/70" />
    </main>
  );
}
