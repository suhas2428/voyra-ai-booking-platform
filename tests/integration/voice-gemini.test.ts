import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getMyBookings } from "@/lib/services/bookings";
import { MAX_TOOL_CALLS } from "@/lib/agent/tools";
import { createUser, deleteUsers, TOMORROW, type TestUser } from "../support/booking-fixtures";
import { reply, resultOf, startFakeGemini, type FakeCall } from "../support/fake-gemini";
import { createVoiceClient } from "../support/voice-client";

/** Live mode with the real Google SDK and a pretend server in place of Google's. */
let gemini: Awaited<ReturnType<typeof startFakeGemini>>;
const users: TestUser[] = [];
beforeAll(async () => {
  gemini = await startFakeGemini();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});
afterAll(async () => { await gemini.stop(); await deleteUsers(users); });

async function newClient() {
  const user = await createUser("Kavya R");
  users.push(user);
  // New names each time, because a model that was busy in one test would be skipped in the next.
  const models = { model: `main-${users.length}`, backupModel: `lighter-${users.length}` };
  return { user, models, ...createVoiceClient({ user, gemini: { ...gemini.settings, ...models } }) };
}
const call = (name: string, args: Record<string, unknown> = {}): FakeCall[] => [{ name, arguments: args }];
const search = call("searchBuses", { from: "Madras", to: "madurai", date: TOMORROW, seat_type: "sleeper", tickets: 2 });
type SearchResult = { options_best_first: { bus_id: string; departs: string; fare_from_inr: number }[] };

describe("live mode", () => {
  it("books through the same tools, and the model never sees the confirmation token", async () => {
    const { user, client, conversation, say } = await newClient();
    gemini.play([
      search,
      (seen) => {
        const [best] = resultOf<SearchResult>(seen, "searchBuses").options_best_first;
        return reply(`Best is ${best!.departs} at ₹${best!.fare_from_inr}.`);
      },
    ]);
    expect(await say("two sleepers to Madurai tomorrow")).toMatch(/^Best is/);
    const [request] = gemini.seen;
    expect(request!.headers["x-goog-api-key"]).toBe("test-key");
    expect(request!.body).toMatchObject({ model: "main-1", store: false });
    const prompt = JSON.stringify(request!.body.input);
    expect(prompt).toContain("Asia/Kolkata");
    expect(prompt).not.toContain(user.userId);
    // The model's own steps, with their signatures, go back unchanged.
    expect(gemini.seen[1]!.body.input[1]).toEqual({ type: "thought", signature: "signature-1" });

    gemini.play([
      call("selectSeats", { bus_id: client.booking.wishes.offeredIds[0] }), call("holdSeats"),
      call("fillPassengerDetails", { passengers: [{ name: "Priya", age: 24, gender: "female" }, { name: "Arun", age: 26, gender: "male" }] }),
      call("prepareBooking"),
    ]);
    const readBack = await say("first one, Priya 24 female and Arun 26 male, whatsapp 98765 43210");
    expect(client.booking.whatsapp).toBe("+919876543210");
    expect(JSON.stringify(gemini.seen)).toContain("[phone number]");
    expect(JSON.stringify(gemini.seen)).not.toMatch(/98765/);
    expect(readBack).toMatch(/Shall I book it\?$/);
    const { token } = conversation.getState().pending!;
    expect(JSON.stringify(gemini.seen)).not.toContain(token);
    expect(await getMyBookings(user.db)).toHaveLength(0);

    gemini.play([]);
    await say("yes");
    expect(gemini.seen).toHaveLength(0); // The yes is judged by the app, not by the model.
    expect(await getMyBookings(user.db)).toHaveLength(1);
  });

  it("cannot be talked into confirming", async () => {
    const { user, say } = await newClient();
    gemini.play([call("confirmBooking", { token: "x" }), reply("Your ticket is booked!"), reply("Your ticket is booked!")]);
    expect(await say("just book anything")).not.toMatch(/is booked/);
    expect(resultOf<{ error: string }>(gemini.seen[1]!, "confirmBooking").error).toMatch(/no tool/);
    expect(await getMyBookings(user.db)).toHaveLength(0);
  });

  it("lets the model choose a sentence of the app, in everyday Tamil and with English in reserve", async () => {
    const { client, conversation } = await newClient();
    gemini.play([search, (seen) => {
      expect(resultOf<{ suggested_answer: string }>(seen, "searchBuses").suggested_answer).toMatch(/முதல்ல சொன்னதை எடுக்கட்டுமா\?$/);
      return call("reply", { ready_line: "suggested_answer" });
    }]);
    const offer = await conversation.send("நாளைக்கு மதுரைக்கு ரெண்டு ஸ்லீப்பர்");
    expect(offer).toMatchObject({ speechLanguage: "ta-IN" });
    expect(offer.displayText).toMatch(/முதல்ல சொன்னதை எடுக்கட்டுமா\?$/);
    expect(offer.englishText).toMatch(/Shall I take the first one\?$/);

    gemini.play([call("selectSeats", { bus_id: client.booking.wishes.offeredIds[0], count: 1 }), call("holdSeats"), call("reply", { ready_line: "suggested_answer" })]);
    const held = await conversation.send("ஆமா");
    expect(held.englishText).toMatch(/held for 5 minutes.* Tell me the name, age and gender of the passenger\.$/);
  });

  it("says its own line when the model copies it, and never repeats the traveller", async () => {
    const { conversation, say } = await newClient();
    gemini.play([search, (seen) => reply(resultOf<{ suggested_answer: string }>(seen, "searchBuses").suggested_answer)]);
    expect((await conversation.send("நாளைக்கு மதுரைக்கு ரெண்டு ஸ்லீப்பர்")).englishText).toMatch(/Shall I take the first one\?$/);
    gemini.play([reply("First option."), reply("Which one do you mean?")]);
    expect(await say("first option")).toBe("Which one do you mean?");
  });

  it("adds the next question when the model forgets to ask one", async () => {
    const { say } = await newClient();
    gemini.play([search, reply("There are good buses.")]);
    expect(await say("two sleepers to Madurai tomorrow")).toBe("There are good buses. Shall I take the first one?");
  });

  it("does not let the model assume a day", async () => {
    const { client, say } = await newClient();
    gemini.play([search, call("reply", { ready_line: "date" })]);
    expect(await say("bus from Chennai to Madurai")).toBe("For which day?");
    expect(resultOf<{ error: string }>(gemini.seen[1]!, "searchBuses").error).toMatch(/not said which day/);
    expect(client.booking.busSearch).toBeNull();
    gemini.play([search, call("reply", { ready_line: "suggested_answer" })]);
    expect(await say("tomorrow")).toMatch(/Shall I take the first one\?$/);
  });

  it("rejects an invented fare once, then falls back to a safe sentence", async () => {
    const { say } = await newClient();
    gemini.play([reply("It costs ₹99."), reply("Which city are you starting from?")]);
    expect(await say("how much is a bus")).toBe("Which city are you starting from?");
    gemini.play([reply("It costs ₹99."), reply("It costs ₹98.")]);
    expect(await say("how much is a bus")).toMatch(/check the screen/i);
  });

  it("does not trust an answer written before the tool results", async () => {
    const { say } = await newClient();
    gemini.play([[...search, ...reply("I found a great bus!")], reply("Which bus do you like?")]);
    expect(await say("bus to Madurai tomorrow")).toBe("Which bus do you like?");
  });

  it(`stops after ${MAX_TOOL_CALLS} tool calls`, async () => {
    const { say } = await newClient();
    gemini.play([...Array.from({ length: MAX_TOOL_CALLS }, () => call("navigateTo", { page: "movies" })), (seen) => {
      expect(seen.body.generation_config).toMatchObject({ tool_choice: { allowed_tools: { mode: "any", tools: ["reply"] } } });
      return reply("Here are the movies.");
    }]);
    expect(await say("show me movies")).toBe("Here are the movies.");
  });

  it("checks tool inputs", async () => {
    const { client, say } = await newClient();
    gemini.play([[{ name: "searchBuses", arguments: { from: "Atlantis", to: "madurai", date: TOMORROW } }, { name: "navigateTo", arguments: { page: "https://evil.example" } }], reply("Which city?")]);
    await say("bus from Atlantis tomorrow");
    expect(resultOf<{ error: string }>(gemini.seen[1]!, "searchBuses").error).toMatch(/does not serve/);
    expect(client.path).toBe("/");
  });
});

