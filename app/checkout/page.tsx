import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Checkout } from "@/components/checkout/checkout";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { getCurrentUser } from "@/lib/services/session";

export const metadata: Metadata = { title: "Review and pay" };

export default async function CheckoutPage() {
  if (!(await getCurrentUser())) redirect("/login?next=/checkout");
  return (
    <PageShell>
      <PageHeading title="Check your ticket" />
      <Checkout />
    </PageShell>
  );
}
