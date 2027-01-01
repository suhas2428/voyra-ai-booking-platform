import { describe, expect, it } from "vitest";
import { isOnlyNo, readAnswer } from "@/lib/agent/confirmation";

describe("only a clear yes confirms", () => {
  it.each(["yes", "Yes.", "ok", "yes please", "confirm", "seri", "aama", "seri book pannu", "ஆமா", "சரி", "ஆமா புக் பண்ணுங்க", "go ahead", "book it"])("books on %j", (text) => {
    expect(readAnswer(text, "book")).toBe("yes");
  });
  it.each(["no", "vendam", "illa", "வேண்டாம்", "yes no", "cancel", "don't book", "wait", "okay cancel it", "seri vendam"])("does not book on %j", (text) => {
    expect(readAnswer(text, "book")).toBe("no");
  });
  it.each([
    "", "...", "hmm", "maybe", "yes?", "yes but change the seat", "ok what is the price", "book another one", "please", "book",
    "yesterday", "tomorrow", "sariyaa theriyala", "ஆமா ஆனா சீட் மாத்து",
  ])("treats %j as unclear", (text) => {
    expect(readAnswer(text, "book")).toBe("unclear");
  });
  it("reads 'cancel' as yes only when cancelling a ticket", () => {
    expect(readAnswer("yes cancel it", "cancel")).toBe("yes");
    expect(readAnswer("cancel pannu", "cancel")).toBe("yes");
    expect(readAnswer("don't cancel", "cancel")).toBe("no");
    expect(readAnswer("yes book it", "cancel")).toBe("unclear");
  });
  it("tells a plain no from a no with a change", () => {
    expect(isOnlyNo("illa vendam")).toBe(true);
    expect(isOnlyNo("no, change the date to Sunday")).toBe(false);
  });
});
