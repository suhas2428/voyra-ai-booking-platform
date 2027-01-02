import "server-only";
import { addDays, istDateOf, istInstant, toIstLocal, type IsoDate } from "@/lib/domain/time";
import type { BookingKind } from "@/lib/domain/types";
import { getBusSeats, searchBuses } from "@/lib/services/buses";
import { listCities, listPlaces, listPopularRoutes } from "@/lib/services/catalogue";
import { releaseHold } from "@/lib/services/holds";
import { getShowSeats, listMovies } from "@/lib/services/movies";
import { EMPTY_WISHES, type Wishes } from "@/lib/store/booking-state";
import type { Result } from "@/lib/services/errors";
import type { TurnContext } from "../context";
import { errorPhrase } from "../error-phrases";
import type { Phrase } from "../language";
import { findMentions, simplify } from "../names";
import { NOT_BOOKED, titlePhrase } from "../read-back";
import { tamilSpellings } from "../tamil/names";
import type { ToolRunner } from "../tools";
import { NEED_WHATSAPP } from "../tools/review";
import { missingDetails } from "../tools/seats";
import { hear, hearPassengers, isNearTime, mergePassengers, slotOfTime, type Heard } from "./hear";
import * as phrases from "./phrases";
import { ASK, join } from "./phrases";

/**
 * Demo Mode's brain: scripted rules instead of an AI model, so the site can be
 * shown without an API key. It uses the same tools as Gemini, so searches,
 * seats, prices and the confirmation step are all real.
 */
interface Talk { turn: TurnContext; tools: ToolRunner; heard: Heard; message: string; today: IsoDate; hasNewPhone: boolean }

const wishesOf = (talk: Talk): Wishes => talk.turn.booking.wishes;
const wish = (talk: Talk, wishes: Partial<Wishes>) => talk.turn.emit({ type: "wishes", wishes });
const problem = (result: Result<unknown>): Phrase => (result.ok ? phrases.plain("") : errorPhrase(result.error));

export async function answerInDemoMode(message: string, turn: TurnContext, tools: ToolRunner, hasNewPhone = false, remembered: readonly string[] = []): Promise<Phrase> {
  const [cities, places, movies] = await Promise.all([listCities(), listPlaces(), listMovies()]);
  const listen = (words: string): Talk => ({
    turn, tools, message: words, hasNewPhone, heard: hear(words, { cities, places, movies }, turn.now), today: istDateOf(turn.now),
  });
  const talk = listen(message);
  const { heard } = talk;
  // Gemini keeps what was said in its own head. When the rules take over, they read it again.
  if (!wishesOf(talk).kind) remembered.map(listen).forEach((earlier) => {
    if (earlier.heard.wantsFreshStart) wish(earlier, EMPTY_WISHES);
    else learnWishes(earlier);
  });

  if (heard.mentionsSecret) return phrases.SAFE_SECRET;
  if (heard.wantsToCancel) return cancel(talk);
  if (heard.wantsBookings) return showBookings(talk);
  if (heard.wantsFreshStart) return startOver(talk);

  rememberChoicesMadeByHand(talk);
  const needsNewSearch = learnWishes(talk);
  switch (wishesOf(talk).kind) {
    case "bus": return bus(talk, needsNewSearch);
    case "movie": return movie(talk, needsNewSearch);
    case "ride": return ride(talk, needsNewSearch);
    default: {
      if (heard.smallTalk === "thanks") return phrases.SMALL_TALK.thanks;
      if (heard.smallTalk) return join(phrases.SMALL_TALK[heard.smallTalk], ASK.kind);
      return heard.isYes || heard.text.split(" ").length <= 2 ? ASK.kind : join(phrases.NOT_UNDERSTOOD, ASK.kind);
    }
  }
}

async function cancel(talk: Talk): Promise<Phrase> {
  const { turn, heard } = talk;
  const isAboutTicket = heard.bookingCode !== null || /booking|ticket|latest|last|kadaisi|டிக்கெட்|டிக்கட்|புக்கிங்|கடைசி/.test(heard.text);
  // "Cancel" in the middle of choosing seats means "stop this", not "cancel my old ticket".
  if (turn.booking.selection && !isAboutTicket) return startOver(talk);
  const result = await talk.tools.call("prepareCancellation", heard.bookingCode ? { booking_id: heard.bookingCode } : {});
  return problem(result);
}

