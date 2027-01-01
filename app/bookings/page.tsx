import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookingList } from "@/components/bookings/booking-list";
import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { userDb } from "@/lib/db/clients";
import { getMyBookings } from "@/lib/services/bookings";
import { toResult } from "@/lib/services/errors";
import { getCurrentUser } from "@/lib/services/session";

export const metadata: Metadata = { title: "My bookings" };

export default async function BookingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/bookings");
  const result = await toResult(async () => getMyBookings(await userDb()));
  if (!result.ok) {
    return (
      <PageShell width="narrow">
        <PageHeading title="My bookings" />
        <Notice tone="error" title="We could not load your bookings" actions={<LinkButton href="/bookings" variant="ink">Try again</LinkButton>}>{result.error.message}</Notice>
      </PageShell>
    );
  }
  const upcoming = result.data.filter((b) => b.isUpcoming).sort((a, b) => a.summary.startsAt.localeCompare(b.summary.startsAt));
  const past = result.data.filter((b) => !b.isUpcoming);
  return (
    <PageShell width="narrow">
      <PageHeading title="My bookings">Signed in as {user.name}</PageHeading>
      <section aria-labelledby="upcoming">
        <h2 id="upcoming" className="board-sm mb-4 text-[1.6rem]">Upcoming</h2>
        {upcoming.length > 0 ? <BookingList bookings={upcoming} /> : (
          <Notice title="Nothing booked yet" actions={<><LinkButton href="/" variant="ink">Find a bus</LinkButton><LinkButton href="/movies" variant="outline">See movies</LinkButton></>}>Your next ticket will appear here.</Notice>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past" className="mt-12">
          <h2 id="past" className="board-sm mb-4 text-[1.6rem]">Past and cancelled</h2>
          <BookingList bookings={past} />
        </section>
      )}
    </PageShell>
  );
}
