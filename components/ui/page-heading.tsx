import type { ReactNode } from "react";

interface PageHeadingProps { title: string; titleTa?: string; children?: ReactNode }

/** Page title, with the Tamil name set large beside the English one. */
export function PageHeading({ title, titleTa, children }: PageHeadingProps) {
  return (
    <div className="pb-6 pt-24 sm:pt-28">
      <h1 className="board text-[clamp(2.3rem,8vw,3.8rem)]">{title}</h1>
      {titleTa && <p lang="ta" className="mt-1 text-[1.25rem] font-semibold text-mist">{titleTa}</p>}
      {children && <div className="mt-2 max-w-[62ch] text-[1.05rem] text-mist">{children}</div>}
    </div>
  );
}

export function PageShell({ children, width = "wide" }: { children: ReactNode; width?: "wide" | "narrow" }) {
  return <div className={`mx-auto w-full px-4 ${width === "wide" ? "max-w-6xl" : "max-w-3xl"}`}>{children}</div>;
}