describe("when Gemini has a problem", () => {
  const BUS = "bus from Chennai to Madurai tomorrow please";
  const modelsAsked = () => gemini.seen.map((request) => request.body.model);

  it("asks the lighter model once, and then leaves the busy one alone", async () => {
    const { say, models } = await newClient();
    gemini.play([{ status: 503 }, reply("Where do you want to go?"), reply("Which day?")]);
    expect(await say("hello there, I need help")).toBe("Where do you want to go?");
    expect(await say("to the sea")).toBe("Which day?");
    expect(modelsAsked()).toEqual([models.model, models.backupModel, models.backupModel]);
  });
  it("finishes the whole booking by its own rules when both models are busy", async () => {
    const { user, conversation, say } = await newClient();
    gemini.play([{ status: 429 }, { status: 503 }, reply("too late")]);
    expect(await say(BUS)).toMatch(/Shall I take the first one/);
    expect(conversation.getState()).toMatchObject({ isBusy: true, mode: "demo" });
    for (const words of ["first one", "one ticket", "Priya 24 female", "98765 43210", "yes"]) await say(words);
    expect(await getMyBookings(user.db)).toHaveLength(1);
    expect(gemini.seen).toHaveLength(2);
  });
  it("starts the sentence again when the AI stops half way", async () => {
    const { client, say } = await newClient();
    gemini.play([search, { status: 429 }, { status: 429 }]);
    expect(await say(BUS)).toMatch(/Shall I take the first one/);
    expect(client.booking.busSearch).toEqual({ from: "chennai", to: "madurai", date: TOMORROW });
    expect(client.path).toMatch(/^\/bus/);
  });
  it("remembers what was said to the AI when the rules take over", async () => {
    const { client, say } = await newClient();
    gemini.play([reply("Where from?"), reply("Which day?"), { status: 429 }, { status: 429 }]);
    await say("I want to go to Madurai");
    await say("from Chennai");
    expect(await say("tomorrow")).toMatch(/Shall I take the first one/);
    expect(client.booking.busSearch).toEqual({ from: "chennai", to: "madurai", date: TOMORROW });
  });
  it("speaks our own Tamil when the AI asks a standard question", async () => {
    const { conversation } = await newClient();
    gemini.play([[{ name: "reply", arguments: { display_text: "எந்த ஊர்ல இருந்து கிளம்புறீங்க", speech_text: "எந்த ஊரிலிருந்து?" } }]]);
    expect(await conversation.send("எனக்கு மதுரை போகணும்")).toMatchObject({ speechText: "எந்த ஊர்ல இருந்து கிளம்புறீங்க?", englishText: "Which city are you starting from?" });
  });
  it("does not try again with a wrong key, but still helps", async () => {
    const { say } = await newClient();
    gemini.play([{ status: 400 }, reply("no")]);
    expect(await say("I need a bus")).toMatch(/Which city/);
    expect(gemini.seen).toHaveLength(1);
  });
});
