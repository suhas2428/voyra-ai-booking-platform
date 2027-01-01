import { expect, test, type Page } from "@playwright/test";
import { fillPassengers, inDays, openBus, payWithDemoMoney, pickSeats, signUp } from "./helpers";

async function expectNoSideScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    const isScroller = (el: Element | null): boolean => !!el && el !== document.body
      && (/(auto|scroll|hidden|clip)/.test(getComputedStyle(el).overflowX) || isScroller(el.parentElement));
    return [...document.querySelectorAll("main *")]
      .filter((el) => el.getBoundingClientRect().right > limit + 1 && !isScroller(el.parentElement))
      .map((el) => `${el.tagName}.${el.getAttribute("class")?.slice(0, 60)}`).slice(0, 5);
  });
  expect(overflow, page.url()).toEqual([]);
}

test("every page fits a 360px phone", async ({ page }) => {
  for (const path of ["/", "/?tab=movies", "/?tab=bike", `/bus?from=chennai&to=thiruvananthapuram&date=${inDays(2)}`,
    `/movies?city=bengaluru&date=${inDays(1)}`, `/movies/night-shift-at-egmore?city=chennai&date=${inDays(1)}`, "/bike", "/login"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoSideScroll(page);
  }
});

test("a full bus booking works on a phone", async ({ page }) => {
  await openBus(page, 9);
  await expectNoSideScroll(page);
  const seats = await pickSeats(page, 1);
  await page.getByRole("button", { name: "Hold 1 seat" }).click();
  await fillPassengers(page, seats);
  await expectNoSideScroll(page);
  await page.getByRole("button", { name: "Review booking" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await signUp(page, "Phone User");
  await expect(page.getByRole("heading", { name: "Check your ticket" })).toBeVisible();
  await expectNoSideScroll(page);
  await payWithDemoMoney(page);
  await expectNoSideScroll(page);
});

test("Voyra never covers the button that holds the seats", async ({ page }) => {
  await openBus(page, 6);
  await pickSeats(page, 1);
  const hold = page.getByRole("button", { name: /^Hold 1 seat/ });
  const isOnTop = () => hold.evaluate((button) => {
    const box = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
  expect(await isOnTop()).toBe(true);
  await page.getByRole("button", { name: "Type to Voyra" }).click();
  await expect.poll(isOnTop).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("seats chosen by Voyra can be seen on a phone, on either deck", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Type to Voyra" }).click();
  const say = async (text: string) => {
    await page.getByRole("textbox", { name: "Type to Voyra" }).fill(text);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Tap to talk" })).toBeVisible();
  };
  await say("one sleeper from Chennai to Coimbatore tomorrow");
  await say("first one");
  for (const deck of ["upper", "lower"]) {
    await say(`${deck} berth`);
    const picked = page.locator('[data-seat][aria-pressed="true"]');
    await expect(picked).toHaveAttribute("data-seat", deck === "upper" ? /^U/ : /^L/);
    await expect.poll(() => picked.evaluate((seat) => {
      const box = seat.getBoundingClientRect();
      return box.width > 0 && seat.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })).toBe(true);
  }
});
