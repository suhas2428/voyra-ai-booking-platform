import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./helpers";

/**
 * The six conversations from the brief, typed into Voyra's text box in the
 * real website. Without GEMINI_API_KEY this runs in Demo Mode.
 */
const panel = (page: Page) => page.getByRole("region", { name: "Voyra voice agent" });
const confirmButton = (page: Page) => panel(page).getByRole("button", { name: /^Confirm/ });

async function openVoyra(page: Page, path = "/"): Promise<void> {
  await page.goto(path);
  await page.getByRole("button", { name: "Type to Voyra" }).click();
  await expect(panel(page).getByLabel("Type to Voyra")).toBeFocused();
}

/** Types a message and returns Voyra's answer. */
async function say(page: Page, text: string): Promise<string> {
  const answers = panel(page).getByRole("log").getByRole("listitem").filter({ hasText: /^Voyra: / });
  const before = await answers.count();
  await panel(page).getByLabel("Type to Voyra").fill(text);
  await panel(page).getByRole("button", { name: "Send" }).click();
  await expect(answers).toHaveCount(before + 1, { timeout: 15_000 });
  return (await answers.last().innerText()).replace("Voyra: ", "");
}

async function signUpFirst(page: Page): Promise<void> {
  await page.goto("/signup?next=/bookings");
  await signUp(page, "Kavya R");
  // The whole path, because "/signup?next=/bookings" also contains "/bookings".
  await expect(page).toHaveURL((url) => url.pathname === "/bookings");
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
}

test("1. books two sleepers in Tanglish as a guest, with the login on screen", async ({ page }) => {
  await openVoyra(page);
  await expect(panel(page)).toContainText("Demo Mode");
  await say(page, "Naalaiku night Chennai la irunthu Madurai ku rendu sleeper ticket book pannu");
  await expect(page).toHaveURL(/\/bus\?from=chennai&to=madurai/);
  await expect(page.getByRole("button", { name: /sleeper/i }).or(page.getByLabel(/sleeper/i)).first()).toBeVisible();
  await expect(page.getByText("Voyra suggests")).toHaveCount(1);

  await say(page, "first one");
  await expect(page).toHaveURL(/\/bus\/[0-9a-f-]+$/);
  const picked = page.locator('[data-seat][aria-pressed="true"]:visible');
  await expect(picked).toHaveCount(2);
  // The seats are really in sight, not behind the panel.
  await expect.poll(() => picked.first().evaluate((seat) => {
    const box = seat.getBoundingClientRect();
    return seat.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  })).toBe(true);
  expect(await say(page, "Priya 24 female, Arun 26 male")).toMatch(/WhatsApp number/);
  await say(page, "98765 43210");
  await expect(page).toHaveURL(/\/login\?next=\/checkout/);

  await page.getByRole("link", { name: "Create an account" }).click();
  await signUp(page, "Kavya R");
  await expect(page.getByRole("heading", { name: "Check your ticket" })).toBeVisible();
  // Voyra goes on by itself after the login, and reads back every detail.
  await expect(panel(page).getByRole("log")).toContainText(/Chennai to Madurai.*Priya, Arun.*₹/);
  await say(page, "seri");
  await expect(page.getByRole("heading", { name: "You are booked" })).toBeVisible();
  const code = await page.getByTestId("booking-code").innerText();
  await expect(panel(page).getByRole("log")).toContainText(code);
});

test("2. books three cinema seats in the middle", async ({ page }) => {
  await signUpFirst(page);
  await openVoyra(page);
  await say(page, "Innaiku evening Coimbatore la oru padam, moonu ticket, middle row");
  await expect(page).toHaveURL(/\/movies\?city=coimbatore/);
  // Late in the evening there may be nothing left today. Voyra then offers tomorrow.
  if (/paakatuma\?$/.test(await panel(page).getByRole("log").getByRole("listitem").last().innerText())) await say(page, "seri");
  await expect(page.getByText("Voyra suggests").first()).toBeVisible();
  await say(page, "mudhal option");
  await expect(page.locator('[data-seat][aria-pressed="true"]:visible')).toHaveCount(3);
  await say(page, "98765 43210");
  await expect(page.getByRole("heading", { name: "Check your ticket" })).toBeVisible();
  await confirmButton(page).click();
  await expect(page.getByRole("heading", { name: "You are booked" })).toBeVisible();
});

test("3 and 6. recommends a bike app, books it, then cancels the latest booking", async ({ page }) => {
  await signUpFirst(page);
  await openVoyra(page, "/bookings");
  const advice = await say(page, "Ippo T Nagar la irunthu Guindy ku bike venum, entha app best?");
  expect(advice).toMatch(/best.*estimate/i);
  await expect(page.getByText("Voyra suggests")).toHaveCount(1);
  await say(page, "seri");
  await say(page, "98765 43210");
  await expect(page.getByRole("heading", { name: "Check your ticket" })).toBeVisible();
  await say(page, "aama");
  await expect(page.getByRole("heading", { name: "You are booked" })).toBeVisible();
  const code = await page.getByTestId("booking-code").innerText();

  expect(await say(page, "latest booking cancel pannu")).toContain(code);
  await say(page, "vendam");
  await expect(page.getByRole("heading", { name: "Cancelled ticket" })).toHaveCount(0);
  await say(page, "latest booking cancel pannu");
  await say(page, "aama");
  await expect(page.getByRole("heading", { name: "Cancelled ticket" })).toBeVisible();
});

test("4 and 5. changes the date after choosing seats, then says no", async ({ page }) => {
  await signUpFirst(page);
  await openVoyra(page);
  await say(page, "I need one ticket from Salem to Chennai tomorrow");
  await say(page, "yes");
  await expect(page.locator('[data-seat][aria-pressed="true"]:visible')).toHaveCount(1);
  const before = page.url();
  await say(page, "change the date to day after tomorrow");
  await expect(page).toHaveURL(/\/bus\?from=salem&to=chennai/);
  await say(page, "first one");
  await expect(page.locator('[data-seat][aria-pressed="true"]:visible')).toHaveCount(1);
  expect(page.url()).not.toBe(before);
  expect(await say(page, "Meena 30 female 98765 43210")).toMatch(/Shall I book it\?$/);
  await expect(page.getByRole("heading", { name: "Check your ticket" })).toBeVisible();

  expect(await say(page, "no")).toMatch(/nothing is booked/i);
  await expect(confirmButton(page)).toHaveCount(0);
  await page.goto("/bookings");
  await expect(page.getByRole("heading", { name: /no bookings|nothing/i })).toBeVisible();
});

test("the summary read out by Voyra can also be paid for by hand", async ({ page }) => {
  await signUpFirst(page);
  await openVoyra(page);
  await say(page, "bike from T Nagar to Guindy");
  await say(page, "ok");
  await say(page, "98765 43210");
  await page.getByRole("button", { name: "Go to demo payment" }).click();
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByRole("heading", { name: "You are booked" })).toBeVisible();
});

test("the route refuses other websites and broken input", async ({ request, baseURL }) => {
  const post = (headers: Record<string, string>, data: unknown) => request.post("/api/voyra", { headers, data });
  expect((await post({ origin: "https://evil.example" }, {})).status()).toBe(403);
  const broken = await (await post({ origin: baseURL! }, { message: "x".repeat(5_000) })).json() as { ok: boolean; error: { code: string } };
  expect(broken).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
});

test("the panel has no accessibility problems and closes with Escape", async ({ page }) => {
  await openVoyra(page);
  await say(page, "bus to Madurai");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target).join()}`)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Talk to Voyra" })).toBeFocused();
});
