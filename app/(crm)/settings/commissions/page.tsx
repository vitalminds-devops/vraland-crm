import { Download } from "lucide-react";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { buttonVariants } from "@/components/ui/button";
import { CommissionBoard } from "@/features/settings/components/roles/commission-board";
import { SettingsNav } from "@/features/settings/components/settings-nav";
import { listRoleCommissions } from "@/features/settings/queries/settings.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function CommissionsPage() {
  const context = await requirePagePermission("settings.commissions");
  const { roles, links } = await listRoleCommissions();

  return (
    <PageContainer>
      <PageHeader
        title="Commissions"
        description="What each role earns on a won lead."
        actions={
          <a
            href="/api/settings/commissions/export"
            className={buttonVariants({ variant: "secondary" })}
          >
            <Download aria-hidden="true" className="mr-2 h-4 w-4" />
            Export
          </a>
        }
      />
      <SettingsNav permissions={context.permissions} current="/settings/commissions" />
      <CommissionBoard roles={roles} links={links} />
    </PageContainer>
  );
}
