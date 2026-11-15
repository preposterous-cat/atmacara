"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Rocket } from "lucide-react";
import { toast } from "sonner";

import { publishEventAction } from "@/actions/event";
import { Button } from "@/components/ui/button";

export function PublishEventButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [isPublishing, setIsPublishing] = useState(false);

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
    <Button onClick={handlePublish} disabled={isPublishing}>
      {isPublishing ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Rocket className="size-4" />
      )}
      {isPublishing ? "Mempublikasikan..." : "Publish Event"}
    </Button>
  );
}
