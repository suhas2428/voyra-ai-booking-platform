import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { addDays, istDateOf } from "../../lib/domain/time";

/** Each test uses its own day, so parallel tests never compete for seats. */
export const inDays = (days: number) => addDays(istDateOf(new Date()), days);

export async function signUp(page: Page, name: string): Promise<void> {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(`e2e-${randomUUID()}@example.com`);
  await page.getByLabel("Password").fill("night-bus-2027");
  await page.getByRole("button", { name: "Create account" }).click();
}

export const freeSeats = (page: Page) => page.locator('[data-seat][aria-disabled="false"][aria-pressed="false"]:visible');

/** Opens the first bus of the day with plenty of seats and waits for its seat map. */
export async function openBus(page: Page, day: number): Promise<void> {
  await page.goto(`/bus?from=chennai&to=madurai&date=${inDays(day)}`);
  await page.getByRole("link", { name: "Choose seats" }).first().click();
  await expect(page.getByRole("heading", { name: "Choose your seats" })).toBeVisible();
}

export async function pickSeats(page: Page, count: number): Promise<string[]> {
  await expect(freeSeats(page).first()).toBeVisible();
  const seatNos = await freeSeats(page).evaluateAll((seats, n) => seats.slice(0, n).map((seat) => seat.getAttribute("data-seat") ?? ""), count);
  expect(seatNos).toHaveLength(count);
  for (const seatNo of seatNos) {
    await page.locator(`[data-seat="${seatNo}"]`).click();
    await expect(page.locator(`[data-seat="${seatNo}"]`)).toHaveAttribute("aria-pressed", "true");
  }
  return seatNos;
}

export async function fillPassengers(page: Page, seatNos: string[]): Promise<void> {
  const names = ["Meena Raj", "Arun Prakash", "Divya S"];
  for (const [i, seatNo] of seatNos.entries()) {
    const group = page.getByRole("group", { name: `Passenger in seat ${seatNo}` });
    await group.getByLabel("Full name").fill(names[i] ?? "Guest");
    await group.getByLabel("Age").fill(String(24 + i));
    await group.getByLabel("Gender").selectOption("female");
  }
}

export async function giveWhatsapp(page: Page, typed = "98765 43210"): Promise<void> {
  await page.getByLabel("WhatsApp number").fill(typed);
  await page.getByRole("button", { name: "Continue to review" }).click();
}

export async function payWithDemoMoney(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Go to demo payment" }).click();
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByRole("heading", { name: "You are booked" })).toBeVisible();
  return page.getByTestId("booking-code").innerText();
}
