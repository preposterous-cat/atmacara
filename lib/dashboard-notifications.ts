import type { SidebarBadges } from "@/lib/dashboard-badges";

export type NotificationTone = "danger" | "warning" | "info";

export interface DashboardNotification {
  id: "pending-approvals" | "draft-events" | "pending-payments";
  count: number;
  title: string;
  description: string;
  href: string;
  tone: NotificationTone;
}

/**
 * Turns the live workspace counters into notification groups.
 *
 * There is no notifications table yet, so the bell intentionally reports
 * outstanding work instead of inventing a read/unread state. Once a real feed
 * exists, this function can be replaced without touching the bell chrome.
 */
export function getDashboardNotifications(
  badges: SidebarBadges,
): DashboardNotification[] {
  const items: DashboardNotification[] = [];

  if (badges.pendingApprovals > 0) {
    items.push({
      id: "pending-approvals",
      count: badges.pendingApprovals,
      title: "Pendaftaran menunggu persetujuan",
      description: `${badges.pendingApprovals} pendaftaran perlu ditinjau.`,
      href: "/dashboard",
      tone: "danger",
    });
  }

  if (badges.draftEvents > 0) {
    items.push({
      id: "draft-events",
      count: badges.draftEvents,
      title: "Event masih draft",
      description: `${badges.draftEvents} event belum diterbitkan.`,
      href: "/dashboard",
      tone: "warning",
    });
  }

  if (badges.pendingPayments > 0) {
    items.push({
      id: "pending-payments",
      count: badges.pendingPayments,
      title: "Tiket menunggu pembayaran",
      description: `${badges.pendingPayments} tiket belum selesai dibayar.`,
      href: "/my-tickets",
      tone: "info",
    });
  }

  return items;
}

export function getNotificationTotal(
  items: readonly DashboardNotification[],
): number {
  return items.reduce((total, item) => total + item.count, 0);
}
