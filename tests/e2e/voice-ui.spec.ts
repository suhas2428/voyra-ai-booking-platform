import { expect, test, type Page } from "@playwright/test";
import { installFakeVoice } from "./fake-voice";

/** The microphone button, live words, states and voice, with a pretend microphone. */
const status = (page: Page) => page.getByRole("region", { name: "Voyra voice agent" }).getByRole("status");
const hear = (page: Page, text: string) => page.evaluate((words) => window.fakeVoice.hear(words), text);
const isListening = (page: Page) => page.evaluate(() => window.fakeVoice.isListening());

test("one tap starts a hands-free conversation", async ({ page }) => {
  await installFakeVoice(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Voyra" }).click();
  await expect(status(page)).toHaveText("Listening");

  await hear(page, "bike from T Nagar");
  await expect(page.getByTestId("live-transcript")).toHaveText("bike from T Nagar");
  await hear(page, "bike from T Nagar to Guindy");
  await expect(page.getByTestId("live-transcript")).toHaveText("bike from T Nagar to Guindy");
  // Sent by silence alone, and answered aloud with the microphone off.
  await expect(status(page)).toHaveText("Speaking");
  expect(await isListening(page)).toBe(false);
  await expect(page).toHaveURL(/\/bike\?/);
  expect((await page.evaluate(() => window.fakeVoice.spoken)).join(" ")).toMatch(/rupees.*estimate/);

  await page.evaluate(() => window.fakeVoice.finishSpeech());
  await expect(status(page)).toHaveText("Listening");
  await expect.poll(() => isListening(page)).toBe(true);

  // A tap interrupts Voyra and listens at once.
  await hear(page, "my otp is 1234");
  await expect(status(page)).toHaveText("Speaking");
  await page.getByRole("button", { name: "Interrupt and speak" }).click();
  await expect(status(page)).toHaveText("Listening");
  expect(await isListening(page)).toBe(true);

  await page.getByRole("button", { name: "Pause listening" }).click();
  await expect(status(page)).toHaveText("Paused");
  expect(await isListening(page)).toBe(false);
});

test("listens in Tamil and answers a ride from recordings", async ({ page }) => {
  await installFakeVoice(page, { hasTamilVoice: true });
  const part = page.waitForResponse(/\/voice\/parts\/\w+\.mp3$/);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Voyra" }).click();
  await page.getByText("தமிழ்", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.fakeVoice.languages.at(-1))).toBe("ta-IN");
  await expect.poll(() => isListening(page)).toBe(true);
  await hear(page, "டி நகர்ல இருந்து கிண்டிக்கு பைக் வேணும்");
  expect((await part).ok()).toBe(true);
  await expect(status(page)).toHaveText("Speaking");
  await expect(page.getByRole("log")).toContainText(/ரூபா|₹/);
  // The same voice on every device, also on one that has its own Tamil voice.
  expect(await page.evaluate(() => window.fakeVoice.spoken)).toEqual([]);
});

test("speaks Tamil from recordings when neither Google nor the device can", async ({ page }) => {
  test.slow(); // The answers are really played, in full.
  await installFakeVoice(page);
  const parts: string[] = [];
  page.on("response", (response) => { if (/\/voice\/.+\.mp3$/.test(response.url()) && response.ok()) parts.push(response.url()); });
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Voyra" }).click();
  await page.getByText("தமிழ்", { exact: true }).click();
  await expect.poll(() => isListening(page)).toBe(true);
  await hear(page, "பஸ் வேணும்");
  await expect(status(page)).toHaveText("Speaking");
  await expect(page.getByRole("log")).toContainText("எந்த ஊர்ல இருந்து கிளம்புறீங்க?");
  // Listens again by itself when the recording ends.
  await expect(status(page)).toHaveText("Listening");
  expect(parts).toHaveLength(1);
  await expect.poll(() => isListening(page)).toBe(true);

  // An offer with names, prices and times is joined from many parts.
  await hear(page, "நாளைக்கு சென்னையில இருந்து மதுரைக்கு");
  await expect(status(page)).toHaveText("Speaking");
  await expect(page.getByRole("log")).toContainText("முதல்ல சொன்னதை எடுக்கட்டுமா?");
  await expect.poll(() => parts.length).toBeGreaterThan(6);
  await expect(status(page)).toHaveText("Listening", { timeout: 40_000 });
  expect(await page.evaluate(() => window.fakeVoice.spoken)).toEqual([]);
});

test("explains a blocked microphone and still accepts typing", async ({ page }) => {
  await installFakeVoice(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Voyra" }).click();
  await page.evaluate(() => window.fakeVoice.fail("not-allowed"));
  await expect(page.getByRole("alert").filter({ hasText: "microphone is blocked" })).toBeVisible();
  await page.getByLabel("Type to Voyra").fill("bus");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("log")).toContainText("Which city");
});

test("keeps working when the connection drops", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Type to Voyra" }).click();
  await page.route("**/api/voyra", (route) => route.abort());
  await page.getByLabel("Type to Voyra").fill("bus");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("log")).toContainText("Check your connection");
  await page.unroute("**/api/voyra");
  await page.getByLabel("Type to Voyra").fill("bus");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("log")).toContainText("Which city");
});
