import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";

export default function NotFound() {
  return (
    <PageShell>
      <PageHeading title="Wrong turn" />
      <Notice title="There is no page at this address" actions={<LinkButton href="/" variant="ink">Go home</LinkButton>}>Check the link, or start again from the home page.</Notice>
    </PageShell>
  );
}
