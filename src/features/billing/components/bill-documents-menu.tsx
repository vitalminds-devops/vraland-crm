"use client";

import { Calculator, ExternalLink, FileText, Printer } from "lucide-react";
import { RowActionsMenu, type MenuItem } from "@/components/ui/row-actions-menu";
import { printInLightTheme } from "@/lib/utils/print";

/** The bill's documents and links, in one menu so the header stays short. */
export function BillDocumentsMenu({
  canPrint,
  computationHref,
  arHref,
  loiHref,
  ctsHref,
  opportunityHref,
}: {
  canPrint: boolean;
  computationHref?: string;
  arHref?: string;
  loiHref?: string;
  ctsHref?: string;
  opportunityHref: string;
}) {
  const link = (label: string, href: string | undefined, icon: React.ReactNode): MenuItem[] =>
    href ? [{ label, href, icon, asChild: true }] : [];
  return (
    <RowActionsMenu
      ariaLabel="Bill documents"
      triggerLabel="Documents"
      sections={[
        {
          label: "",
          items: [
            ...(canPrint
              ? [{ label: "Print bill", icon: <Printer />, onSelect: printInLightTheme }]
              : []),
            ...link("Computation sheet", computationHref, <Calculator />),
            ...link("AR", arHref, <FileText />),
            ...link("LOI", loiHref, <FileText />),
            ...link("CTS", ctsHref, <FileText />),
          ],
        },
        { label: "", items: link("View opportunity", opportunityHref, <ExternalLink />) },
      ]}
    />
  );
}
