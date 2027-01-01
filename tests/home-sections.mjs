import { launch } from "./launch.mjs";
import assert from "node:assert/strict";

const base = process.env.SPHERE_TEST_URL || "http://localhost:3000/";
const browser = await launch({
  channel: process.env.CHANNEL || "msedge",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const photos = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") photos.push(r.url());
  });
  page.setDefaultTimeout(5000);
  const section = page.locator("[data-section]:not([inert])");
  async function expectSection(name) {
    await page.locator('[data-section="' + name + '"]:not([inert])').waitFor();
    await page.locator("[data-section][inert]").waitFor({ state: "detached" });
    assert.equal(await section.getAttribute("data-section"), name);
    assert.equal(await page.locator("header").count(), 1);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert(await section.evaluate((el) => el.scrollWidth <= el.clientWidth));
    if (name !== "Home") {
      assert.equal(decodeURIComponent(new URL(page.url()).hash.slice(1)), name);
      assert.equal(
        await page.locator("header [aria-current]").textContent(),
        name,
      );
    }
  }
  await page.goto(base);
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expectSection("Home");
  // Every section's photo is fetched before anyone opens that section.
  await page.waitForLoadState("networkidle");
  assert(photos.some((url) => url.includes("swetang-pandya")));
  assert(photos.some((url) => url.includes("swetark-team")));
  await page.mouse.move(580, 380);
  await page.mouse.wheel(0, 5);
  await page
    .locator('[data-section="About Us"]')
    .waitFor({ state: "attached" });
  assert(
    await page
      .locator("[data-section]")
      .evaluateAll(
        (nodes) =>
          nodes.length === 2 && nodes.every((el) => el.getAnimations().length),
      ),
  );
  for (let i = 0; i < 16; i++) {
    await page.mouse.wheel(0, 24 - i);
    await page.waitForTimeout(35);
  }
  await expectSection("About Us");
  await page.waitForTimeout(200);
  await page.mouse.wheel(0, 8);
  await expectSection("Vision");
  await page.keyboard.press("PageDown");
  await expectSection("CEO Message");
  await page.mouse.wheel(0, -15);
  await expectSection("Vision");
  await page.getByRole("link", { name: "Contact Us", exact: true }).click();
  await expectSection("Contact Us");
  await page.goBack();
  await expectSection("Vision");
  await page.keyboard.press("Home");
  await expectSection("Home");
  console.log(
    "Wheel, momentum, animation, keyboard, direct navigation and history passed",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const touch = await page.context().newCDPSession(page);
  async function swipe(from, to) {
    for (let step = 0; step <= 6; step++) {
      await touch.send("Input.dispatchTouchEvent", {
        type: step ? "touchMove" : "touchStart",
        touchPoints: [{ x: 175, y: from + ((to - from) * step) / 6 }],
      });
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  for (const name of ["About Us", "Vision", "CEO Message", "Contact Us"]) {
    await swipe(510, 392);
    await expectSection(name);
  }
  await section.locator("form").waitFor();
  await section.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.mouse.move(185, 295);
  await page.mouse.wheel(0, -60);
  await page.waitForTimeout(300);
  await expectSection("Contact Us");
  await section.evaluate((el) => (el.scrollTop = 0));
  await swipe(360, 510);
  await expectSection("CEO Message");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("Home");
  await expectSection("Home");
  await page.setViewportSize({ width: 320, height: 568 });
  await swipe(320, 240);
  await expectSection("About Us");
  assert(await section.evaluate((el) => el.scrollHeight > el.clientHeight));
  await swipe(360, 250);
  await page.waitForTimeout(250);
  await expectSection("About Us");
  assert(await section.evaluate((el) => el.scrollTop > 0));
  assert.deepEqual(errors, []);
  console.log(
    "Touch, reverse swipe, form access, small screens and reduced motion passed",
  );
} finally {
  await browser.close();
}
