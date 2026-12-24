import { ContactRound, KanbanSquare, UserCheck, UsersRound } from "lucide-react";
import { redirect } from "next/navigation";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { StatCard, StatStrip } from "@/components/common/stat-card";
import { ListCard } from "@/components/common/list-card";
import { ListToolbar } from "@/components/common/list-toolbar";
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
export default async function MyTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  if (!canViewTeam(context)) redirect("/forbidden");
  const team = await listMyTeam();
  const active = team.filter((member) => member.status === "active").length;
  const leads = team.reduce((sum, member) => sum + member.leads, 0);
  const open = team.reduce((sum, member) => sum + member.openOpportunities, 0);
  // A team is a few dozen people at most, so the search filters the loaded list by name, email,
  // phone or role. shortcut: in memory; move it into listMyTeam if teams grow into the hundreds.
  const search = (await searchParams).search?.trim() ?? "";
  const term = search.toLowerCase();
  const shown = term
    ? team.filter((member) =>
        [member.firstName, member.lastName, member.email, member.phone, member.roleNames]
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
    : team;

  return (
    <PageContainer>
      <PageHeader title="My team" description="People who report to you." />

      <StatStrip className="mt-6">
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
      </StatStrip>

      {team.length ? (
        <div className="mt-6 flex flex-col gap-3">
          <ListToolbar
            search={{ value: search, label: "Search my team", placeholder: "Search my team" }}
          />
          <p className="px-1 text-[12.5px] text-muted-foreground tabular-nums">
            {term ? `${shown.length} of ${team.length}` : team.length}{" "}
            {team.length === 1 ? "person" : "people"}
          </p>
          {term && !shown.length && (
            <p className="py-6 text-center text-[13px] text-muted-foreground">No one matches.</p>
          )}
          <ul className="space-y-3">
            {shown.map((member) => (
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
