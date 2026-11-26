import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ChevronLeft } from "lucide-react";

import { EventForm } from "@/components/events/event-form";
import { buttonVariants } from "@/components/ui/button";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canManageEvents } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Buat Event",
};

export default function NewEventPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Link
          href="/dashboard/events"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-ml-2 text-muted-foreground",
          )}
        >
          <ChevronLeft className="size-4" />
          Kembali ke semua event
        </Link>
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Buat Event Baru
          </h1>
          <p className="text-sm text-muted-foreground">
            Isi informasi dasar event. Anda dapat melengkapi detail lain nanti.
          </p>
        </div>
      </div>

      <Suspense fallback={<FormSkeleton />}>
        <NewEventSection />
      </Suspense>
    </div>
  );
}

async function NewEventSection() {
  await connection();

  const { tenant } = await requireDashboardViewer();

  if (!canManageEvents(tenant.role)) {
    return <p className="rounded-lg border border-line bg-paper-white p-6 text-sm text-lichen-gray">Role Anda tidak memiliki izin untuk membuat event.</p>;
  }

  const paymentConnections = await prisma.paymentConnection.findMany({ where: { tenantId: tenant.id, provider: "MIDTRANS", status: "CONNECTED" }, select: { id: true, label: true } });
  return <EventForm mode="create" tenantId={tenant.id} paymentConnections={paymentConnections} />;
}

function FormSkeleton() {
  return (
    <div className="space-y-4 rounded-xl bg-muted p-6">
      <div className="h-6 w-48 animate-pulse rounded bg-muted-foreground/20" />
      <div className="h-10 animate-pulse rounded-lg bg-muted-foreground/10" />
      <div className="h-32 animate-pulse rounded-lg bg-muted-foreground/10" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-10 animate-pulse rounded-lg bg-muted-foreground/10" />
        <div className="h-10 animate-pulse rounded-lg bg-muted-foreground/10" />
      </div>
    </div>
  );
}
