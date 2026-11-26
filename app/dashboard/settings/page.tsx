import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { SettingsPage } from "@/components/dashboard/settings-page";
import { PaymentConnectionForm } from "@/components/dashboard/payment-connection-form";
import { requireDashboardViewer } from "@/lib/auth/access";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsRoute() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsSection />
    </Suspense>
  );
}

async function SettingsSection() {
  await connection();
  const { user, tenant } = await requireDashboardViewer();

  const settings = await prisma.tenant.findUniqueOrThrow({
    where: { id: tenant.id },
    select: {
      id: true,
      name: true,
      legalName: true,
      organizationType: true,
      timezone: true,
      locale: true,
      supportEmail: true,
      emailFromName: true,
      emailFromEmail: true,
    },
  });

  const profile = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { name: true, avatarUrl: true, metadata: true },
  });
  const profileMetadata =
    profile.metadata &&
    typeof profile.metadata === "object" &&
    !Array.isArray(profile.metadata)
      ? profile.metadata
      : {};
  const initialBio =
    typeof profileMetadata.profileBio === "string"
      ? profileMetadata.profileBio
      : "";
  const notificationPreferences =
    profileMetadata.notificationPreferences &&
    typeof profileMetadata.notificationPreferences === "object" &&
    !Array.isArray(profileMetadata.notificationPreferences)
      ? profileMetadata.notificationPreferences
      : null;

  const midtransConnection = await prisma.paymentConnection.findUnique({ where: { tenantId_provider: { tenantId: tenant.id, provider: "MIDTRANS" } }, select: { id: true, status: true, label: true, mode: true } });
  return <div className="space-y-6"><SettingsPage initialName={profile.name} initialBio={initialBio} initialAvatarUrl={profile.avatarUrl} initialNotificationPreferences={notificationPreferences} email={user.email} tenantRole={tenant.role} workspace={settings} /><section className="mx-auto max-w-4xl rounded-xl border border-line bg-paper-white p-6"><h2 className="text-lg font-semibold text-forest-ink">Payment gateway organizer</h2><p className="mb-4 mt-1 text-sm text-lichen-gray">BYOG (Bring Your Own Gateway): hubungkan akun Midtrans Anda. Dana penjualan tiket langsung diproses oleh akun merchant organizer.</p><PaymentConnectionForm tenantId={tenant.id} connected={midtransConnection?.status === "CONNECTED"} /></section></div>;
}

function SettingsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="h-12 w-56 animate-pulse rounded-lg bg-paper-white/70" />
      <div className="h-12 animate-pulse rounded-lg bg-paper-white/70" />
      <div className="h-[32rem] animate-pulse rounded-xl bg-paper-white/70" />
    </div>
  );
}