async function showBookings({ tools }: Talk): Promise<Phrase> {
  const result = await tools.call("getMyBookings", {});
  if (!result.ok) return problem(result);
  const upcoming = result.data.bookings.filter((booking) => booking.can_be_cancelled);
  const [latest] = upcoming;
  return phrases.myBookings(upcoming.length, latest ? { title: titlePhrase(latest.title), startsAt: latest.starts_at } : null);
}

async function startOver({ turn }: Talk): Promise<Phrase> {
  if (turn.booking.hold) await releaseHold(await turn.caller.holderId());
  turn.emit({ type: "startOver" }, { type: "navigate", path: "/" });
  return join(phrases.STARTED_OVER, ASK.kind);
}

/** The traveller may have searched or picked on screen before speaking. */
function rememberChoicesMadeByHand(talk: Talk): void {
  const { selection, busSearch, movieSearch, seatNos } = talk.turn.booking;
  const known = wishesOf(talk);
  const kind = selection?.kind ?? known.kind;
  if (kind === "bus" && busSearch && (selection || (known.from && known.to && known.date))) wish(talk, { ...busSearch, kind });
  if (kind === "movie" && movieSearch && selection) wish(talk, { ...movieSearch, kind });
  if (selection?.kind === "ride") wish(talk, { ...selection.search, kind: "ride" });
  if (seatNos.length > 0 && known.count === null) wish(talk, { count: seatNos.length });
}

/** Stores every new detail. Returns true when the change needs a new search. */
function learnWishes(talk: Talk): boolean {
  const { heard, today } = talk;
  const before = wishesOf(talk);
  const kind: BookingKind | null = heard.kind && (heard.kind !== "bus" || before.kind !== "movie" || heard.from || heard.to) ? heard.kind : before.kind;
  if (kind !== before.kind) wish(talk, { ...EMPTY_WISHES, kind, date: before.date, count: before.count, passengers: before.passengers });
  const known = wishesOf(talk);
  const hasOffer = known.offeredIds.length > 0 && !heard.date;
  const proposed = heard.isYes && known.proposedDate ? known.proposedDate : null;
  // While options are on screen, "the 9:30 one" or "the cheapest" chooses; it does not search again.
  const slot = heard.slot ?? (heard.time !== null && !hasOffer && kind !== "ride" ? slotOfTime(heard.time) : null);

  const found: Partial<Wishes> = {
    ...(proposed ?? heard.date ? { date: proposed ?? heard.date } : {}),
    ...(slot ? { slot } : {}),
    ...(heard.seatType ? { seatType: heard.seatType } : {}),
    ...(heard.isAc !== null ? { isAc: heard.isAc } : {}),
    ...(heard.isCheapest ? { isCheapest: true } : {}),
    ...cityWishes(kind, known, heard),
  };
  if (kind === "ride" && heard.time !== null) {
    found.when = toIstLocal(istInstant(heard.date ?? known.date ?? today, heard.time));
  }
  const count = heard.count ?? (known.count === null ? heard.bareNumber : null);
  const isChanged = Object.entries(found).some(([key, value]) => known[key as keyof Wishes] !== value);
  wish(talk, { ...found, ...(count ? { count } : {}), ...(heard.area ? { area: heard.area } : {}), ...(isChanged ? { proposedDate: null } : {}) });
  return isChanged;
}

function cityWishes(kind: BookingKind | null, known: Wishes, heard: Heard): Partial<Wishes> {
  if (kind === "movie") return { ...(heard.city ? { city: heard.city } : {}), ...(heard.movieId ? { movieId: heard.movieId } : {}) };
  if (kind === "ride") {
    // A single place answers whichever question is open.
    const isPickup = !known.pickup && !heard.drop;
    const pickup = heard.pickup ?? (isPickup ? heard.place : null);
    const drop = heard.drop ?? (isPickup ? null : heard.place);
    return { ...(pickup ? { pickup } : {}), ...(drop ? { drop } : {}) };
  }
  const isAnswer = !heard.from && !heard.to && heard.city;
  const from = heard.from ?? (isAnswer && !known.from ? heard.city : null);
  const to = heard.to ?? (isAnswer && known.from && !known.to ? heard.city : null);
  return { ...(from ? { from } : {}), ...(to ? { to } : {}) };
}

/* ---------------------------------------------------------------- buses */

