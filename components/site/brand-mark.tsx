/**
 * Lattice-style petal mark: four pastel petals around a forest-ink centre.
 * Used in the public navigation and footer as the brand's only decorative glyph.
 */
export function PetalMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <circle cx="16" cy="9.4" r="6.1" fill="#cdface" />
      <circle cx="22.6" cy="16" r="6.1" fill="#e4f7f9" />
      <circle cx="16" cy="22.6" r="6.1" fill="#e1e1fa" />
      <circle cx="9.4" cy="16" r="6.1" fill="#fff3c2" />
      <circle cx="16" cy="16" r="3.2" fill="#001f1f" />
    </svg>
  );
}
