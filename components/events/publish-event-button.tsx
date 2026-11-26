"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, Rocket, X } from "lucide-react";
import { toast } from "sonner";

import { publishEventAction } from "@/actions/event";
import { Button } from "@/components/ui/button";

export function PublishEventButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [isPublishing, setIsPublishing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isConfirming) return;

    cancelRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsConfirming(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isConfirming]);

  async function handlePublish() {
    setIsPublishing(true);

    try {
      const result = await publishEventAction({ eventId });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Event berhasil dipublikasikan.");
      router.refresh();
    } catch {
      toast.error(
        "Tidak dapat menghubungi server. Periksa koneksi Anda lalu coba lagi.",
      );
    } finally {
      setIsPublishing(false);
    }
  }

  return (
    <>
      <Button onClick={() => setIsConfirming(true)} disabled={isPublishing}>
        {isPublishing ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />}
        {isPublishing ? "Mempublikasikan..." : "Publish Event"}
      </Button>

      {isConfirming ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest-ink/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsConfirming(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="publish-event-title"
            aria-describedby="publish-event-description"
            className="w-full max-w-md rounded-2xl border border-line bg-paper-white p-6 shadow-paper"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning/10 text-warning">
                  <AlertTriangle className="size-5" />
                </span>
                <div>
                  <h2 id="publish-event-title" className="font-heading text-lg font-semibold text-forest-ink">
                    Publikasikan event?
                  </h2>
                  <p id="publish-event-description" className="mt-2 text-sm leading-6 text-lichen-gray">
                    Event akan tersedia di halaman publik dan peserta dapat mulai mendaftar. Pastikan judul, jadwal, harga, kuota, dan informasi lainnya sudah benar.
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setIsConfirming(false)} aria-label="Tutup konfirmasi" className="rounded-full p-1 text-mist hover:bg-sage-glow hover:text-forest-ink">
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button ref={cancelRef} type="button" variant="outline" onClick={() => setIsConfirming(false)}>
                Batal
              </Button>
              <Button type="button" onClick={() => { setIsConfirming(false); void handlePublish(); }}>
                <Rocket className="size-4" />
                Ya, publikasikan
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
