import { getDashboardTenant } from "@/lib/auth/tenant";
import { Badge } from "@/components/ui/badge";

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  ORGANIZER: "Organizer",
  STAFF: "Staff",
  FINANCE: "Finance",
};

/**
 * Async server component. Reads cookies (through the Supabase session), so it
 * must stay inside a <Suspense> boundary in the dashboard layout.
 */
export async function TenantBadge() {
  const tenant = await getDashboardTenant();

  if (!tenant) {
    return (
      <span className="text-xs text-muted-foreground">Belum ada tenant</span>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 text-right">
        <p className="truncate text-sm font-medium">{tenant.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          /{tenant.slug}
        </p>
      </div>
      <Badge variant="outline">{ROLE_LABELS[tenant.role] ?? tenant.role}</Badge>
    </div>
  );
}
