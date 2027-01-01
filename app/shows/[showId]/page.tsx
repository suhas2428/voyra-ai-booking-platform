import type { Metadata } from "next";
import { BookingSteps } from "@/components/checkout/booking-steps";
import { ShowSeatPicker } from "@/components/movies/show-seat-picker";
import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { formatDay, formatTime } from "@/lib/domain/time";
import { toResult } from "@/lib/services/errors";
import { getShowSeats } from "@/lib/services/movies";
import { readHolderId } from "@/lib/services/session";

export const metadata: Metadata = { title: "Choose cinema seats" };

export default async function ShowPage({ params }: PageProps<"/shows/[showId]">) {
  const { showId } = await params;
  const holderId = await readHolderId();
  const result = await toResult(() => getShowSeats(showId, holderId));
  if (!result.ok) {
    return (
      <PageShell>
        <PageHeading title="Show not available" />
        <Notice tone="error" title={result.error.message} actions={<LinkButton href="/movies" variant="ink">See all movies</LinkButton>} />
      </PageShell>
    );
  }
  const show = result.data;
  return (
    <PageShell width="narrow">
      <PageHeading title={show.movie.title} titleTa={show.movie.titleTa}>
        {show.theatreName}, {show.theatreArea}. {show.screenName}, {formatDay(show.startsAt)} at {formatTime(show.startsAt)}.
      </PageHeading>
      <BookingSteps kind="movie" current="Seats" />
      <ShowSeatPicker show={show} />
    </PageShell>
  );
}
