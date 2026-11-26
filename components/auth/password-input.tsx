"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";

import { AUTH_FIELD_CLASS } from "@/components/auth/auth-ui";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Password field with a leading padlock and a trailing visibility toggle.
 * Keeps the same value/onChange contract as the plain Input it replaces.
 */
export function PasswordInput({
  id,
  value,
  onChange,
  disabled,
  autoComplete,
  placeholder,
  minLength,
  maxLength,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-mist" />
      <Input
        id={id}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        minLength={minLength}
        maxLength={maxLength}
        required
        className={cn(AUTH_FIELD_CLASS, "pr-11")}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
        aria-pressed={visible}
        className="absolute top-1/2 right-2.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-mist transition-colors hover:text-forest-ink focus-visible:ring-2 focus-visible:ring-forest-ink/20 focus-visible:outline-none"
      >
        {visible ? (
          <EyeOff className="size-[18px]" />
        ) : (
          <Eye className="size-[18px]" />
        )}
      </button>
    </div>
  );
}
