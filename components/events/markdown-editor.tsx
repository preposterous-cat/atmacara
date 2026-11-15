"use client";

import { useState } from "react";
import { Eye, PenLine } from "lucide-react";

import { MarkdownContent } from "@/components/events/markdown-content";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Lightweight Markdown editor: a plain textarea plus a rendered preview.
 * No toolbar or WYSIWYG dependency — the stored value is always plain Markdown
 * that can be sanitized and rendered safely on the public page.
 */
export function MarkdownEditor({
  id,
  name,
  value,
  onChange,
  onBlur,
  disabled,
  placeholder,
  invalid,
}: {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  placeholder?: string;
  invalid?: boolean;
}) {
  const [mode, setMode] = useState<"write" | "preview">("write");

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
        <button
          type="button"
          onClick={() => setMode("write")}
          aria-pressed={mode === "write"}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            mode === "write"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <PenLine className="size-3.5" />
          Tulis
        </button>
        <button
          type="button"
          onClick={() => setMode("preview")}
          aria-pressed={mode === "preview"}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            mode === "preview"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Eye className="size-3.5" />
          Pratinjau
        </button>
      </div>

      {mode === "write" ? (
        <Textarea
          id={id}
          name={name}
          rows={10}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          className="min-h-48"
        />
      ) : (
        <div className="min-h-48 rounded-lg border bg-card p-3">
          {value.trim() ? (
            <MarkdownContent content={value} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Belum ada deskripsi untuk dipratinjau.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
