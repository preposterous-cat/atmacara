import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

import { PetalMark } from "@/components/site/brand-mark";
import { cn } from "@/lib/utils";

/**
 * Shared visual pieces for the auth screens. These stay free of client hooks so
 * both the server shell and the client forms can import them.
 */

/** Input treatment from the auth brief, translated onto the Lattice palette. */
export const AUTH_FIELD_CLASS =
  "h-12 rounded-xl border-line bg-parchment/60 pl-11 text-[15px] text-forest-ink shadow-none placeholder:text-mist focus-visible:border-forest-ink focus-visible:bg-paper-white focus-visible:ring-4 focus-visible:ring-forest-ink/10 aria-invalid:border-danger aria-invalid:ring-danger/20 md:text-[15px]";

/** 48px brand tile: halo frame with the petal mark on a paper centre. */
export function AuthLogo() {
  return (
    <div className="halo-gradient flex size-12 items-center justify-center rounded-2xl p-[3px] shadow-paper">
      <span className="flex size-full items-center justify-center rounded-[15px] bg-paper-white">
        <PetalMark className="size-7" />
      </span>
    </div>
  );
}

export function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.82-.07-1.6-.21-2.36H12v4.46h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.72Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.28a12 12 0 0 0 0 10.76l4.01-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.28 6.62l4.01 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function AuthDivider({ children }: { children: ReactNode }) {
  return (
    <div className="my-7 flex items-center gap-3">
      <span aria-hidden className="h-px flex-1 bg-line" />
      <span className="text-[11px] font-medium tracking-[0.14em] text-mist uppercase">
        {children}
      </span>
      <span aria-hidden className="h-px flex-1 bg-line" />
    </div>
  );
}

export function AuthError({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-blush-surface px-3.5 py-3 text-sm text-plum"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <div className="space-y-0.5">
        <p className="font-medium">{title}</p>
        <p className="text-[13px] leading-relaxed text-plum/85">{children}</p>
      </div>
    </div>
  );
}

export function SocialButton({
  label,
  glyph,
  isLoading,
  disabled,
  onClick,
}: {
  label: string;
  glyph: ReactNode;
  isLoading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-paper-white px-4 text-sm font-medium text-slate-700 transition-all",
        "hover:-translate-y-px hover:bg-parchment focus-visible:ring-4 focus-visible:ring-forest-ink/10 focus-visible:outline-none",
        "disabled:pointer-events-none disabled:opacity-60",
      )}
    >
      {glyph}
      {label}
      {isLoading ? <span className="sr-only">Memproses</span> : null}
    </button>
  );
}
