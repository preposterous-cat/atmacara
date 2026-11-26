"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Archive, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { archiveEventAction, closeRegistrationAction } from "@/actions/event";
import { Button } from "@/components/ui/button";
import type { EventStatus } from "@/lib/generated/prisma/enums";

export function EventStatusActions({ eventId, status }: { eventId: string; status: EventStatus }) {
  const router = useRouter();
  const [action, setAction] = useState<"close" | "archive" | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!action) return;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAction(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [action]);

  const isClose = action === "close";
  const canClose = status === "PUBLISHED" || status === "ONGOING";
  const canArchive = status !== "ARCHIVED";
  if (!canClose && !canArchive) return null;

  async function confirmAction() {
    if (!action) return;
    setIsSubmitting(true);
    const result = isClose
      ? await closeRegistrationAction({ eventId })
      : await archiveEventAction({ eventId });
    setIsSubmitting(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setAction(null);
    toast.success(isClose ? "Pendaftaran event ditutup." : "Event berhasil diarsipkan.");
    if (isClose) {
      router.refresh();
    } else {
      router.push("/dashboard/events");
    }
  }

  return (
    <>
      {canClose ? <Button type="button" variant="outline" onClick={() => setAction("close")} className="border-saffron bg-buttercream text-saffron hover:bg-saffron hover:text-white">Tutup pendaftaran</Button> : null}
      {canArchive ? <Button type="button" variant="ghost" onClick={() => setAction("archive")}><Archive className="size-4" />Arsipkan</Button> : null}
      {action ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-ink/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAction(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="event-action-title" aria-describedby="event-action-description" className="w-full max-w-md rounded-2xl border border-line bg-paper-white p-6 shadow-paper">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="event-action-title" className="font-heading text-lg font-semibold text-forest-ink">{isClose ? "Tutup pendaftaran?" : "Arsipkan event?"}</h2>
                <p id="event-action-description" className="mt-2 text-sm leading-6 text-lichen-gray">{isClose ? "Peserta baru tidak dapat mendaftar lagi, tetapi halaman publik dan data event tetap tersedia." : "Event akan dikeluarkan dari daftar aktif dan tidak dapat dipulihkan melalui alur biasa."}</p>
              </div>
              <button type="button" aria-label="Tutup konfirmasi" onClick={() => setAction(null)} className="rounded-full p-1 text-mist hover:bg-sage-glow hover:text-forest-ink"><X className="size-5" /></button>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button ref={cancelRef} type="button" variant="outline" onClick={() => setAction(null)} disabled={isSubmitting}>Batal</Button>
              <Button type="button" variant={isClose ? "default" : "destructive"} onClick={() => void confirmAction()} disabled={isSubmitting}>{isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}{isClose ? "Ya, tutup pendaftaran" : "Ya, arsipkan event"}</Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
