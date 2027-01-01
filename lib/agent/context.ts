import type { Db } from "@/lib/db/clients";
import type { Customer } from "@/lib/services/bookings";
import { changeBooking, EMPTY_BOOKING, type BookingData } from "@/lib/store/booking-state";
import type { Phrase } from "./language";
import type { AgentAction, BookingSnapshot, Pending } from "./types";

/** Who is talking. Worked out from cookies by the route, or supplied by a test. */
export interface Caller {
  holderId: () => Promise<string>;
  /** Throws LOGIN_REQUIRED for a guest. */
  customer: () => Promise<Customer>;
  /** The caller's own database client, so row level security applies. */
  db: () => Promise<Db>;
}

/** Everything one turn of the conversation can read and change. */
export interface TurnContext {
  readonly now: Date;
  readonly caller: Caller;
  /** The booking, already including the changes made during this turn. */
  booking: BookingData;
  readonly actions: AgentAction[];
  pending: Pending | null;
  /** The sentence that must be read out while something is pending. */
  readBack: Phrase | null;
  needsLogin: boolean;
  emit: (...actions: AgentAction[]) => void;
}

export function createContext(snapshot: BookingSnapshot, caller: Caller, now: Date): TurnContext {
  const context: TurnContext = {
    now, caller, booking: { ...EMPTY_BOOKING, ...snapshot }, actions: [], pending: null, readBack: null, needsLogin: false,
    emit: (...actions) => {
      for (const action of actions) {
        context.actions.push(action);
        if (action.type !== "navigate" && action.type !== "login") {
          context.booking = { ...context.booking, ...changeBooking(context.booking, action) };
        }
      }
    },
  };
  return context;
}
