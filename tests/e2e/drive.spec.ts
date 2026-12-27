import { expect, test } from "@playwright/test";

const SIZES = [[320, 568], [390, 844], [844, 390], [1280, 800]];

for (const path of ["/"]) {
  test.describe(path, () => {
    for (const [width, height] of SIZES) {
      test(`nothing overflows sideways at ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      });
    }

    test("has the name, the email and the résumé", async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Abdelrahman");
      await expect(page.locator('a[href^="mailto:"]').first()).toBeAttached();
      await expect(page.locator('a[href="/Abdelrahman_Mohamed_Resume.pdf"]').first()).toBeAttached();
      await expect(page.getByText("ApplyOps")).toHaveCount(0);
    });

    test("has no accessibility violations", async ({ page }) => {
      await page.goto(path);
      await page.waitForSelector('.loader:not([data-phase="loading"])');
      await page.keyboard.press("Enter");
      await expect(page.locator(".loader")).toBeHidden();
      await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
      const bad = await page.evaluate(async () => {
        // Text over the moving picture can't be measured from the page's own colours.
        const { violations } = await (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe.run(
          { exclude: [[".hero"], [".end"], ["nextjs-portal"]] },
          { runOnly: ["wcag2a", "wcag2aa"] },
        );
        return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
      });
      expect(bad).toEqual([]);
    });
  });
}

test("the drive's signs fit on the screen while parked", async ({ page }) => {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const id of ["cyd", "genlabs", "motionlab", "dawnrank", "groovi", "eightfold", "experience"]) {
      await page.evaluate((id) => {
        const el = document.getElementById(id)!;
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + 60, behavior: "instant" });
      }, id);
      const box = (await page.locator(`#${id} .panel`).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(-1);
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
      // The first link is in view without scrolling inside the sign.
      const link = page.locator(`#${id} .panel .btn`).first();
      if (await link.count()) {
        const b = (await link.boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height);
      }
    }
  }
});

/** Sound is refused until a real tap or key, as browsers do for a first visit. */
const strictSound = () => {
  let touched = false;
  for (const t of ["pointerup", "keydown"]) addEventListener(t, (e) => { touched ||= e.isTrusted; }, true);
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    return touched ? play.call(this) : Promise.reject(new DOMException("blocked", "NotAllowedError"));
  };
};
const playing = () => !document.querySelector("audio")!.paused;

test("the loading screen covers the page, then one press starts the drive and the music", async ({ page }) => {
  await page.addInitScript(strictSound);
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator(".loader")).toBeVisible();
  const start = page.getByRole("button", { name: "Start driving" });
  await start.click();
  await expect(page.locator(".loader")).toBeHidden();
  await expect(page.locator(".drive[data-gl]")).toBeAttached();
  await expect.poll(() => page.evaluate(playing)).toBe(true);
  expect(await page.evaluate(() => document.querySelector("audio")!.src)).toContain("drive-1");

  // Paused once, it stays off on the next visit, and the drive opens without asking.
  await page.getByRole("button", { name: "Pause music" }).click();
  await page.reload();
  await expect(page.locator(".loader")).toBeHidden();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  expect(await page.evaluate(playing)).toBe(false);
});

test("with nobody touching anything the drive opens by itself", async ({ page }) => {
  await page.addInitScript(strictSound);
  await page.goto("/");
  await expect(page.locator(".loader")).toBeHidden({ timeout: 25_000 });
  expect(await page.evaluate(playing)).toBe(false);
});

test("without WebGL the drive still shows the name and the pictures", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expect(page.locator(".loader")).toBeHidden();
  await expect(page.locator(".drive[data-gl]")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.locator(".panel .still").first()).toBeVisible();
});

test("the simple page fits a small phone and leads back to the drive", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/simple");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('.simple a[href="/"]')).toBeAttached();
});