async function bus(talk: Talk, needsNewSearch: boolean): Promise<Phrase> {
  const { from, to, date, offeredIds } = wishesOf(talk);
  const { selection } = talk.turn.booking;
  if (!from || !to) {
    const question = from ? ASK.to : ASK.from;
    return talk.heard.isElsewhere ? join(phrases.NOT_SERVED, question) : question;
  }
  if (!date) return ASK.date;
  if (needsNewSearch || (!selection && offeredIds.length === 0)) return offerBuses(talk);
  if (selection?.kind === "bus") return improveBus(talk, selection.eventId);

  const chosen = await chosenBus(talk);
  if (chosen) return takeSeats(talk, { bus_id: chosen });
  return wishesOf(talk).count && !talk.heard.count && !talk.heard.area ? join(phrases.NOT_UNDERSTOOD, await offerBuses(talk)) : offerBuses(talk);
}

async function offerBuses(talk: Talk): Promise<Phrase> {
  const { from, to, date, slot, seatType, isAc, isCheapest, count } = wishesOf(talk);
  if (!from || !to || !date) return ASK.from;
  const base = { from, to, date, ...(count ? { tickets: count } : {}), ...(isCheapest ? { cheapest: true } : {}) };
  const first = await talk.tools.call("searchBuses", {
    ...base, ...(slot ? { time_of_day: slot } : {}), ...(seatType ? { seat_type: seatType } : {}), ...(isAc ? { ac: true } : {}),
  });
  if (!first.ok) return problem(first);
  const isExact = first.data.options_best_first.length > 0;
  const result = isExact || first.data.buses_that_day === 0 ? first : await talk.tools.call("searchBuses", base);
  if (!result.ok) return problem(result);

  const options = result.data.options_best_first;
  const [best] = options;
  if (!best) return noBuses(talk, from, to, date);
  if (!isExact) wish(talk, { slot: null, seatType: null, isAc: false });
  const spoken = options.slice(0, 3).map((o) => ({ label: o.operator, time: o.departs, fareInr: o.fare_from_inr, seatType: isExact ? seatType ?? undefined : undefined }));
  const offer = phrases.offerBuses(spoken, best.why);
  return isExact ? offer : join(phrases.NOTHING_AT_THAT_TIME, offer);
}

async function noBuses(talk: Talk, from: string, to: string, date: IsoDate): Promise<Phrase> {
  const routes = await listPopularRoutes(from);
  if (routes.some((route) => route.to.id === to)) return proposeNextDay(talk, date);
  const cities = await listCities();
  const nameOf = (id: string) => cities.find((city) => city.id === id)?.name ?? id;
  wish(talk, { to: null });
  return phrases.noDirectBus(nameOf(from), nameOf(to));
}

function proposeNextDay(talk: Talk, date: IsoDate): Phrase {
  const proposedDate = addDays(date, 1);
  wish(talk, { proposedDate, offeredIds: [] });
  return phrases.noneLeft(phrases.dayPhrase(date, talk.today), phrases.dayPhrase(proposedDate, talk.today));
}

/** "First one", "yes", "the 9:30 one" or an operator's name. */
async function chosenBus({ turn, heard, message }: Talk): Promise<string | null> {
  const { offeredIds } = turn.booking.wishes;
  const byOrder = choiceByOrder(offeredIds, heard);
  if (byOrder || !turn.booking.busSearch) return byOrder;
  const buses = await searchBuses(turn.booking.busSearch);
  const inOfferOrder = [...buses].sort((a, b) => rank(offeredIds, a.id) - rank(offeredIds, b.id));
  const text = simplify(message);
  const match = inOfferOrder.find((b) => (heard.time !== null && isNearTime(b.departsAt, heard.time)) || isNamed(text, b.operator));
  return match?.id ?? null;
}

/** "பௌர்ணமி" or "Pournami" is enough for "Pournami Sleepers". */
const isNamed = (text: string, operator: string) => [operator, ...tamilSpellings(operator)].some((name) => text.includes(simplify(name).split(" ")[0]!));
const rank = (ids: readonly string[], id: string) => (ids.includes(id) ? ids.indexOf(id) : ids.length);

function choiceByOrder(offeredIds: readonly string[], heard: Heard): string | null {
  if (heard.optionIndex !== null) return offeredIds.at(heard.optionIndex) ?? null;
  return heard.isYes || heard.bareNumber === 1 ? offeredIds[0] ?? null : null;
}

/** "How much is it?" must not become a passenger called How Much. */
const QUESTION = /\b(how|what|when|where|why|which|evlo|evvalavu|eppo|enga|enna|yen)\b|எவ்வளவு|எவ்ளோ|எப்போ|எப்ப|எங்கே|எங்க |ஏன்|என்ன|விலை|நேரம்/;

