/**
 * Whether a database error is a unique-key clash (Postgres 23505). Drizzle may wrap the driver's
 * error, so its `cause` is checked too.
 */
export function isUniqueViolation(error: unknown): boolean {
  const code = (value: unknown) => (value as { code?: unknown } | null)?.code;
  return code(error) === "23505" || code((error as { cause?: unknown } | null)?.cause) === "23505";
}
