import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/services/errors";
import { defineTool, timeOfDay } from "./define";
import { showBuses } from "./search";

const PAGES = { home: "/", movies: "/movies", bike: "/bike", my_bookings: "/bookings" } as const;

export const navigateTo = defineTool({
  place: "screen",
  description: "Open a page. Searches and seat choices already open their own page, so this is rarely needed.",
  input: z.object({ page: z.enum(["home", "movies", "bike", "my_bookings", "login"]) }),
  run: async ({ page }, turn) => {
    if (page === "login") {
      turn.needsLogin = true;
      turn.emit({ type: "login", path: "/login", resume: "nothing" });
    } else turn.emit({ type: "navigate", path: PAGES[page] });
    return { opened: page };
  },
});

export const applyFilters = defineTool({
  place: "screen",
  description: "Filter or sort the bus results already on screen. Filters not mentioned stay as they are.",
  input: z.object({
    ac: z.boolean().optional(),
    seat_type: z.enum(["sleeper", "seater", "any"]).optional(),
    time_of_day: z.array(timeOfDay).max(4).optional().describe("Empty list for any time"),
    sort: z.enum(["departure", "price", "duration", "rating"]).optional(),
  }),
  run: async (input, turn) => {
    const { busSearch, busFilters, wishes } = turn.booking;
    if (!busSearch) throw new AppError("INVALID_INPUT", "Search for buses first.");
    return showBuses(turn, busSearch, {
      ac: input.ac ?? busFilters.ac,
      sleeper: input.seat_type ? input.seat_type === "sleeper" : busFilters.sleeper,
      seater: input.seat_type ? input.seat_type === "seater" : busFilters.seater,
      slots: input.time_of_day ?? busFilters.slots,
      sort: input.sort ?? busFilters.sort,
    }, wishes.count ?? 1);
  },
});

export const highlightOption = defineTool({
  place: "screen",
  description: "Point at one bus, show or ride app on screen while talking about it.",
  input: z.object({ option_id: z.string().max(80).describe("A bus_id, show_id, movie_id or ride_app from a result") }),
  run: async ({ option_id }, turn) => {
    turn.emit({ type: "highlight", ids: [option_id] });
    return { highlighted: option_id };
  },
});
