import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { getInvitationPreview } from "@/services/team";

export const metadata: Metadata = {
  title: "Daftar",
};

export default function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  return (
    <AuthShell mode="signup">
      <Suspense fallback={<SignupFallback />}>
        <SignupContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignupContent({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const { invite } = await searchParams;
  const invitation = invite
    ? await getInvitationPreview({ token: invite, userId: null })
    : null;
  return (
    <SignupForm
      inviteToken={invite}
      invitationEmail={invitation?.email}
      invitationTenantName={invitation?.tenantName}
    />
  );
}

function SignupFallback() {
  return <div className="h-[680px]" aria-hidden />;
}
