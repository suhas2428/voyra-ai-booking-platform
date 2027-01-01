import { PageShell } from "./page-heading";

/** Blank paper tickets, shown while a page loads. */
export function TicketListSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <PageShell>
      <div role="status" className="pt-28">
        <span className="sr-only">{label}</span>
        <div className="skeleton h-12 w-2/3 max-w-md rounded-ticket bg-ink-raised" />
        <div className="skeleton mt-4 h-5 w-1/3 rounded-ticket bg-ink-raised" />
        <div className="mt-10 space-y-4">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="skeleton flex flex-col sm:flex-row">
              <div className="h-28 flex-1 rounded-l-ticket bg-ink-line sm:perf-right" />
              <div className="h-16 rounded-r-ticket bg-ink-line sm:perf-left sm:h-28 sm:w-52" />
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  );
}
