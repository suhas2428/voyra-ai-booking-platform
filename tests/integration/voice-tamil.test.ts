import { afterAll, describe, expect, it, vi } from "vitest";
import { GeminiUnavailable } from "@/lib/agent/gemini/client";
import { streamSpeech } from "@/lib/agent/gemini/voice";
import { getMyBookings } from "@/lib/services/bookings";
import { createUser, deleteUsers, type TestUser } from "../support/booking-fixtures";
import { startFakeGemini } from "../support/fake-gemini";
import { createVoiceClient } from "../support/voice-client";

/** Whole conversations in everyday Tamil, in the script that Chrome's Tamil recognition writes. */
const users: TestUser[] = [];
afterAll(() => deleteUsers(users));

async function newClient() {
  const user = await createUser("கவிதா");
  users.push(user);
  const client = createVoiceClient({ user, hasTamilVoice: true, recognition: "ta-IN" });
  /** Says one sentence. Every spoken answer must be Tamil, without English letters or digits. */
  const say = async (words: string) => {
    const reply = await client.conversation.send(words);
    expect(reply.speechLanguage).toBe("ta-IN");
    expect(reply.speechText).not.toMatch(/[a-z\d₹]/i);
    return reply;
  };
  const sayAll = async (...lines: string[]) => {
    for (const line of lines.slice(0, -1)) await say(line);
    return say(lines.at(-1)!);
  };
  return { ...client, user, say, sayAll };
}

describe("Tamil conversations", () => {
  it("books a bus one answer at a time", async () => {
    const { user, client, say, sayAll } = await newClient();
    const readBack = await sayAll("எனக்கு மதுரை போகணும்", "சென்னையிலிருந்து", "நாளைக்கு", "முதல்ல இருக்கறது எடுத்துக்கோ", "ரெண்டு பேர்",
      "என் பேரு கவிதா வயசு முப்பது பொம்பள", "அடுத்தவர் ரமேஷ் 35 வயசு ஆம்பள", "ஒன்பது எட்டு ஏழு ஆறு ஐந்து நான்கு மூன்று இரண்டு ஒன்று பூஜ்யம்");
    for (const detail of ["சென்னையில இருந்து மதுரைக்கு", "கவிதா, ரமேஷ்", "+91 98765 43210"]) expect(readBack.displayText).toContain(detail);
    // Hearing it again must not lose the waiting confirmation.
    expect(await say("திரும்ப சொல்லுங்க")).toEqual(readBack);
    expect(await getMyBookings(user.db)).toHaveLength(0);
    await say("ஆமாங்க புக் பண்ணுங்க");
    const [booking] = await getMyBookings(user.db);
    expect(booking!.summary.seats.map(({ passenger }) => [passenger?.name, passenger?.age, passenger?.gender])).toEqual([["கவிதா", 30, "female"], ["ரமேஷ்", 35, "male"]]);
    expect(client.path).toBe(`/bookings/${booking!.code}`);
  });
  it("books a film in one go", async () => {
    const { user, sayAll } = await newClient();
    await sayAll("நாளைக்கு சாயந்திரம் கோயம்புத்தூர்ல ஒரு படம் மூணு டிக்கெட் நடு வரிசை", "சரி", "9876543210", "சரி பண்ணிடுங்க");
    const [booking] = await getMyBookings(user.db);
    expect(booking).toMatchObject({ kind: "movie" });
    expect(booking!.summary.seats).toHaveLength(3);
  });
  it("books the bike app that was asked for, not the refused one, and cancels it", async () => {
    const { user, sayAll } = await newClient();
    await sayAll("அடையாறுல இருந்து மெரினா பீச்சுக்கு பைக் வேணும்", "ஊபர் வேண்டாம் ஓலா புக் பண்ணு", "98765 43210", "சரிங்க");
    const [booking] = await getMyBookings(user.db);
    expect(JSON.stringify(booking!.summary)).toMatch(/Ola/);
    await sayAll("என் கடைசி புக்கிங்க கேன்சல் பண்ணுங்க", "ஆமாங்க");
    expect((await getMyBookings(user.db))[0]!.status).toBe("cancelled");
  });
  it("answers greetings, unknown cities and errors in Tamil", async () => {
    const { say } = await newClient();
    expect((await say("வணக்கம்")).displayText).toMatch(/^வணக்கம்/);
    expect((await say("டெல்லிக்கு போகணும்")).displayText).toContain("சர்வீஸ் இல்லை");
    expect((await say("என் கடைசி புக்கிங்க கேன்சல் பண்ணுங்க")).displayText).toContain("புக்கிங் எதுவும் இல்லைங்க");
  });
});

describe("the online voice", () => {
  const read = async (sound: ReadableStream<Uint8Array>) => Buffer.from(await new Response(sound).arrayBuffer());

  it("streams the sound, and Google never gets the whole phone number", async () => {
    const gemini = await startFakeGemini();
    gemini.play([{ sound: [Buffer.from([1, 2, 3, 4]).toString("base64"), Buffer.from([5, 6]).toString("base64")] }]);
    const sound = await streamSpeech({ text: "வாட்ஸ்அப்ல ஒம்பது எட்டு ஏழு ஆறு அஞ்சு, நாலு மூணு ரெண்டு ஒண்ணு பூஜ்ஜியம் நம்பருக்கு.", language: "ta-IN" }, { ...gemini.settings, model: "voice-model" }, new AbortController().signal);
    expect([...await read(sound)]).toEqual([1, 2, 3, 4, 5, 6]);
    const sent = JSON.stringify(gemini.seen[0]!.body);
    expect(gemini.seen[0]!.body).toMatchObject({ model: "voice-model", stream: true, store: false, response_format: { type: "audio" } });
    expect(sent).toContain("நாலு மூணு ரெண்டு ஒண்ணு பூஜ்ஜியம்".split(" ").slice(1).join(" "));
    expect(sent).not.toContain("ஒம்பது எட்டு");
    await gemini.stop();
  });
  it("turns Google's errors into one that the page can handle", async () => {
    const gemini = await startFakeGemini();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    gemini.play([{ status: 429 }]);
    await expect(streamSpeech({ text: "hello", language: "en-IN" }, gemini.settings, new AbortController().signal)).rejects.toBeInstanceOf(GeminiUnavailable);
    gemini.play([{ sound: [] }]);
    await expect(streamSpeech({ text: "hello", language: "en-IN" }, gemini.settings, new AbortController().signal)).rejects.toBeInstanceOf(GeminiUnavailable);
    log.mockRestore();
    await gemini.stop();
  });
});
