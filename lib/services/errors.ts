/** Every expected failure has a code for the program and a message for the person. */
export const ERROR_MESSAGES = {
  INVALID_INPUT: "Some details are missing or not valid. Check them and try again.",
  NOT_FOUND: "We could not find that. It may have been removed.",
  SEATS_TAKEN: "Someone else just took one of those seats. Pick different seats.",
  HOLD_EXPIRED: "Your 5-minute seat hold has ended. Choose your seats again.",
  TOKEN_EXPIRED: "This summary is more than 5 minutes old. Review the booking again.",
  TOKEN_INVALID: "This confirmation is no longer valid. Review the booking again.",
  DEPARTED: "This one has already started, so it cannot be booked or cancelled.",
  ALREADY_CANCELLED: "This booking is already cancelled.",
  TOO_MANY_MESSAGES: "Too many tickets were sent today. Send this one with the button instead.",
  LOGIN_REQUIRED: "Log in to continue. Your booking is kept.",
  UNAVAILABLE: "We cannot reach the booking system. Check your connection and try again.",
  UNKNOWN: "Something went wrong on our side. Try again in a moment.",
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;
export interface ServiceError { code: ErrorCode; message: string }
export type Result<T> = { ok: true; data: T } | { ok: false; error: ServiceError };

export class AppError extends Error {
  constructor(readonly code: ErrorCode, message: string = ERROR_MESSAGES[code]) {
    super(message);
    this.name = "AppError";
  }
}

export function isErrorCode(value: string): value is ErrorCode {
  return Object.hasOwn(ERROR_MESSAGES, value);
}

interface DatabaseError { message: string; code?: string }

/** Database functions raise our codes as the message; anything else is logged and hidden. */
export function fromDatabase(error: DatabaseError): AppError {
  if (isErrorCode(error.message)) return new AppError(error.message);
  console.error("[database]", error.code ?? "", error.message);
  return new AppError(/fetch failed|ECONNREFUSED|network/i.test(error.message) ? "UNAVAILABLE" : "UNKNOWN");
}

/** Runs a service and turns any failure into a typed result that is safe to show. */
export async function toResult<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof AppError) {
      return { ok: false, error: { code: error.code, message: error.message } };
    }
    console.error("[service]", error);
    return { ok: false, error: { code: "UNKNOWN", message: ERROR_MESSAGES.UNKNOWN } };
  }
}
