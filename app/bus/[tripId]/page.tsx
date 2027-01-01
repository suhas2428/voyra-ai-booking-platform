import type { Metadata } from "next";
import { TripPlanner } from "@/components/bus/trip-planner";
import { BookingSteps } from "@/components/checkout/booking-steps";
import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { formatDay, formatTime } from "@/lib/domain/time";
import { getBusSeats } from "@/lib/services/buses";
import { toResult } from "@/lib/services/errors";
import { readHolderId } from "@/lib/services/session";

export const metadata: Metadata = { title: "Choose bus seats" };

export default async function TripPage({ params }: PageProps<"/bus/[tripId]">) {
  const { tripId } = await params;
  const holderId = await readHolderId();
  const result = await toResult(() => getBusSeats(tripId, holderId));
  if (!result.ok) {
    return (
      <PageShell>
        <PageHeading title="Bus not available" />
        <Notice tone="error" title={result.error.message} actions={<LinkButton href="/" variant="ink">Search buses</LinkButton>} />
      </PageShell>
    );
  }
  const trip = result.data;
  return (
    <PageShell>
      <PageHeading title={`${trip.from.name} to ${trip.to.name}`}>
        {trip.operator}, {trip.busType}. Leaves {formatDay(trip.departsAt)} at {formatTime(trip.departsAt)}, arrives {formatTime(trip.arrivesAt)}.
      </PageHeading>
      <BookingSteps kind="bus" current="Seats" />
      <TripPlanner trip={trip} />
    </PageShell>
  );
}
