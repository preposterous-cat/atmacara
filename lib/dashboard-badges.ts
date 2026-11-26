/**
 * Shared counter shape for the workspace chrome.
 *
 * Kept outside the database service so client components (sidebar, bell) can
 * import the type and derive labels without pulling in `server-only`.
 */
export interface SidebarBadges {
  pendingApprovals: number;
  draftEvents: number;
  pendingPayments: number;
}

export const EMPTY_SIDEBAR_BADGES: SidebarBadges = {
  pendingApprovals: 0,
  draftEvents: 0,
  pendingPayments: 0,
};
