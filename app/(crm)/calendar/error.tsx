"use client";

import { ErrorState } from "@/components/common/error-state";

export default function Error({ retry }: { retry: () => void }) {
  return <ErrorState title="Couldn’t load the calendar" retry={retry} />;
}
