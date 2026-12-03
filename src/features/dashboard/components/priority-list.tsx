/** The dashed placeholder every dashboard list falls back to when it is empty. */
export function EmptyList({ message }: { message: string }) {
  return (
    <div className="grid min-h-24 place-items-center rounded-lg border border-dashed border-border/60 bg-muted/20 px-5 text-center text-sm leading-6 text-muted-foreground">
      {message}
    </div>
  );
}
