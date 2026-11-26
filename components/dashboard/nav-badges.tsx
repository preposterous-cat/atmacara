import { TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Notification marks for the sidebar.
 *
 * The animation is driven by a `key` on the changing value, so a fresh count
 * remounts the mark and replays the pop. That keeps the components stateless
 * and avoids an extra effect for every badge.
 */
export function NavCountBadge({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  if (value <= 0) return null;

  const display = value > 99 ? "99+" : String(value);

  return (
    <span
      key={value}
      title={label}
      className={cn(
        "inline-flex h-[18px] min-w-[18px] shrink-0 animate-badge-pop items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-none font-semibold text-white tabular-nums ring-1 ring-white/10 motion-reduce:animate-none",
      )}
    >
      <span aria-hidden>{display}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function NavDotBadge({ show, label }: { show: boolean; label: string }) {
  if (!show) return null;

  return (
    <span
      title={label}
      className="inline-flex shrink-0 animate-badge-pop items-center justify-center motion-reduce:animate-none"
    >
      <span
        aria-hidden
        className="size-2 rounded-full bg-sky-400 ring-2 ring-slate-900"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function NavWarningBadge({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  if (value <= 0) return null;

  return (
    <span
      title={label}
      className="inline-flex shrink-0 animate-badge-pop items-center justify-center text-amber-400 motion-reduce:animate-none"
    >
      <TriangleAlert className="size-4" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}
