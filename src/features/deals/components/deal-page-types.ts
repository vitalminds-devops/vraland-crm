import type { getDeal } from "../queries/deal.queries";

/** Everything the opportunity page loads for one deal. */
export type DealPageData = NonNullable<Awaited<ReturnType<typeof getDeal>>>;
