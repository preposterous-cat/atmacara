import type { VariantProps } from "class-variance-authority";
import { Download } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Download/open link for an event's virtual background.
 *
 * The asset lives in the public `event-assets` bucket, so a plain anchor is
 * enough (no signed URL). `download` is a hint: browsers ignore it for
 * cross-origin URLs, in which case the file opens in a new tab instead.
 *
 * Visible only to CONFIRMED attendees. The URL is resolved server-side and is
 * never part of `PublicEventDetail`, so anonymous visitors cannot obtain it.
 */
export function VirtualBackgroundButton({
  url,
  label = "Unduh virtual background",
  variant = "default",
  size = "default",
  className,
}: {
  url: string;
  label?: string;
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
  className?: string;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      download
      className={cn(
        buttonVariants({ variant, size }),
        "gap-1.5",
        className,
      )}
    >
      <Download className="size-4" />
      {label}
    </a>
  );
}