/** Changes to seats, stops and passengers on the bus that is already open. */
async function improveBus(talk: Talk, tripId: string): Promise<Phrase> {
  const { turn, heard, tools } = talk;
  const { hold, seatNos } = turn.booking;
  const isIncomplete = missingDetails(turn.booking).length > 0;
  const people = isIncomplete && hold && !QUESTION.test(heard.text) ? hearPassengers(talk.message) : [];
  const isSeatChange = heard.seatNos.length > 0 || heard.area !== null || (heard.count !== null && heard.count !== seatNos.length);
  if (!hold || isSeatChange) return takeSeats(talk, seatsToTake(talk, isSeatChange));

  const stops = await heardStops(talk, tripId);
  if (stops) {
    const result = await tools.call("chooseStops", stops);
    return result.ok ? join(phrases.STOPS_CHANGED, await finishBus(talk)) : problem(result);
  }
  if (people.length > 0) return addPassengers(talk, hold.seatNos, people);
  return finishBus(talk);
}

/** Named seats, or the seats already lit up when only their hold has ended, or a new pick. */
function seatsToTake({ heard, turn }: Talk, isSeatChange: boolean): { seat_nos?: string[] } {
  if (heard.seatNos.length > 0) return { seat_nos: heard.seatNos };
  return !isSeatChange && turn.booking.seatNos.length > 0 ? { seat_nos: turn.booking.seatNos } : {};
}

async function heardStops({ message, turn }: Talk, tripId: string): Promise<{ boarding?: string; dropping?: string } | null> {
  const text = simplify(message);
  const wantsDrop = /\b(drop|dropping|iranga|get down)|இறங்/.test(text);
  if (!wantsDrop && !/\b(board|boarding|yera|yeru|pickup|pick up)|ஏற/.test(text)) return null;
  const trip = await getBusSeats(tripId, await turn.caller.holderId());
  const stops = (wantsDrop ? trip.droppingPoints : trip.boardingPoints).map((stop) => ({ ...stop, aliases: [] }));
  const [stop] = findMentions(stops, message);
  if (!stop) return null;
  return wantsDrop ? { dropping: stop.item.name } : { boarding: stop.item.name };
}

async function takeSeats(talk: Talk, event: { bus_id?: string; show_id?: string; seat_nos?: string[] }): Promise<Phrase> {
  const { turn, tools } = talk;
  if (!event.seat_nos && !wishesOf(talk).count) {
    await openSeatMap(talk, event);
    return ASK.count;
  }
  if (event.seat_nos) wish(talk, { count: event.seat_nos.length });
  const chosen = await tools.call("selectSeats", event);
  if (!chosen.ok) return problem(chosen);
  const held = await tools.call("holdSeats", {});
  if (!held.ok) return problem(held);
  const seats = phrases.seatsHeld(held.data.held_seats, chosen.data.total_with_fee_inr);
  return turn.booking.selection?.kind === "movie" ? join(seats, await review(talk)) : join(seats, await finishBus(talk));
}

async function openSeatMap({ tools, turn }: Talk, event: { bus_id?: string; show_id?: string }): Promise<void> {
  if (event.bus_id) await tools.call("getBusSeats", { bus_id: event.bus_id });
  else if (event.show_id) await tools.call("getShowSeats", { show_id: event.show_id });
  else if (turn.booking.selection?.kind === "movie") await getShowSeats(turn.booking.selection.eventId, null);
}

async function addPassengers(talk: Talk, seatNos: string[], people: ReturnType<typeof hearPassengers>): Promise<Phrase> {
  const { booking } = talk.turn;
  const known = seatNos.map((seatNo) => booking.passengers[seatNo] ?? { name: "", age: "", gender: "" as const });
  const merged = mergePassengers(known, people, seatNos.length);
  const result = await talk.tools.call("fillPassengerDetails", {
    passengers: merged.map(({ name, age, gender }) => ({
      ...(name ? { name } : {}), ...(age ? { age: Number(age) } : {}), ...(gender ? { gender } : {}),
    })),
  });
  return result.ok ? finishBus(talk) : join(problem(result), await finishBus(talk));
}

