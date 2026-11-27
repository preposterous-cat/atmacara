export interface WorkspaceSearchItem {
  id: string;
  title: string;
  description: string;
  href: string;
  kind: "event" | "page";
}

/**
 * Static destinations used by the command palette before a query is typed.
 *
 * Only routes that exist for every dashboard viewer live here. Role-specific
 * destinations (for example `/admin`) are added by the search action after it
 * has checked the session.
 */
export const WORKSPACE_PAGES: readonly WorkspaceSearchItem[] = [
  {
    id: "page:events",
    title: "Semua event",
    description: "Daftar dan status seluruh event",
    href: "/dashboard",
    kind: "page",
  },
  {
    id: "page:new-event",
    title: "Buat event",
    description: "Mulai event baru",
    href: "/dashboard/events/new",
    kind: "page",
  },
  {
    id: "page:tickets",
    title: "Tiket Saya",
    description: "Tiket, QR check-in, dan riwayat",
    href: "/my-tickets",
    kind: "page",
  },
  {
    id: "page:catalog",
    title: "Jelajahi event",
    description: "Katalog event publik",
    href: "/events",
    kind: "page",
  },
  {
    id: "page:home",
    title: "Situs publik",
    description: "Halaman utama Atmacara",
    href: "/",
    kind: "page",
  },
];
