import { expect, test } from "@playwright/test";
import { staff } from "./helpers";

const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD ?? "";

/** Rows created here start with "E2E" so they can be cleaned up afterwards. */
test("staff add a government office; visitors see services and hours and send a correction", async ({ page, browser }) => {
  test.skip(!adminPassword, "Needs the admin password");
  test.setTimeout(240_000);
  const name = `E2E Revenue Office ${Date.now()}`;

  const admin = await staff(browser);
  await admin.goto("/admin/offices/new");
  await admin.getByLabel("Name (English)", { exact: false }).first().fill(name);
  await admin.getByLabel("Type").selectOption("REVENUE");
  await admin.getByLabel("What this office does (English)").fill("Tax registration and payment for businesses in Sodo.");
  await admin.getByLabel("Phone 1").fill("046 551 0000");
  // A wrong break time is refused on the server.
  await admin.getByLabel("Monday breakStart").fill("19:00");
  await admin.getByRole("button", { name: "Add office" }).click();
  await expect(admin.getByText(/Hours:/)).toBeVisible();
  await admin.getByRole("button", { name: /Reset to 8:30/ }).click();
  await admin.getByRole("button", { name: "Add service" }).click();
  await admin.getByLabel("Name (English)").nth(1).fill("Get a TIN number");
  await admin.getByLabel("Documents to bring (one per line)").fill("Kebele ID\nTwo passport photos");
  await admin.getByLabel("Fee").fill("Free");
  await admin.getByRole("button", { name: "Add office" }).click();
  await expect(admin).toHaveURL(/\/admin\/offices\/[a-z0-9]+$/);

  await admin.goto("/admin/offices");
  const row = admin.locator("tr", { hasText: name });
  await expect(row).toContainText("1 services");
  const href = await row.getByRole("link", { name: `View ${name}` }).getAttribute("href");
  expect(href).toMatch(/^\/offices\/e2e-revenue-office-/);

  // Public directory and office page.
  await page.goto("/offices?category=REVENUE");
  await expect(page.getByRole("link", { name })).toBeVisible();
  await page.goto(href!);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText(/^(Open now|Lunch break|Closed)$/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Call 046 551 0000/ })).toHaveAttribute("href", "tel:+251465510000");
  await expect(page.getByRole("row", { name: /Monday/ })).toContainText("8:30 AM – 5:30 PM");
  await expect(page.getByRole("row", { name: /Saturday/ })).toContainText("Closed");
  // A short list opens its first service; tapping the name folds it.
  await expect(page.getByText("Two passport photos")).toBeVisible();
  await page.getByText("Get a TIN number").click();
  await expect(page.getByText("Two passport photos")).toBeHidden();
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(ld!)).toMatchObject({ "@type": "GovernmentOffice", name, telephone: "046 551 0000" });

  // Amharic page uses the Ethiopian clock.
  // (own session: choosing Amharic is remembered for the visitor)
  const am = await browser.newPage();
  await am.goto(`/am${href}`);
  await expect(am.getByRole("row", { name: /^ሰኞ/ })).toContainText("ከጠዋቱ 2:30");
  await am.close();

  // A visitor reports a change; staff see it and mark it done.
  await page.goto(href!);
  await page.getByRole("button", { name: "Report a correction" }).click();
  await page.getByLabel(/What should we fix/).fill("E2E the office moved to the new building");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Thank you!")).toBeVisible();

  await admin.goto("/admin/offices");
  const report = admin.locator("li", { hasText: "E2E the office moved" });
  await expect(report).toBeVisible();
  await report.getByRole("button", { name: "Done" }).click();
  await expect(report.getByRole("button", { name: "Reopen" })).toBeVisible();
  await admin.close();
});
