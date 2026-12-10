/**
 * What any module shows the moment it is opened, until its page is ready: a module with its own
 * loading screen (Contacts, Dashboard, ...) shows that instead. It also lets links prefetch this
 * much, so a click shows the module at once.
 */
export default function CrmLoading() {
  return (
    <div className="space-y-6 p-4 sm:p-5 lg:p-6" aria-busy="true" aria-label="Loading">
      <div className="flex items-center justify-between gap-4">
        <div className="h-8 w-48 animate-pulse rounded-md bg-muted/70" />
        <div className="h-9 w-28 animate-pulse rounded-md bg-muted/60" />
      </div>
      <div className="h-10 w-full max-w-md animate-pulse rounded-md bg-muted/50" />
      <div className="space-y-3 rounded-xl border border-border/60 p-4">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-10 w-full animate-pulse rounded-md bg-muted/50" />
        ))}
      </div>
    </div>
  );
}
