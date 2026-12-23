import { expect, test } from "@playwright/test";

const person = (visitor: string, city: string, bot: string) => {
  const at = new Date().toISOString();
  return {
    visitor, city, region: "AB", country: "CA", device: "Windows", browser: "Chrome", network: "Example Network", first: at, last: at, views: 1, bot,
    sessions: [{ start: at, end: at, from: "", steps: [{ at, kind: "view", what: "/" }] }],
  };
};

test("the visit log leaves likely bots out until asked", async ({ page }) => {
  await page.route("**/api/auth/verify", (route) => route.fulfill({ json: { ok: true, success: true, valid: true } }));
  await page.route("**/api/analytics/visits", (route) =>
    route.fulfill({ json: { visitors: [person("a", "Calgary", ""), person("b", "Ashburn", "came from a cloud server")] } }),
  );
  await page.goto("/admin");
  await page.locator('input[type="password"]').fill("test");
  await page.keyboard.press("Enter");

  await expect(page.getByText("1 person, 1 page view. Your own visits and 1 likely bot aren't counted.")).toBeVisible();
  await expect(page.getByText(/Ashburn/)).toHaveCount(0);
  await page.getByRole("button", { name: "Show likely bots" }).click();
  await expect(page.getByText(/Ashburn/)).toBeVisible();
  await expect(page.getByText("Likely a bot: came from a cloud server")).toBeVisible();
});
