import { Suspense, type ReactNode } from "react";

import { RoleNav } from "@/components/auth/role-nav";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { NotificationBellSkeleton } from "@/components/dashboard/notification-bell";
import { ProfileMenuSkeleton } from "@/components/dashboard/profile-menu";
import { SidebarNavSkeleton } from "@/components/dashboard/sidebar-nav";
import { HeaderNotifications } from "./header-notifications";
import { SidebarNavigation } from "./sidebar-navigation";
import { SidebarProfile } from "./sidebar-profile";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <DashboardShell
      roleNav={
        <Suspense fallback={null}>
          <RoleNav current="dashboard" only={["admin"]} />
        </Suspense>
      }
      navigation={
        <Suspense fallback={<SidebarNavSkeleton />}>
          <SidebarNavigation />
        </Suspense>
      }
      profile={
        <Suspense fallback={<ProfileMenuSkeleton />}>
          <SidebarProfile />
        </Suspense>
      }
      headerNotifications={
        <Suspense fallback={<NotificationBellSkeleton />}>
          <HeaderNotifications />
        </Suspense>
      }
      headerProfile={
        <Suspense fallback={<ProfileMenuSkeleton variant="header" />}>
          <SidebarProfile variant="header" />
        </Suspense>
      }
    >
      {children}
    </DashboardShell>
  );
}
