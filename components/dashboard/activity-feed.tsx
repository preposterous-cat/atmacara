import Link from "next/link";

export type ActivityItem = {
  id: string;
  name: string;
  avatarUrl: string | null;
  action: string;
  timestamp: string;
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";
}

function relativeTime(timestamp: string) {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000),
  );

  if (elapsedSeconds < 60) return "baru saja";
  const minutes = Math.floor(elapsedSeconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export function ActivityFeed({ items }: { items: ActivityItem[] }) {
  return (
    <section className="flex min-h-0 flex-col rounded-lg bg-paper-white p-5 shadow-paper sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-medium text-forest-ink">
            Aktivitas Terbaru
          </h2>
          <p className="mt-1 text-sm text-lichen-gray">Aktivitas terbaru di ruang kerja.</p>
        </div>
      </div>

      <div className="mt-4 max-h-[330px] overflow-y-auto rounded-md">
        {items.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-lichen-gray">
            Belum ada aktivitas.
          </p>
        ) : (
          <div className="divide-y divide-line/60">
            {items.map((item, index) => (
              <div
                key={item.id}
                className={`flex items-start gap-3 px-3 py-3 ${index % 2 === 0 ? "bg-parchment/60" : "bg-paper-white"}`}
              >
                {item.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.avatarUrl}
                    alt=""
                    className="size-8 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sage-glow text-xs font-semibold text-deep-forest">
                    {getInitials(item.name)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-5 text-forest-ink">
                    <span className="font-medium">{item.name}</span>{" "}
                    <span className="text-lichen-gray">{item.action}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-stone">{relativeTime(item.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Link
        href="/dashboard/activity"
        className="mt-4 border-t border-line pt-4 text-sm font-medium text-deep-teal hover:underline"
      >
        Lihat semua
      </Link>
    </section>
  );
}
