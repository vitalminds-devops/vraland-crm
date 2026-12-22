import { notFound, redirect } from "next/navigation";
import { PageContainer } from "@/components/common/page-container";
import { BackButton } from "@/components/common/back-button";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/ui/panel";
import { BillDetailsCard } from "@/features/billing/components/bill-details-card";
import { BillDocumentsMenu } from "@/features/billing/components/bill-documents-menu";
import { BillOverview } from "@/features/billing/components/bill-overview";
import { BillHistoryPanel } from "@/features/billing/components/bill-history-panel";
import { BillItemsPanel, QuotedTermsPanel } from "@/features/billing/components/bill-items-panel";
import { BillPaymentsPanel } from "@/features/billing/components/bill-payments-panel";
import { BillStatement } from "@/features/billing/components/bill-statement";
import styles from "@/features/billing/components/bill-statement.module.css";
import { RecordPaymentButton } from "@/features/billing/components/payment-dialogs";
import { PaymentSchedulePanel } from "@/features/billing/components/payment-schedule-panel";
import { RequirementsPreview } from "@/features/billing/components/requirements-preview";
import { WaitingReceipts } from "@/features/billing/components/waiting-receipts";
import { billFigures, billQuote, payableSections } from "@/features/billing/lib/bill-figures";
import { billTabHref, billTabs, nextDue, parseBillTab } from "@/features/billing/lib/bill-tabs";
import { billStatusBadge, billStatusText, calendarDate } from "@/features/billing/lib/format";
import { paymentClassificationLabels } from "@/features/billing/schemas/billing.schema";
import { paymentSuggestions } from "@/features/billing/lib/payment-suggestions";
import { getDealBilling } from "@/features/billing/queries/billing.queries";
import { listBillHistory } from "@/features/billing/queries/bill-history.queries";
import { getSignedCtsLines } from "@/features/billing/queries/signed-cts.queries";
import { listContactRequirements } from "@/features/contacts/queries/requirement.queries";
import { ChangeUnitsButton } from "@/features/deals/components/opportunity-units";
import { getDealCtsHeader } from "@/features/deals/queries/deal-cts.queries";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { manilaToday } from "@/lib/utils/manila-time";
import { canViewBilling, hasPermission } from "@/lib/permissions/policy";