/** Asks for the next missing detail, or moves on to the review. */
async function finishBus(talk: Talk): Promise<Phrase> {
  const { booking } = talk.turn;
  const [next] = missingDetails(booking);
  if (!next) return review(talk);
  return phrases.askPassenger(next.number, booking.hold?.seatNos.length ?? 1, booking.passengers[next.seat]?.name ?? "", next.fields);
}

async function review({ tools }: Talk, input: { ride_app?: "rapido" | "uber" | "ola" | "namma-yatri" } = {}): Promise<Phrase> {
  const result = await tools.call("prepareBooking", input);
  if (!result.ok && result.error.message === NEED_WHATSAPP) return ASK.whatsapp;
  // On success the app replaces this with the full read-back.
  return problem(result);
}

/* --------------------------------------------------------------- movies */

async function movie(talk: Talk, needsNewSearch: boolean): Promise<Phrase> {
  const { city, date, offeredIds, count } = wishesOf(talk);
  const { selection, hold, seatNos } = talk.turn.booking;
  const { heard } = talk;
  if (!city) return ASK.city;
  if (!date) return ASK.date;
  if (needsNewSearch || (!selection && offeredIds.length === 0)) return offerShows(talk);
  if (selection?.kind === "movie") {
    const isSeatChange = heard.seatNos.length > 0 || heard.area !== null || count !== seatNos.length;
    if (!hold || isSeatChange) return takeSeats(talk, seatsToTake(talk, isSeatChange));
    return review(talk);
  }
  const chosen = choiceByOrder(offeredIds, heard) ?? await showAtTime(talk);
  return chosen ? takeSeats(talk, { show_id: chosen }) : offerShows(talk);
}

async function showAtTime({ heard, turn }: Talk): Promise<string | null> {
  const { time } = heard;
  if (time === null) return null;
  const shows = await Promise.all(turn.booking.wishes.offeredIds.map((id) => getShowSeats(id, null)));
  return shows.find((show) => isNearTime(show.startsAt, time))?.id ?? null;
}

async function offerShows(talk: Talk): Promise<Phrase> {
  const { city, date, movieId, slot, count } = wishesOf(talk);
  if (!city || !date) return ASK.city;
  const input = { city, date, ...(slot ? { time_of_day: slot } : {}), ...(count ? { tickets: count } : {}) };
  const result = await talk.tools.call("getShowtimes", { ...input, ...(movieId ? { movie: movieId } : {}) });
  if (!result.ok) return result.error.code === "NOT_FOUND" ? proposeNextDay(talk, date) : problem(result);
  if (result.data.shows.length === 0) return proposeNextDay(talk, date);
  const offer = phrases.offerShows(result.data.shows.slice(0, 3).map((show) => ({
    label: `${show.movie}, ${show.theatre}`, time: show.starts, fareInr: show.fare_from_inr,
  })));
  return result.data.time_of_day_available ? offer : join(phrases.NOTHING_AT_THAT_TIME, offer);
}

/* ---------------------------------------------------------------- bikes */

async function ride(talk: Talk, needsNewSearch: boolean): Promise<Phrase> {
  const { pickup, drop, when, offeredIds } = wishesOf(talk);
  const { heard, turn } = talk;
  if (!pickup) return ASK.pickup;
  if (!drop) return ASK.drop;
  const places = await listPlaces();
  const city = places.find((place) => place.id === pickup)?.cityId;
  if (needsNewSearch || offeredIds.length === 0 || !turn.booking.rideSearch) {
    const result = await talk.tools.call("compareRides", { pickup, drop, when, ...(city ? { city } : {}) });
    const best = result.ok ? result.data.options_best_first[0] : undefined;
    if (!best) return problem(result);
    return phrases.offerRide({
      name: best.name, fareInr: best.estimated_fare_inr, waitMin: best.wait_min, travelMin: best.travel_min,
      isCheapest: best.badges.includes("cheapest"), isFastest: best.badges.includes("fastest"),
    });
  }
  // The ride was chosen before, and this message brought the number that was missing.
  if (turn.booking.selection?.kind === "ride" && talk.hasNewPhone) return review(talk);
  const order = choiceByOrder(offeredIds, heard);
  const app = heard.rideApp ?? (["rapido", "uber", "ola", "namma-yatri"] as const).find((id) => id === order);
  if (app) return review(talk, { ride_app: app });
  if (turn.booking.selection?.kind === "ride" && !heard.text.includes("vera")) return NOT_BOOKED.book;
  wish(talk, { offeredIds: [] });
  return join(phrases.NOT_UNDERSTOOD, await ride(talk, true));
}
