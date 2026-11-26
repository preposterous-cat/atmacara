import { connection } from "next/server";

import { ProfileMenu } from "@/components/dashboard/profile-menu";
import { requireDashboardViewer } from "@/lib/auth/access";
import { listDashboardTenants } from "@/lib/auth/tenant";

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  ORGANIZER: "Organizer",
  STAFF: "Staff",
  FINANCE: "Finance",
};

/**
 * Async server component. Reads the session and tenant membership, so the
 * layout keeps it inside a <Suspense> boundary.
 *
 * `variant="header"` reuses the same profile data and account menu as the
 * sidebar, but renders a compact avatar trigger for the header.
 */
export async function SidebarProfile({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "header";
} = {}) {
  await connection();

  const viewer = await requireDashboardViewer();
  const tenants = await listDashboardTenants();

  return (
    <ProfileMenu
      name={viewer.user.name}
      email={viewer.user.email}
      roleLabel={ROLE_LABELS[viewer.tenant.role] ?? viewer.tenant.role}
      tenantName={viewer.tenant.name}
      tenantId={viewer.tenant.id}
      tenants={tenants}
      variant={variant}
    />
  );
}