export default async function DealBillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ dealId: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  if (!canViewBilling(context)) redirect("/forbidden");
  const [{ dealId }, query] = await Promise.all([params, searchParams]);
  const tab = parseBillTab(query.tab);
  // Documents are loaded only where they show.
  const showsDocuments = tab === "documents";
  const bill = await getDealBilling(dealId);
  if (!bill) notFound();
  const [cts, ctsLines, requirements, history] = await Promise.all([
    bill.payments.length && hasPermission(context, "deals.view") ? getDealCtsHeader(dealId) : null,
    showsDocuments ? getSignedCtsLines(dealId) : [],
    showsDocuments && bill.contactId && hasPermission(context, "requirements.view")
      ? listContactRequirements(bill.contactId)
      : [],
    // Only the History tab reads the audit trail.
    tab === "history" ? listBillHistory({ dealId, billId: bill.billId }) : [],
  ]);

  const figures = billFigures(bill);
  const quoted = billQuote(bill);
  const { balance, split, sections } = figures;
  // Add or change unit, as on the opportunity: it needs the same rights, on an open opportunity.
  const addUnit = bill.canManage &&
    hasPermission(context, "deals.change_stage") &&
    hasPermission(context, "deals.update") &&
    bill.dealStatus === "open" && <ChangeUnitsButton dealId={bill.dealId} />;
  // Payments come oldest first.
  const latestPayment = bill.payments.at(-1);
  const latestCtsLine = cts?.lines.find((line) => line.id === latestPayment?.billItemId)?.id;
  // A lost or cancelled deal takes no payments; reopen it first.
  const canRecord =
    bill.canManage &&
    Boolean(bill.billId) &&
    balance > 0 &&
    bill.dealStatus !== "lost" &&
    bill.dealStatus !== "cancelled";
  const payable = payableSections(bill, sections);
  const pick = !split.parking.length ? "Unit" : split.units.length ? "Unit or parking" : "Parking";
  const today = manilaToday();
  const next = nextDue(sections, today);
  const nextPayable = payable.filter((line) => line.id === next?.id);

  return (
    <PageContainer className={bill.billId ? styles.bill : undefined}>
      {/* The shared header leaves a wide gap under its actions; the tabs sit closer. */}
      <div className="print:hidden [&>div]:pb-3">
        <PageHeader
          title={figures.leadName}
          description={
            <>
              {[
                bill.dealCode,
                [
                  bill.developmentName,
                  bill.propertyTitle !== bill.developmentName && bill.propertyTitle,
                ]
                  .filter(Boolean)
                  .join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
              {" · "}
              <span className={billStatusText[bill.status]}>
                {billStatusBadge[bill.status].label}
              </span>
            </>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canRecord && (
                <RecordPaymentButton
                  billId={bill.sections.length ? undefined : bill.billId!}
                  balance={String(balance)}
                  suggested={paymentSuggestions({
                    reservationFee: bill.reservationFee,
                    monthlyAmortization: bill.monthlyAmortization,
                    balance,
                    payments: bill.payments,
                  })}
                  // Each unit and parking slot is paid on its own.
                  bills={bill.sections.length ? payable : undefined}
                  pick={pick}
                />
              )}
              <BillDocumentsMenu
                canPrint={Boolean(bill.billId)}
                computationHref={bill.billId ? `/billing/${bill.dealId}/computation` : undefined}
                // Opens on the latest payment's line; the CTS page picks the others.
                ctsHref={
                  cts?.lines.length
                    ? `/deals/${bill.dealId}/cts${latestCtsLine ? `?line=${latestCtsLine}` : ""}`
                    : undefined
                }
                opportunityHref={`/deals/${bill.dealId}`}
              />
              <BackButton fallbackHref="/billing" label="Back to billing" />
            </div>
          }
        />
      </div>
      {bill.billId && <BillStatement bill={bill} figures={figures} quoted={quoted} />}

      <div className="space-y-3 print:hidden">
        <LinkTabs
          label="Bill"
          tabs={billTabs.map((item) => ({
            href: billTabHref(bill.dealId, item.id),
            label: item.label,
            active: item.id === tab,
          }))}
        />
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-3">
            {tab === "overview" &&
              (bill.billId ? (
                <BillOverview
                  bill={bill}
                  figures={figures}
                  next={next}
                  today={today}
                  recordNext={
                    canRecord &&
                    nextPayable.length > 0 && (
                      <RecordPaymentButton
                        variant="secondary"
                        size="sm"
                        bills={nextPayable}
                        pick={pick}
                      />
                    )
                  }
                  quoted={quoted && <QuotedTermsPanel quoted={quoted} />}
                />
              ) : (
                <BillItemsPanel bill={bill} figures={figures} addUnit={addUnit} />
              ))}
            {tab === "bill" && <BillItemsPanel bill={bill} figures={figures} addUnit={addUnit} />}
            {tab === "schedule" &&
              (sections.length ? (
                sections.map((section) => (
                  <PaymentSchedulePanel
                    key={section.id}
                    dealId={bill.dealId}
                    section={section}
                    canManage={bill.canManage}
                  />
                ))
              ) : (
                <Panel title="Schedule">
                  <p className="text-center text-[13px] text-muted-foreground">
                    {bill.billId ? "No payments scheduled." : "Save the bill first."}
                  </p>
                </Panel>
              ))}
            {tab === "payments" && (
              <>
                {bill.waitingReceipts.length > 0 && (
                  <WaitingReceipts
                    receipts={bill.waitingReceipts}
                    canRecord={bill.canManage && Boolean(bill.billId)}
                  />
                )}
                <BillPaymentsPanel
                  bill={bill}
                  sections={sections}
                  record={
                    canRecord && (
                      <RecordPaymentButton
                        variant="secondary"
                        size="sm"
                        billId={bill.sections.length ? undefined : bill.billId!}
                        bills={bill.sections.length ? payable : undefined}
                        pick={pick}
                      />
                    )
                  }
                />
              </>
            )}
            {tab === "documents" &&
              (requirements.length > 0 ||
              ctsLines.length > 0 ||
              bill.payments.some((payment) => payment.transactionSlipDocumentId) ? (
                <RequirementsPreview
                  dealId={bill.dealId}
                  requirements={requirements}
                  ctsLines={ctsLines}
                  canUpload={bill.canManage && bill.payments.length > 0}
                  canUploadDocuments={
                    bill.canManage && hasPermission(context, "requirements.manage")
                  }
                  canView={hasPermission(context, "documents.view")}
                  slips={bill.payments.flatMap((payment) =>
                    payment.transactionSlipDocumentId
                      ? [
                          {
                            paymentId: payment.id,
                            label: [
                              sections.find((section) => section.id === payment.billItemId)?.label,
                              paymentClassificationLabels[
                                payment.classification as keyof typeof paymentClassificationLabels
                              ] ?? payment.classification,
                              calendarDate(payment.paidOn),
                            ]
                              .filter(Boolean)
                              .join(" · "),
                          },
                        ]
                      : [],
                  )}
                />
              ) : (
                <Panel title="Documents">
                  <p className="text-center text-[13px] text-muted-foreground">
                    No documents required.
                  </p>
                </Panel>
              ))}
            {tab === "history" && <BillHistoryPanel entries={history} />}
          </div>
          <div className="min-w-0 space-y-3">
            <BillDetailsCard figures={figures} />
            {tab === "bill" && quoted && <QuotedTermsPanel quoted={quoted} />}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
