import type { ReactNode } from "react";
import { AlertIcon } from "./icons";

interface NoticeProps { title: string; children?: ReactNode; actions?: ReactNode; tone?: "empty" | "error"; headingLevel?: "h1" | "h2" }

/** Full-size empty, error and expired states: what happened, then what to do. */
export function Notice({ title, children, actions, tone = "empty", headingLevel: Heading = "h2" }: NoticeProps) {
  return (
    <section role={tone === "error" ? "alert" : undefined}
      className="on-paper perf-bottom max-w-2xl rounded-ticket px-6 pb-9 pt-7 sm:px-9">
      <Heading className="board-sm flex items-start gap-3 text-[1.7rem]">
        {tone === "error" && <AlertIcon className="mt-0.5 shrink-0 text-alert" />}
        {title}
      </Heading>
      {children && <div className="mt-2 max-w-[56ch] text-faded">{children}</div>}
      {actions && <div className="mt-5 flex flex-wrap gap-3">{actions}</div>}
    </section>
  );
}

/** A short message beside the control that caused it. */
export function InlineError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-2 rounded-control bg-vermilion px-3 py-2 font-semibold text-ink">
      <AlertIcon className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
