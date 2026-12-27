import { test, expect } from "@playwright/test";

test.describe("classic home page", () => {
  test("shows the name, the flagship project and a way to get in touch", async ({ page }) => {
    await page.goto("/classic");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Abdelrahman");
    await expect(page.getByRole("heading", { name: "CYD Soccer Academy platform" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Dawnrank" })).toBeVisible();
    await expect(page.getByText("ApplyOps")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Email me" }).first()).toHaveAttribute("href", /^mailto:/);
    await expect(page.getByRole("link", { name: /^Résumé/ }).first()).toHaveAttribute("href", "/Abdelrahman_Mohamed_Resume.pdf");
  });

  test("shows all four projects, each with a picture and working links", async ({ page }) => {
    await page.goto("/classic");
    for (const name of ["CYD Soccer Academy platform", "Dawnrank", "Groovi Café", "Eightfold"]) {
      const project = page.getByRole("article", { name });
      await expect(project).toHaveCount(1);
      await expect(project.locator("dd")).toHaveCount(3);
      await expect(project.locator("a.rkey.is-solid").first()).toBeAttached();
    }
    await expect(page.locator('main img[src*="portrait-snow"]')).toHaveCount(1);
  });

  for (const width of [360, 768, 1280, 1920]) {
    test(`nothing overflows sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/classic");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("the hero fits one screen on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/classic");
    const keys = await page.locator(".reel-hero .keys").boundingBox();
    const photo = await page.locator(".reel-hero .portrait").boundingBox();
    const name = await page.getByRole("heading", { level: 1 }).boundingBox();
    expect(keys!.y + keys!.height).toBeLessThanOrEqual(667);
    expect(photo!.y + photo!.height).toBeLessThanOrEqual(name!.y);
  });

  for (const [width, height] of [[320, 568], [390, 664], [844, 390], [932, 430]]) {
    test(`the hero's buttons are on the first screen at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/classic");
      const keys = await page.locator(".reel-hero .keys").boundingBox();
      expect(keys!.y + keys!.height).toBeLessThanOrEqual(height);
    });
  }

  test("phones get the page with nothing pinned", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/classic");
    await expect(page.locator(".reel-tiles")).toBeHidden();
    await expect(page.locator(".reel-end")).toHaveCSS("opacity", "1");
    for (const stage of await page.locator(".reel-stage").all()) await expect(stage).toHaveCSS("position", "relative");
  });

  test("shows the AI work", async ({ page }) => {
    await page.goto("/classic");
    await expect(page.getByRole("article", { name: "Motionlab" })).toContainText("81.0%");
    await expect(page.getByRole("link", { name: /^genlabs\.ca/ })).toHaveAttribute("href", "https://genlabs.ca");
    await expect(page.getByRole("heading", { name: "Road object detection" })).toBeVisible();
  });

  test("the Contact link lands on the last screen", async ({ page }) => {
    await page.goto("/classic#contact");
    await expect(page.getByRole("heading", { name: /Hiring for/ })).toBeVisible();
    await expect(page.locator(".reel-end")).toHaveCSS("opacity", "1");
    await expect(page.locator(".reel-end").getByRole("link", { name: "Email me" })).toBeInViewport();
  });

  test("axe finds no violations", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/classic");
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const height = await page.evaluate(() => document.body.scrollHeight);
    const found = new Set<string>();
    for (let y = 0; y < height; y += 1400) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(120);
      const ids = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run: () => Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
        return (await axe.run()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`);
      });
      ids.forEach((id) => found.add(id));
    }
    expect([...found]).toEqual([]);
  });

  test("opens the command menu with the keyboard and finds the résumé", async ({ page }) => {
    await page.goto("/classic");
    await page.keyboard.press("ControlOrMeta+k");
    const dialog = page.getByRole("dialog", { name: "Command menu" });
    await expect(dialog).toBeVisible();
    await page.keyboard.type("resume");
    await expect(dialog.getByRole("option", { name: /Open the résumé/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("enlarges a project screenshot", async ({ page }) => {
    await page.goto("/classic");
    await page.getByRole("button", { name: /Enlarge screenshots of Dawnrank/ }).click();
    const dialog = page.getByRole("dialog", { name: "Dawnrank" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("img").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("remembers the chosen theme", async ({ page }) => {
    await page.goto("/blogs");
    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: /Switch to (dark|light) theme/ }).first();
    const before = await toggle.getAttribute("aria-label");
    await toggle.click();
    const expected = before?.includes("dark") ? "dark" : "light";
    await expect(html).toHaveAttribute("data-theme", expected);
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", expected);
  });

  test("sends a page view with the ?ref= tag", async ({ page }) => {
    // Playwright sets navigator.webdriver, which the tracker skips on purpose; look like a person here.
    await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
    const sent = page.waitForRequest((request) => request.url().endsWith("/api/analytics/track") && request.method() === "POST");
    await page.goto("/?ref=resume");
    const body = JSON.parse((await sent).postData() ?? "{}");
    expect(body).toEqual({ type: "view", path: "/", referrer: "ref:resume" });
  });
});

test.describe("other pages", () => {
  test("lists posts and opens one", async ({ page }) => {
    await page.goto("/blogs");
    await expect(page.getByRole("heading", { level: 1, name: "Writing" })).toBeVisible();
    await page.locator('main a[href^="/blogs/"]').first().click();
    await expect(page).toHaveURL(/\/blogs\/.+/);
    await expect(page.getByRole("link", { name: "All writing" })).toBeVisible();
  });

  test("shows site stats", async ({ page }) => {
    await page.goto("/stats");
    await expect(page.getByRole("heading", { level: 1, name: "Site stats" })).toBeVisible();
    // With nothing counted yet (a fresh store, or a local run) the page says so instead of charting zeros.
    await expect(page.getByRole("heading", { name: /^(Page views per day, last 30 days|Nothing counted yet)$/ })).toBeVisible();
  });
});

test.describe("reduced motion", () => {
  test("shows everything without waiting on an animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/classic");
    // Reveals only hide content once motion is on, so nothing below the fold is waiting to fade in.
    await expect(page.locator("html")).not.toHaveAttribute("data-motion", "on");
    const title = page.getByRole("heading", { level: 2, name: "Experience" });
    await title.scrollIntoViewIfNeeded();
    await expect(title).toBeVisible();
    await expect(title).toHaveCSS("opacity", "1");
  });
});
