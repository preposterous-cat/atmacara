"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarRange,
  CornerDownLeft,
  FileText,
  Loader2,
  Search,
} from "lucide-react";

import { searchWorkspaceAction } from "@/actions/workspace-search";
import {
  WORKSPACE_PAGES,
  type WorkspaceSearchItem,
} from "@/lib/workspace-search";
import { cn } from "@/lib/utils";

const MIN_QUERY_LENGTH = 2;

/**
 * Header search: a compact trigger that opens a command palette.
 *
 * The palette searches the active tenant's events through a Server Action and
 * always offers the workspace pages that really exist. It opens with Cmd+K or
 * Ctrl+K, supports arrow keys plus Enter, and never renders dead destinations.
 */
export function GlobalSearch() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<WorkspaceSearchItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length >= MIN_QUERY_LENGTH;
  // While the first results are in flight the quick links stay on screen, so
  // the palette never turns into an empty panel on a slow connection.
  const isAwaitingResults =
    isSearching && (isLoading || !hasSearched) && results.length === 0;
  const showQuickLinks = !isSearching || isAwaitingResults;
  const visibleItems: readonly WorkspaceSearchItem[] = showQuickLinks
    ? WORKSPACE_PAGES
    : results;

  const openPalette = useCallback(() => {
    triggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setQuery("");
    setResults([]);
    setIsLoading(false);
    setHasSearched(false);
    setError(null);
    setActiveIndex(0);
    setIsOpen(true);
  }, []);

  const closePalette = useCallback((restoreFocus = true) => {
    setIsOpen(false);

    const trigger = triggerRef.current;

    if (restoreFocus && trigger && document.contains(trigger)) {
      window.setTimeout(() => trigger.focus(), 0);
    }
  }, []);

  // Cmd+K on macOS, Ctrl+K elsewhere.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        openPalette();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openPalette]);

  // Focus the input and lock background scrolling while the palette is open.
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  // Debounced server search. Empty and one-character queries keep the quick
  // links visible instead of hitting the database.
  useEffect(() => {
    if (!isOpen) return;

    const value = query.trim();

    if (value.length < MIN_QUERY_LENGTH) return;

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await searchWorkspaceAction({ query: value });

        if (cancelled) return;

        if (result.success) {
          setResults(result.data);
          setActiveIndex(0);
        } else {
          setResults([]);
          setError(result.error);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setError("Pencarian gagal. Periksa koneksi lalu coba lagi.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
          setHasSearched(true);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, query]);

  // Keep the keyboard cursor inside the scroll area.
  useEffect(() => {
    if (!isOpen) return;

    const active = document.getElementById(`search-option-${activeIndex}`);
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen]);

  function handleDialogKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePalette();
      return;
    }

    // Keep Tab inside the modal palette.
    if (event.key === "Tab") {
      const focusable = Array.from(
        event.currentTarget.querySelectorAll<HTMLElement>(
          'input, a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }

      return;
    }

    if (visibleItems.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % visibleItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        (current) =>
          (current - 1 + visibleItems.length) % visibleItems.length,
      );
    } else if (event.key === "Enter") {
      // Enter must not open a quick link while the typed query is still
      // resolving; that would navigate somewhere the user did not choose.
      if (isSearching && showQuickLinks) {
        event.preventDefault();
        return;
      }

      const item = visibleItems[activeIndex];

      if (item) {
        event.preventDefault();
        closePalette(false);
        router.push(item.href);
      }
    }
  }

  const showEmptyState =
    isSearching && hasSearched && !isLoading && results.length === 0 && !error;

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label="Cari event atau halaman"
        aria-keyshortcuts="Meta+K Control+K"
        className="hidden h-9 w-[220px] items-center gap-2 rounded-lg border border-line bg-parchment/70 px-3 text-sm text-mist transition-colors hover:border-line-strong hover:bg-parchment xl:w-[300px] md:flex"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate text-left">Cari event atau halaman</span>
        <kbd className="shrink-0 rounded border border-line bg-paper-white px-1.5 py-0.5 text-[10px] leading-none font-medium text-stone">
          ⌘K
        </kbd>
      </button>

      <button
        type="button"
        onClick={openPalette}
        aria-label="Cari event atau halaman"
        className="inline-flex size-9 items-center justify-center rounded-full text-lichen-gray transition-colors hover:bg-parchment hover:text-forest-ink md:hidden"
      >
        <Search className="size-5" aria-hidden />
      </button>

      {isOpen ? (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closePalette();
          }}
          className="fixed inset-0 z-[80] flex items-start justify-center bg-forest-ink/30 px-4 pt-[10vh] backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-search-title"
            onKeyDown={handleDialogKeyDown}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-paper-white shadow-2xl"
          >
            <h2 id="global-search-title" className="sr-only">
              Pencarian global
            </h2>
            <p aria-live="polite" className="sr-only">
              {isSearching
                ? isAwaitingResults
                  ? "Mencari event dan halaman."
                  : `${results.length} hasil ditemukan.`
                : "Akses cepat."}
            </p>
            <div className="flex h-14 items-center gap-3 border-b border-line px-4">
              <Search className="size-5 shrink-0 text-mist" aria-hidden />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => {
                  const value = event.target.value;

                  setQuery(value);
                  setResults([]);
                  setHasSearched(false);
                  setIsLoading(value.trim().length >= MIN_QUERY_LENGTH);
                  setError(null);
                  setActiveIndex(0);
                }}
                placeholder="Cari event atau halaman..."
                aria-label="Cari event atau halaman"
                aria-controls="global-search-results"
                aria-autocomplete="list"
                aria-activedescendant={
                  visibleItems.length > 0
                    ? `search-option-${activeIndex}`
                    : undefined
                }
                autoComplete="off"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-forest-ink outline-none placeholder:text-mist"
              />
              {isLoading ? (
                <Loader2
                  className="size-4 shrink-0 animate-spin text-mist"
                  aria-label="Mencari"
                />
              ) : (
                <kbd className="shrink-0 rounded border border-line bg-parchment px-1.5 py-0.5 text-[10px] leading-none font-medium text-stone">
                  Esc
                </kbd>
              )}
            </div>

            <div className="max-h-[min(60vh,380px)] overflow-y-auto p-2">
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <p className="text-[10px] font-medium tracking-[0.12em] text-mist uppercase">
                  {showQuickLinks ? "Akses cepat" : "Hasil pencarian"}
                </p>
                {isAwaitingResults ? (
                  <span className="flex items-center gap-1.5 text-[10px] text-mist">
                    <Loader2 className="size-3 animate-spin" aria-hidden />
                    Mencari
                  </span>
                ) : null}
              </div>

              {showEmptyState ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                  <Search className="size-5 text-mist" aria-hidden />
                  <p className="text-sm font-medium text-forest-ink">
                    Tidak ada hasil
                  </p>
                  <p className="text-xs text-lichen-gray">
                    Coba kata kunci judul event atau nama halaman.
                  </p>
                </div>
              ) : null}

              {error ? (
                <p className="px-3 py-6 text-center text-sm text-lichen-gray">
                  {error}
                </p>
              ) : null}

              {!showEmptyState && !error ? (
                <ul
                  id="global-search-results"
                  role="listbox"
                  aria-label={showQuickLinks ? "Akses cepat" : "Hasil pencarian"}
                  className="space-y-0.5"
                >
                  {visibleItems.map((item, index) => {
                    const isActive = index === activeIndex;
                    const Icon =
                      item.kind === "event" ? CalendarRange : FileText;

                    return (
                      <li
                        key={item.id}
                        id={`search-option-${index}`}
                        role="option"
                        aria-selected={isActive}
                      >
                        <Link
                          href={item.href}
                          onClick={() => closePalette(false)}
                          onMouseEnter={() => setActiveIndex(index)}
                          className={cn(
                            "flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors",
                            isActive ? "bg-parchment" : "hover:bg-parchment/60",
                          )}
                        >
                          <span
                            aria-hidden
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-lg",
                              item.kind === "event"
                                ? "bg-mint-surface text-deep-forest"
                                : "bg-lavender-surface text-forest-ink",
                            )}
                          >
                            <Icon className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-forest-ink">
                              {item.title}
                            </span>
                            <span className="block truncate text-xs text-lichen-gray">
                              {item.description}
                            </span>
                          </span>
                          {isActive ? (
                            <CornerDownLeft
                              className="size-3.5 shrink-0 text-mist"
                              aria-hidden
                            />
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-line bg-parchment/50 px-4 py-2 text-[11px] text-mist">
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-line bg-paper-white px-1 py-0.5 text-[10px]">
                  ↑
                </kbd>
                <kbd className="rounded border border-line bg-paper-white px-1 py-0.5 text-[10px]">
                  ↓
                </kbd>
                pilih
                <kbd className="ml-1 rounded border border-line bg-paper-white px-1 py-0.5 text-[10px]">
                  Enter
                </kbd>
                buka
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-line bg-paper-white px-1 py-0.5 text-[10px]">
                  Esc
                </kbd>
                tutup
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
