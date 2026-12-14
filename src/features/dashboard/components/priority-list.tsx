/** The short muted line every dashboard list shows when it is empty: no box inside a panel. */
export function EmptyList({ message }: { message: string }) {
  return <p className="py-6 text-center text-[13px] text-muted-foreground">{message}</p>;
}
