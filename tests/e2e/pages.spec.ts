import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { inDays, openBus, pickSeats } from "./helpers";

const PAGES: [name: string, path: string][] = [
  ["home", "/"],
  ["buses", `/bus?from=chennai&to=coimbatore&date=${inDays(2)}`],
  ["movies", `/movies?city=chennai&date=${inDays(1)}`],
  ["showtimes", `/movies/kadaisi-bus?city=chennai&date=${inDays(1)}`],
  ["bikes", "/bike"],
  ["login", "/login"],
  ["signup", "/signup"],
];

for (const [name, path] of PAGES) {
  test(`${name} has no accessibility violations`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target} ${v.nodes[0]?.failureSummary}`)).toEqual([]);
  });
}

test("seat maps and passenger form have no accessibility violations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target} ${v.nodes[0]?.failureSummary}`)).toEqual([]);
  };
  await openBus(page, 8);
  await pickSeats(page, 1);
  await check();
  await page.getByRole("button", { name: "Hold 1 seat" }).click();
  await expect(page.getByRole("heading", { name: "Who is travelling?" })).toBeVisible();
  await check();
  await page.goto(`/movies/kadaisi-bus?city=chennai&date=${inDays(1)}`);
  await page.locator('a[href^="/shows/"]').first().click();
  await expect(page.getByText("Screen this side")).toBeVisible();
  await check();
});

test("bad links show a helpful message, never a raw error", async ({ page }) => {
  const cases: [string, string][] = [
    [`/bus?from=chennai&to=madurai&date=${inDays(-1)}`, "Choose a date from today up to 13 days ahead."],
    ["/bus?from=chennai&to=madurai&date=nonsense", "Choose a valid date."],
    ["/bus/00000000-0000-4000-8000-000000000000", "We could not find that."],
    ["/bus/not-an-id", "Some details are missing or not valid."],
    [`/bus?from=mysuru&to=kochi&date=${inDays(1)}`, "No direct bus from Mysuru to Kochi"],
    ["/movies/unknown-film", "We could not find that."],
    ["/bike?city=chennai&pickup=chennai-adyar&drop=madurai-kk-nagar&when=now", "Choose a pickup and drop in the same city."],
    ["/nowhere", "There is no page at this address"],
  ];
  for (const [path, message] of cases) {
    await page.goto(path);
    await expect(page.getByText(message).first()).toBeVisible();
  }
});

test("private pages ask for login and the next link stays on this site", async ({ page }) => {
  await page.goto("/bookings/VYRAAAAAA");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto("/login?next=//evil.example");
  await expect(page.locator('input[name="next"]')).toHaveValue("/");
});
