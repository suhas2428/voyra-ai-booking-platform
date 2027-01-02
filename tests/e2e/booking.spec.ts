import { expect, test } from "@playwright/test";
import { fillPassengers, freeSeats, giveWhatsapp, inDays, openBus, payWithDemoMoney, pickSeats, signUp } from "./helpers";

test("bus: a guest searches, holds seats, signs up at checkout, pays, then cancels", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByLabel("To", { exact: true }).selectOption("madurai");
  await page.getByLabel("Date").fill(inDays(3));
  await page.getByRole("button", { name: "Search buses" }).click();
  await expect(page.getByRole("heading", { name: "Chennai to Madurai" })).toBeVisible();

  await page.getByRole("button", { name: "Sleeper" }).click();
  await page.getByRole("button", { name: "Night" }).click();
  await expect(page.getByText(/\d of \d buses/)).toBeVisible();
  await page.getByRole("link", { name: "Choose seats" }).first().click();

  const seats = await pickSeats(page, 2);
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Hold 2 seats" }).click();

  await expect(page.getByRole("heading", { name: "Who is travelling?" })).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^[45]:\d\d$/);
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByText("Enter the full name.").first()).toBeVisible();
  await fillPassengers(page, seats);
  await page.getByRole("button", { name: "Review booking" }).click();

  // Login is asked only here, and the booking carries on afterwards.
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await signUp(page, "Meena Raj");
  await expect(page.getByRole("timer")).toBeVisible();
  await giveWhatsapp(page, "98765");
  await expect(page.getByText("Enter a 10-digit mobile number")).toBeVisible();
  await giveWhatsapp(page);
  await expect(page.getByRole("heading", { name: "Check your ticket" })).toBeVisible();
  await expect(page.getByText("Meena Raj, 24, female")).toBeVisible();
  await expect(page.getByText("Arun Prakash")).toBeVisible();

  await expect(page.getByText("+91 98765 43210")).toBeVisible();
  await page.getByRole("button", { name: "Change number" }).click();
  await giveWhatsapp(page, "+91 91234 56780");
  await expect(page.getByText("+91 91234 56780")).toBeVisible();

  const code = await payWithDemoMoney(page);
  await expect(page.getByRole("img", { name: `QR code for booking ${code}` })).toBeVisible();

  // Without Meta's keys, the ticket goes to WhatsApp with one tap, as a link that opens without a login.
  const chat = new URL((await page.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href"))!);
  expect(chat.origin + chat.pathname).toBe("https://wa.me/919123456780");
  const pdfLink = chat.searchParams.get("text")!.match(/PDF ticket: (\S+)/)![1]!;
  const guest = await (await browser.newContext()).request.get(pdfLink);
  expect(guest.headers()["content-type"]).toBe("application/pdf");
  expect((await (await browser.newContext()).request.get(pdfLink.split("?")[0]!)).status()).toBe(404);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download PDF" }).click()]);
  expect(download.suggestedFilename()).toBe(`VOYRA-ticket-${code}.pdf`);

  await page.getByRole("link", { name: "All my bookings" }).click();
  await page.getByRole("link", { name: new RegExp(code) }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText(/You get back ₹/)).toBeVisible();
  await page.getByRole("button", { name: "Keep my booking" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByRole("heading", { name: "Cancelled ticket" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Send on WhatsApp" })).toHaveCount(0);
  await page.goto("/bookings");
  await expect(page.getByRole("heading", { name: "Past and cancelled" })).toBeVisible();
});

test("movie: from the city to the ticket", async ({ page }) => {
  await page.goto("/signup");
  await signUp(page, "Karthik N");
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await page.getByRole("tab", { name: "Movies" }).click();
  await page.getByLabel("City").selectOption("coimbatore");
  await page.getByLabel("Date").fill(inDays(1));
  await page.getByRole("button", { name: "Find movies" }).click();
  await page.getByRole("link", { name: /Malligai Express/ }).click();
  await expect(page.getByRole("heading", { name: "Kovai Kottagai" })).toBeVisible();
  await page.locator('a[href^="/shows/"]').first().click();

  const seats = await pickSeats(page, 3);
  await page.getByRole("button", { name: "Hold 3 seats" }).click();
  await giveWhatsapp(page);
  await expect(page.getByRole("heading", { name: "Malligai Express" })).toBeVisible();
  for (const seat of seats) await expect(page.getByText(seat, { exact: true })).toBeVisible();
  await payWithDemoMoney(page);
  await page.goto("/bookings");
  await expect(page.getByText(`Seats ${seats.join(", ")}`)).toBeVisible();
});

test("bike: compares four apps and books a demo ride", async ({ page }) => {
  await page.goto("/signup?next=/?tab=bike");
  await signUp(page, "Nila V");
  await page.getByRole("button", { name: "Compare bikes" }).click();
  await expect(page.getByRole("heading", { name: "T Nagar to Guindy" })).toBeVisible();
  for (const name of ["Rapido", "Uber", "Ola", "Namma Yatri"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(`^${name} website`) })).toHaveAttribute("rel", /noopener/);
  }
  await expect(page.getByText("Estimated fare", { exact: true })).toHaveCount(4);
  await expect(page.getByText("Best overall")).toHaveCount(1);
  await page.getByRole("button", { name: "Book demo ride at Rapido rates" }).click();
  await giveWhatsapp(page);
  await expect(page.getByRole("heading", { name: "Check your ticket" })).toBeVisible();
  await expect(page.getByText("Estimated fare", { exact: true })).toBeVisible();
  await payWithDemoMoney(page);
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByRole("heading", { name: "Cancelled ticket" })).toBeVisible();
});

test("two people cannot hold the same seat", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  await Promise.all([openBus(page, 5), openBus(other, 5)]);
  const [seat] = await pickSeats(page, 1);
  await other.locator(`[data-seat="${seat}"]`).click();
  await page.getByRole("button", { name: "Hold 1 seat" }).click();
  await expect(page.getByRole("heading", { name: "Who is travelling?" })).toBeVisible();

  await other.getByRole("button", { name: "Hold 1 seat" }).click();
  await expect(other.getByText("Someone else just took one of those seats.")).toBeVisible();
  await expect(other.locator(`[data-seat="${seat}"]`)).toHaveAttribute("aria-disabled", "true");
  await expect(other.getByText("No seats picked yet")).toBeVisible();
});

