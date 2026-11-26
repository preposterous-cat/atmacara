export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6" aria-label="Memuat peserta">
      <div className="h-16 w-64 animate-pulse rounded-lg bg-paper-white/70" />
      <div className="h-24 animate-pulse rounded-xl bg-paper-white/70" />
      <div className="h-96 animate-pulse rounded-xl bg-paper-white/70" />
    </div>
  );
}
