import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ChevronLeft, CircleAlert } from "lucide-react";

import { getEventAction } from "@/actions/event";
import { EventForm } from "@/components/events/event-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTimeLocal } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Edit Event",
};

export default function EditEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
            Edit Event
          </h1>
          <p className="text-sm text-muted-foreground">
            Perbarui informasi, media, dan pengaturan platform event.
          </p>
        </div>
      </div>

      <Suspense fallback={<FormSkeleton />}>
        <EditEventSection params={params} />
      </Suspense>
    </div>
  );
}

async function EditEventSection({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connection();

  const result = await getEventAction({ eventId: id });

  if (!result.success) {
    return (
      <div className="space-y-4">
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
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Event tidak dapat diedit</AlertTitle>
          <AlertDescription>{result.error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const event = result.data;

  return (
    <EventForm
      mode="edit"
      tenantId={event.tenantId}
      eventId={event.id}
      expectedVersion={event.version}
      defaultValues={{
        title: event.title,
        description: event.description ?? "",
        type: event.type,
        startAt: formatDateTimeLocal(event.startAt, event.timezone),
        endAt: formatDateTimeLocal(event.endAt, event.timezone),
        quota: event.quota === null ? "" : String(event.quota),
        pricing: event.isPaid ? "PAID" : "FREE",
        price: event.isPaid ? String(Number(event.price)) : "",
        isPublic: event.isPublic,
        coverImageUrl: event.coverImageUrl,
        virtualBackgroundUrl: event.virtualBackgroundUrl,
        onlinePlatform: event.onlinePlatform ?? "",
        meetingUrl: event.meetingUrl ?? "",
        meetingPassword: event.meetingPassword ?? "",
      }}
    />
  );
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
