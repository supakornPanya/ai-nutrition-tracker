import { AdminDashboardView } from "@/components/admin/admin-dashboard-view";
import { getPageAdminContext } from "@/lib/admin-auth";
import { getAdminOverviewData, getAdminUsersData } from "@/lib/admin-data";
import { getAdminEmail } from "@/lib/env";

export default async function AdminPage() {
  const { adminClient, user } = await getPageAdminContext();

  const [initialOverview, initialUsers] = await Promise.all([
    getAdminOverviewData(adminClient),
    getAdminUsersData(adminClient, { page: 1, limit: 20, role: "all" }),
  ]);

  return (
    <AdminDashboardView
      initialOverview={initialOverview}
      initialUsers={initialUsers}
      currentUserId={user.id}
      primaryAdminEmail={getAdminEmail()}
    />
  );
}
