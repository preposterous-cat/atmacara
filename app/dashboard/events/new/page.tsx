import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ChevronLeft, CircleAlert } from "lucide-react";

import { EventForm } from "@/components/events/event-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { getDashboardTenant } from "@/lib/auth/tenant";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Buat Event",
};

export default function NewEventPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Link
          href="/dashboard"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-ml-2 text-muted-foreground",
          )}
        >
          <ChevronLeft className="size-4" />
          Kembali ke dashboard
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

  const tenant = await getDashboardTenant();

  if (!tenant) {
    return (
      <Alert>
        <CircleAlert className="size-4" />
        <AlertTitle>Belum ada tenant aktif</AlertTitle>
        <AlertDescription>
          Anda memerlukan keanggotaan tenant dengan role Organizer, Admin, atau
          Owner untuk membuat event.
        </AlertDescription>
      </Alert>
    );
  }

  return <EventForm mode="create" tenantId={tenant.id} />;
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