test("an expired hold explains itself and can be held again", async ({ page }) => {
  await page.clock.install();
  await openBus(page, 6);
  const seats = await pickSeats(page, 1);
  await page.getByRole("button", { name: "Hold 1 seat" }).click();
  await fillPassengers(page, seats);
  await page.clock.fastForward("05:05");
  await expect(page.getByRole("heading", { name: "Your 5-minute hold has ended" })).toBeVisible();
  await page.getByRole("button", { name: `Hold ${seats[0]} again` }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Meena Raj");
});

test("a double click on pay makes one booking", async ({ page }) => {
  await page.goto("/signup?next=/?tab=bike");
  await signUp(page, "Double Click");
  await page.getByRole("button", { name: "Compare bikes" }).click();
  await page.getByRole("button", { name: /Book demo ride/ }).first().click();
  await giveWhatsapp(page);
  await page.getByRole("button", { name: "Go to demo payment" }).click();
  await page.getByRole("button", { name: /^Pay ₹/ }).dblclick();
  await expect(page.getByRole("heading", { name: "You are booked" })).toBeVisible();
  await page.goto("/bookings");
  await expect(page.getByRole("link", { name: /booking VYR/ })).toHaveCount(1);
});

test("seats work with the keyboard and stop at six", async ({ page }) => {
  await openBus(page, 7);
  const first = freeSeats(page).first();
  const start = await first.getAttribute("data-seat");
  await first.focus();
  await page.keyboard.press("Space");
  await expect(page.locator(`[data-seat="${start}"]`)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-seat]:focus")).not.toHaveAttribute("data-seat", start ?? "");
  await pickSeats(page, 5);
  await freeSeats(page).first().click();
  await expect(page.getByText("You can book up to 6 seats at a time.")).toBeVisible();
});
