"use client";

import { ErrorState } from "@/components/common/error-state";

export default function CrmError({ retry }: { retry: () => void }) {
  return <ErrorState title="Couldn’t load this page" retry={retry} />;
}
