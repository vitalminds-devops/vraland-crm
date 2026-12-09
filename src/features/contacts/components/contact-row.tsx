"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  ChevronRight,
  Eye,
  FileText,
  Pencil,
  Users,
} from "lucide-react";
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { RowActionsMenu, type MenuSection } from "@/components/ui/row-actions-menu";
import { notify } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { CONTACT_LIST_GRID, STAGE_SEGMENTS, shortDate, stageProgress } from "../lib/contact-list";
import type { ContactOpportunity } from "../lib/contact-stage-sql";
import { formatDate, getRelativeTime, formatContactName } from "../lib/helpers";
import { getUserFacingMessage } from "@/lib/error-handler";

export type Contact = {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  email: string | null;
  mobilePhone1: string | null;
  mobilePhone2: string | null;
  mobilePhone3: string | null;
  preferredContactMethods: readonly string[];
  employmentType: string | null;
  lifecycleStage: string | null;
  pipelineStage: string | null;
  stageProbability: number | null;
  agentUserId?: string | null;
  assignedFirstName: string | null;
  assignedLastName: string | null;
  /** The Agent's roles, shown under their name. */
  assignedRoles?: string | null;
  brokerUserId?: string | null;
  brokerFirstName: string | null;
  brokerLastName: string | null;
  approvalStatus: string;
  createdAt: Date | string;
  contactCode?: string;
  /** Every opportunity of the contact, for the stage column. */
  opportunities?: readonly ContactOpportunity[];
};

const segmentTone = {
  lead: "bg-brand-4",
  open: "bg-amber-500",
  won: "bg-emerald-500",
  closed: "bg-red-500/60",
} as const;

/** One opportunity's stage: a four-part bar and its name, with its outcome in colour. */
function StageBar({
  opportunity,
  labelled,
}: {
  opportunity: ContactOpportunity;
  labelled: boolean;
}) {
  const progress = stageProgress(opportunity);
  return (
    <div className="min-w-0">
      <div
        role="progressbar"
        aria-label={`Stage progress${opportunity.place ? `, ${opportunity.place}` : ""}`}
        aria-valuemin={0}
        aria-valuemax={STAGE_SEGMENTS}
        aria-valuenow={progress.filled}
        className="flex w-40 max-w-full gap-1"
      >
        {Array.from({ length: STAGE_SEGMENTS }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              index < progress.filled ? segmentTone[progress.tone] : "bg-muted-foreground/15",
            )}
          />
        ))}
      </div>
      <p className="mt-1 truncate text-[13px] text-muted-foreground">
        {/* A lost or cancelled stage's name ("Closed") says nothing its outcome doesn't. */}
        {progress.tone !== "closed" && (
          <span className="font-medium text-foreground">{progress.name}</span>
        )}
        {progress.outcome && (
          <span
            className={cn(
              "font-medium",
              progress.outcome === "Won"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400",
            )}
          >
            {progress.tone === "won" && " · "}
            {progress.outcome}
          </span>
        )}
        {labelled && opportunity.place && ` · ${opportunity.place}`}
      </p>
    </div>
  );
}

/** Every opportunity the contact has, one bar each; named by development when there are several. */
function StageCell({ opportunities }: { opportunities: readonly ContactOpportunity[] }) {
  return (
    <div className="flex min-w-0 basis-full flex-col gap-2 lg:basis-auto">
      {opportunities.length ? (
        opportunities.map((opportunity, index) => (
          <StageBar key={index} opportunity={opportunity} labelled={opportunities.length > 1} />
        ))
      ) : (
        <p className="text-sm text-muted-foreground">No opportunity</p>
      )}
    </div>
  );
}

type ContactRowProps = {
  contact: Contact;
  canEdit?: boolean;
  canViewDocuments?: boolean;
  /** Holds deals.change_stage, which the Move to Opportunity form needs. */
  canMoveToOpportunity?: boolean;
  canArchive?: boolean;
  canReassign?: boolean;
  onReassignBroker?: (contactId: string) => void;
};

