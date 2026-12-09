import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { FormNavigation } from "@/components/common/form-navigation";
import { formCardClass } from "@/components/ui/form-kit";
import { ContactForm, contactFormSections } from "@/features/contacts";
import { getContactOptions } from "@/features/contacts/queries/contact.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { getCurrentUser } from "@/lib/permissions/authorization";
/**
 * Pages that send someone here to add a buyer: where the new contact goes (its ID added on the
 * end), and where Back and Cancel return to.
 */
const returnTo: Record<string, { next: string; back: string; label: string }> = {
  receipt: {
    next: "/paperwork?tab=ar&contact=",
    back: "/paperwork?tab=ar",
    label: "Back to Paperwork",
  },
};

export default async function NewContactPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const context = await requirePagePermission("contacts.create");
  const user = await getCurrentUser();
  const options = await getContactOptions();
  const key = (await searchParams).returnTo ?? "";
  const from = Object.hasOwn(returnTo, key) ? returnTo[key] : undefined;
  return (
    <PageContainer className="max-w-7xl">
      <PageHeader
        title="Add contact"
        description="Add a contact."
        actions={
          <BackButton
            fallbackHref={from?.back ?? "/contacts"}
            label={from?.label ?? "Back to contacts"}
          />
        }
      />
      <div className="mt-6 flex gap-8">
        <FormNavigation
          sections={contactFormSections
            .filter((section) => section.id === "section-1" || section.id === "section-4")
            .map((section, index) => ({
              ...section,
              label: `${index + 1}. ${section.id === "section-1" ? "Details" : "Opportunity"}`,
            }))}
        />
        <div className={formCardClass}>
          <ContactForm
            options={options}
            canCreateDeal={options.canCreateDeal}
            currentUserId={user.id}
            currentRoles={context.roles}
            nextHref={from?.next}
            cancelHref={from?.back}
          />
        </div>
      </div>
    </PageContainer>
  );
}
