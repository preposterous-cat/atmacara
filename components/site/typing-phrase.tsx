"use client";

import { useEffect, useState } from "react";

const PHRASES = ["Pemerintah.", "Kampus.", "Korporasi.", "Organizer."] as const;

const TYPE_MS = 75;
const DELETE_MS = 38;
const HOLD_MS = 1500;
// The very first phrase is already fully typed in the server HTML, so it only
// needs a short beat before the carousel visibly starts moving.
const FIRST_HOLD_MS = 550;
const BETWEEN_MS = 280;

/**
 * Hero audience word with a typewriter effect.
 *
 * The first render shows a complete phrase so the static HTML is meaningful
 * and hydration has nothing to reconcile. Motion only starts after mount, and
 * `prefers-reduced-motion` swaps in a plain static phrase.
 */
export function TypingPhrase() {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(PHRASES[0].length);
  const [deleting, setDeleting] = useState(false);
  const [cycled, setCycled] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);

    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // Start on a random audience word (never the first one) after hydration so a
  // refresh opens on a different instansi instead of always "Pemerintah.". The
  // state update is deferred to a task callback to avoid a cascading render
  // inside the effect body.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const start = 1 + Math.floor(Math.random() * (PHRASES.length - 1));
      setIndex(start);
      setLength(PHRASES[start].length);
      setDeleting(false);
      setCycled(false);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;

    const phrase = PHRASES[index];

    if (!deleting && length === phrase.length) {
      const timeout = window.setTimeout(
        () => setDeleting(true),
        cycled ? HOLD_MS : FIRST_HOLD_MS,
      );
      return () => window.clearTimeout(timeout);
    }

    if (deleting && length === 0) {
      const timeout = window.setTimeout(() => {
        setDeleting(false);
        setCycled(true);
        setIndex((current) => (current + 1) % PHRASES.length);
      }, BETWEEN_MS);
      return () => window.clearTimeout(timeout);
    }

    const timeout = window.setTimeout(
      () => setLength((current) => current + (deleting ? -1 : 1)),
      deleting ? DELETE_MS : TYPE_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [cycled, deleting, index, length, reducedMotion]);

  if (reducedMotion) {
    return <span className="text-deep-forest">Instansi &amp; Korporasi.</span>;
  }

  return (
    <span className="text-deep-forest">
      <span aria-hidden="true">{PHRASES[index].slice(0, length)}</span>
      <span
        aria-hidden="true"
        className="ml-1 inline-block h-[0.72em] w-[3px] animate-caret rounded-full bg-deep-forest align-baseline"
      />
    </span>
  );
}
