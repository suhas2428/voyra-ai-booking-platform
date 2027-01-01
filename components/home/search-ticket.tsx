import type { ReactNode } from "react";

/** The search form as a ticket: details on the left, the action on the stub. */
export function SearchTicket({ children, stub }: { children: ReactNode; stub: ReactNode }) {
  return (
    <div className="flex flex-col lg:flex-row">
      <div className="on-paper perf-bottom flex-1 rounded-tr-ticket px-4 pb-6 pt-5 sm:px-6 lg:perf-right lg:py-7 lg:pr-8">{children}</div>
      <div className="on-paper perf-top flex items-end rounded-b-ticket px-4 pb-5 pt-5 sm:px-6 lg:perf-left lg:w-60 lg:rounded-r-ticket lg:py-7 lg:pl-7">{stub}</div>
    </div>
  );
}
