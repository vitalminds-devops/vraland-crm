"use client";

import { Calculator, ExternalLink, FileText, Printer } from "lucide-react";
import { RowActionsMenu, type MenuItem } from "@/components/ui/row-actions-menu";
import { printInLightTheme } from "@/lib/utils/print";

/** The bill's documents and links, in one ⋯ menu so the header keeps one main action. */
export function BillDocumentsMenu({
  canPrint,
  computationHref,
  ctsHref,
  opportunityHref,
}: {
  canPrint: boolean;
  computationHref?: string;
  ctsHref?: string;
  opportunityHref: string;
}) {
  const link = (label: string, href: string | undefined, icon: React.ReactNode): MenuItem[] =>
    href ? [{ label, href, icon, asChild: true }] : [];
  return (
    <RowActionsMenu
      ariaLabel="Bill documents"
      label="More"
      className="h-10 w-auto gap-2 border border-input bg-card px-3 text-sm font-medium text-foreground"
      sections={[
        {
          label: "",
          items: [
            ...(canPrint
              ? [{ label: "Print bill", icon: <Printer />, onSelect: printInLightTheme }]
              : []),
            ...link("Computation sheet", computationHref, <Calculator />),
            ...link("CTS", ctsHref, <FileText />),
          ],
        },
        { label: "", items: link("View opportunity", opportunityHref, <ExternalLink />) },
      ]}
    />
  );
}