export function ContactRow({
  contact,
  canEdit = false,
  canViewDocuments = false,
  canMoveToOpportunity = false,
  canArchive = false,
  canReassign = false,
  onReassignBroker,
}: ContactRowProps) {
  const router = useRouter();
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const displayName = formatContactName(contact);
  const createdDate =
    typeof contact.createdAt === "string" ? new Date(contact.createdAt) : contact.createdAt;
  // Captured once per mount so render stays pure.
  const [now] = useState(Date.now);
  const isNew =
    !isNaN(createdDate.getTime()) && now - createdDate.getTime() < 7 * 24 * 60 * 60 * 1000;
  const assignedAgent = [contact.assignedFirstName, contact.assignedLastName]
    .filter(Boolean)
    .join(" ");
  const broker = [contact.brokerFirstName, contact.brokerLastName].filter(Boolean).join(" ");
  // Someone with no team lead leads their own contacts; that isn't worth a line.
  const teamLead =
    assignedAgent &&
    (contact.agentUserId && contact.brokerUserId
      ? contact.agentUserId !== contact.brokerUserId
      : broker !== assignedAgent)
      ? broker
      : "";

  // The deal page opens the Move to Opportunity form for its lead from this link.
  const lead = canMoveToOpportunity
    ? contact.opportunities?.find((opportunity) => opportunity.slug === "leads")
    : undefined;

  const handleArchive = async () => {
    setShowArchiveConfirm(true);
  };

  const confirmArchive = async () => {
    setIsArchiving(true);
    try {
      const { archiveContact } = await import("../actions/contact.actions");
      const result = await archiveContact(contact.id);
      if (result.success) {
        notify("Contact archived.", "success");
        setShowArchiveConfirm(false);
        router.refresh();
      } else {
        notify(result.error.message || "Couldn't archive contact.", "error");
      }
    } catch (error) {
      notify(getUserFacingMessage(error), "error");
    } finally {
      setIsArchiving(false);
    }
  };

  const buildContactMenuSections = (): MenuSection[] => {
    const sections: MenuSection[] = [
      {
        label: "View",
        items: [
          {
            label: "View contact",
            icon: <Eye />,
            href: `/contacts/${contact.id}`,
            asChild: true,
          },
          ...(canViewDocuments
            ? [
                {
                  label: "Documents",
                  icon: <FileText />,
                  href: `/contacts/${contact.id}/documents`,
                  asChild: true,
                },
              ]
            : []),
        ],
      },
      {
        label: "",
        items: [
          ...(canEdit
            ? [
                {
                  label: "Edit contact",
                  icon: <Pencil />,
                  href: `/contacts/${contact.id}/edit`,
                  asChild: true,
                },
              ]
            : []),
          ...(canReassign
            ? [
                {
                  label: "Reassign team lead",
                  icon: <Users />,
                  onSelect: () => onReassignBroker?.(contact.id),
                },
              ]
            : []),
          ...(canArchive
            ? [
                {
                  label: "Archive",
                  icon: <Archive />,
                  onSelect: () => handleArchive(),
                  destructive: true,
                },
              ]
            : []),
        ],
      },
    ];

    return sections;
  };

  return (
    <>
      <li
        className={cn(
          "group relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-muted/30 lg:px-5",
          CONTACT_LIST_GRID,
        )}
      >
        <Link
          href={`/contacts/${contact.id}`}
          aria-label={`Open ${displayName}`}
          className="absolute inset-0 z-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        />
        <div className="min-w-0 basis-full lg:basis-auto">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="text-[15px] font-semibold break-words text-foreground group-hover:text-primary">
              {displayName}
            </span>
            {isNew && <span className="text-[13px] font-medium text-brand-4">New</span>}
          </p>
          <p className="truncate text-[13px] text-muted-foreground">
            {contact.employmentType ?? "No employment set"}
          </p>
        </div>
        <StageCell opportunities={contact.opportunities ?? []} />
        <p className="text-[13px] lg:text-sm">
          <span className="text-muted-foreground lg:sr-only">Assigned to: </span>
          {assignedAgent ? (
            <>
              <span className="font-medium text-foreground">{assignedAgent}</span>
              {contact.assignedRoles && (
                <span className="block truncate text-[12.5px] text-muted-foreground max-lg:inline max-lg:before:content-['_·_']">
                  {contact.assignedRoles}
                </span>
              )}
              {teamLead && (
                <span className="block truncate text-[12.5px] text-muted-foreground max-lg:inline max-lg:before:content-['_·_']">
                  Team lead: {teamLead}
                </span>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">Unassigned</span>
          )}
        </p>
        <p className="text-[13px] text-muted-foreground tabular-nums">
          <span className="lg:sr-only">Added </span>
          <time
            dateTime={new Date(contact.createdAt).toISOString()}
            title={`${formatDate(contact.createdAt)} · ${getRelativeTime(contact.createdAt)}`}
          >
            {shortDate(contact.createdAt)}
          </time>
        </p>
        <div className="relative z-10 ml-auto flex items-center justify-end gap-2">
          {/* One action per row: a lead's next step replaces Open; the row still opens it. */}
          {lead ? (
            <ButtonLink
              href={`/deals/${lead.dealId}?opportunityDraft=${lead.dealId}`}
              size="sm"
              className="gap-1 whitespace-nowrap"
            >
              Move to Opportunity
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </ButtonLink>
          ) : (
            <ButtonLink
              href={`/contacts/${contact.id}`}
              variant="secondary"
              size="sm"
              className="gap-1 bg-primary/10 text-primary hover:bg-primary/15"
            >
              Open
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </ButtonLink>
          )}
          <RowActionsMenu
            ariaLabel={`Actions for ${displayName}`}
            sections={buildContactMenuSections()}
          />
        </div>
      </li>

      {showArchiveConfirm && (
        <Dialog
          open={showArchiveConfirm}
          onOpenChange={(next) => {
            if (!next) setShowArchiveConfirm(false);
          }}
        >
          <DialogPortal>
            <DialogOverlay className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4">
              <DialogPopup className="w-full max-w-md rounded-xl border border-border/60 bg-card p-5 shadow-2xl">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-content-center rounded-full bg-destructive/10 text-destructive">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <DialogTitle className="text-base font-semibold">
                      Archive this contact?
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-muted-foreground">
                      You can restore {displayName} from the archive.
                    </DialogDescription>
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setShowArchiveConfirm(false)}
                    disabled={isArchiving}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={confirmArchive}
                    disabled={isArchiving}
                  >
                    {isArchiving ? "Archiving…" : "Archive"}
                  </Button>
                </div>
              </DialogPopup>
            </DialogOverlay>
          </DialogPortal>
        </Dialog>
      )}
    </>
  );
}
