import type { Metadata } from "next";
import { PassengerForm } from "@/components/bus/passenger-form";
import { PageHeading, PageShell } from "@/components/ui/page-heading";

export const metadata: Metadata = { title: "Passengers" };

export default async function PassengersPage({ params }: PageProps<"/bus/[tripId]/passengers">) {
  const { tripId } = await params;
  return (
    <PageShell width="narrow">
      <PageHeading title="Who is travelling?" />
      <PassengerForm tripId={tripId} />
    </PageShell>
  );
}
