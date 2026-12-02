import { CrmShell } from "@/components/layout/crm-shell";
import { crmNavigation } from "@/components/layout/navigation";
import {
  getAuthorizationContext,
  getCurrentOrganization,
  getCurrentUser,
} from "@/lib/permissions/authorization";
import { canViewBilling, canViewTeam, hasPermission } from "@/lib/permissions/policy";
import { redirect } from "next/navigation";
import { avatarSrc } from "@/features/account/lib/avatar";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { getNotifications } from "@/features/notifications/queries/notification.queries";
import { manilaToday } from "@/lib/utils/manila-time";

export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  const [user, organization, notifications] = await Promise.all([
    getCurrentUser(),
    getCurrentOrganization(),
    getNotifications(),
  ]);
  const navigation = crmNavigation.filter((item) =>
    item.href === "/billing" || item.href === "/payments"
      ? canViewBilling(context)
      : item.href === "/my-team"
        ? canViewTeam(context)
        : (typeof item.permission === "string" ? [item.permission] : item.permission).some(
            (permission) => hasPermission(context, permission),
          ),
  );
  const name = `${user.firstName} ${user.lastName}`;
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
  return (
    <CrmShell
      navigation={navigation}
      user={{
        name,
        initials,
        avatar: avatarSrc(user.id, user.avatarUrl),
        role: context.roles[0]?.replaceAll("-", " ") ?? "Team member",
      }}
      organization={organization.name}
      notifications={<NotificationBell items={notifications} today={manilaToday()} />}
    >
      {children}
    </CrmShell>
  );
}
