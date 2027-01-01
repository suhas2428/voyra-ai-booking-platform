"use client";

import { Button, LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PageShell>
      <PageHeading title="This page broke down" />
      <Notice tone="error" title="We could not load this page" actions={<><Button variant="ink" onClick={reset}>Try again</Button><LinkButton href="/" variant="outline">Go home</LinkButton></>}>
        The booking system did not answer. Nothing was booked or changed.
      </Notice>
    </PageShell>
  );
}
