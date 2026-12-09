"use client";

import { useState } from "react";
import { ContactsTable, ContactsGroupedByBroker, BrokerReassignModal } from "@/features/contacts";

type ContactsPageClientProps = {
  data: {
    rows: Array<{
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
      assignedFirstName: string | null;
      assignedLastName: string | null;
      brokerUserId?: string | null;
      brokerFirstName: string | null;
      brokerLastName: string | null;
      approvalStatus: string;
      createdAt: Date | string;
      contactCode?: string;
    }>;
    total: number;
    page: number;
    pages: number;
  };
  brokers: { id: string; firstName: string; lastName: string }[];
  canCreate: boolean;
  canEdit: boolean;
  canViewDocuments: boolean;
  canMoveToOpportunity: boolean;
  canArchive: boolean;
  canReassign: boolean;
  /** Super administrators may override the lock on won sales. */
  isSuperAdmin: boolean;
  viewMode?: "table" | "grouped";
  pageSize: number;
  hasActiveFilters?: boolean;
};

export function ContactsPageClient({
  data,
  brokers,
  canCreate,
  canEdit,
  canViewDocuments,
  canMoveToOpportunity,
  canArchive,
  canReassign,
  isSuperAdmin,
  viewMode = "table",
  pageSize,
  hasActiveFilters,
}: ContactsPageClientProps) {
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);

  const handleSingleContactReassign = (contactId: string) => {
    setSelectedContactId(contactId);
    setShowReassignModal(true);
  };

  return (
    <>
      {viewMode === "table" ? (
        <ContactsTable
          total={data.total}
          contacts={data.rows}
          page={data.page}
          pages={data.pages}
          pageSize={pageSize}
          hasActiveFilters={hasActiveFilters}
          canCreate={canCreate}
          canEdit={canEdit}
          canViewDocuments={canViewDocuments}
          canMoveToOpportunity={canMoveToOpportunity}
          canArchive={canArchive}
          canReassign={canReassign}
          onReassignBroker={handleSingleContactReassign}
        />
      ) : (
        <ContactsGroupedByBroker contacts={data.rows} />
      )}

      <BrokerReassignModal
        isOpen={showReassignModal}
        onClose={() => {
          setShowReassignModal(false);
          setSelectedContactId(null);
        }}
        brokers={brokers}
        isSuperAdmin={isSuperAdmin}
        selectedContactIds={selectedContactId ? [selectedContactId] : []}
        contacts={data.rows}
        isSingleContactMode={true}
      />
    </>
  );
}
