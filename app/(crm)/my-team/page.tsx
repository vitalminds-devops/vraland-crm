import { ContactRound, KanbanSquare, UserCheck, UsersRound } from "lucide-react";
import { redirect } from "next/navigation";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { ListCard } from "@/components/common/list-card";
import { DotBadge, type DotBadgeTone } from "@/components/ui/dot-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { manilaDateTime } from "@/lib/utils/manila-time";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { avatarSrc } from "@/features/account/lib/avatar";
import { listMyTeam } from "@/features/team/queries/team.queries";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewTeam } from "@/lib/permissions/policy";

const statusTone: Record<string, DotBadgeTone> = {
  active: "green",
  invited: "amber",
  suspended: "amber",
  deactivated: "gray",
};

/** A Broker's own team: everyone who reports to them. */
export default async function MyTeamPage() {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  if (!canViewTeam(context)) redirect("/forbidden");
  const team = await listMyTeam();
  const active = team.filter((member) => member.status === "active").length;
  const leads = team.reduce((sum, member) => sum + member.leads, 0);
  const open = team.reduce((sum, member) => sum + member.openOpportunities, 0);

  return (
    <PageContainer>
      <PageHeader title="My team" description="People who report to you." />

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="People"
          value={team.length.toLocaleString()}
          detail="Reporting to you"
          icon={UsersRound}
        />
        <StatCard
          label="Active"
          value={active.toLocaleString()}
          detail={team.length - active ? `${team.length - active} inactive` : "All active"}
          icon={UserCheck}
        />
        <StatCard
          label="Leads"
          value={leads.toLocaleString()}
          detail="Assigned to your team"
          icon={ContactRound}
        />
        <StatCard
          label="Open opportunities"
          value={open.toLocaleString()}
          detail="In progress"
          icon={KanbanSquare}
        />
      </div>

      {team.length ? (
        <div className="mt-6 flex flex-col gap-3">
          <p className="px-1 text-[12.5px] text-muted-foreground tabular-nums">
            {team.length} {team.length === 1 ? "person" : "people"}
          </p>
          <ul className="space-y-3">
            {team.map((member) => (
              <ListCard
                key={member.id}
                leading={
                  <InitialsAvatar
                    className="size-10"
                    initials={`${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase()}
                    src={avatarSrc(member.id, member.avatarUrl)}
                  />
                }
                title={`${member.firstName} ${member.lastName}`}
                badge={
                  <DotBadge tone={statusTone[member.status] ?? "gray"}>
                    {member.status.charAt(0).toUpperCase() + member.status.slice(1)}
                  </DotBadge>
                }
                meta={[
                  member.roleNames ?? "No role",
                  <a
                    key="email"
                    href={`mailto:${member.email}`}
                    className="truncate text-primary hover:underline"
                  >
                    {member.email}
                  </a>,
                  member.phone && (
                    <a key="phone" href={`tel:${member.phone}`} className="hover:underline">
                      {member.phone}
                    </a>
                  ),
                  `Last sign-in: ${member.lastLoginAt ? manilaDateTime(member.lastLoginAt) : "Never"}`,
                ]}
                figure={{
                  value: (
                    <>
                      <span className="text-[15px] font-semibold text-foreground">
                        {member.leads.toLocaleString()}
                      </span>{" "}
                      {member.leads === 1 ? "lead" : "leads"}
                    </>
                  ),
                  aside: `${member.openOpportunities.toLocaleString()} open ${
                    member.openOpportunities === 1 ? "opportunity" : "opportunities"
                  }`,
                }}
              />
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-border/60 bg-card">
          <EmptyState
            icon={UsersRound}
            title="No team members yet"
            description="No one reports to you."
          />
        </div>
      )}
    </PageContainer>
  );
}
