import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { NotificationsPanel } from "@/features/notifications/components/notifications-panel";
import { getNotifications } from "@/features/notifications/queries/notification.queries";
import { manilaToday } from "@/lib/utils/manila-time";

export default async function NotificationsPage() {
  // Each person sees only their own notifications; the queries check what each list may show.
  const items = await getNotifications();
  return (
    <PageContainer className="max-w-3xl">
      <PageHeader
        title="Notifications"
        description="Due in the next 7 days or overdue"
        actions={<BackButton fallbackHref="/dashboard" label="Back" />}
      />
      <NotificationsPanel items={items} today={manilaToday()} />
    </PageContainer>
  );
}
