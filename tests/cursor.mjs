import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.SPHERE_TEST_URL || "http://localhost:3000/";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "msedge",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 800 },
  });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /hydrat/i.test(m.text())) errors.push(m.text());
  });
  const cursor = page.locator("[data-cursor]");
  const menu = page.getByRole("button", { name: "Explore", exact: true });
  // A previously saved custom style should have no effect on the site.
  await page.addInitScript(() =>
    localStorage.setItem("swetark.cursor", "Sphere"),
  );
  await page.goto(base + "#Login");
  await page.locator("#workspace-id").waitFor();
  assert.equal(
    await page.locator('link[rel="icon"]').getAttribute("href"),
    "/sphere-rise.svg",
  );
  assert.equal(
    await page
      .getByRole("link", { name: "BusinessSphere home", exact: true })
      .locator("img")
      .getAttribute("src"),
    "/sphere-rise.svg",
  );
  await page.mouse.move(700, 360);
  assert.equal(await cursor.count(), 0);
  await menu.click();
  await page.locator("#explore-links").waitFor();
  assert.equal(await page.locator("#explore-links fieldset").count(), 0);
  await page.keyboard.press("Escape");
  await page.locator("#workspace-id").click();
  assert(
    await page
      .locator("#workspace-id")
      .evaluate(
        (el) =>
          document.activeElement === el &&
          getComputedStyle(el).cursor === "text",
      ),
  );
  assert.equal(
    await page.evaluate(() => localStorage.getItem("swetark.cursor")),
    "Sphere",
  );
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await phone.goto(base + "#Login");
  await phone.getByRole("button", { name: "Open navigation" }).tap();
  assert(await phone.locator("[data-cursor]").isHidden());
  assert(await phone.locator("#explore-links fieldset").isHidden());
  assert.deepEqual(errors, []);
  console.log(
    "Native cursor, saved preference, Explore menu and touch checks passed",
  );
} finally {
  await browser.close();
}
