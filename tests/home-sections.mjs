import { launch } from "./launch.mjs";
import assert from "node:assert/strict";

const base = process.env.SPHERE_TEST_URL || "http://localhost:3000/";
const browser = await launch({
  channel: process.env.CHANNEL || "msedge",
  headless: true,
});
const sections = ["Home", "About Us", "Vision", "CEO Message", "Contact Us"];
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
  });
  const errors = [];
  const images = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("request", (r) => {
    if (r.resourceType() === "image") images.push(r.url());
  });
  page.setDefaultTimeout(5000);
  // The section fills the view under the header once scrolling has stopped.
  async function expectSection(name, aligned = true) {
    await page.waitForFunction(
      ([name, aligned]) => {
        const top = document.getElementById(name).getBoundingClientRect().top;
        const head = document.querySelector("header").offsetHeight;
        const named = decodeURIComponent(location.hash.slice(1)) || "Home";
        const marked = document.querySelector("header nav [aria-current]");
        return (
          (!aligned || Math.abs(top - head) <= 2) &&
          named === name &&
          (name === "Home" ? !marked : marked?.textContent === name)
        );
      },
      [name, aligned],
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const nav = (name) =>
    page.locator("header").getByRole("link", { name, exact: true }).click();

  await page.goto(base);
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expectSection("Home");
  await page.waitForFunction(() =>
    [...document.images].every((i) => i.complete && i.naturalWidth),
  );
  const loaded = images.length;
  const logs = await page.evaluate(() => {
    window.missing = 0;
    const check = () => {
      for (const i of document.images)
        if (!i.complete || !i.naturalWidth) window.missing++;
      requestAnimationFrame(check);
    };
    check();
    return document.images.length;
  });
  assert(logs >= 4);

  // The wheel moves the page by what was asked, with no jump to a section.
  await page.mouse.move(580, 380);
  await page.mouse.wheel(0, 150);
  await page.waitForFunction(() => Math.abs(scrollY - 150) <= 2);
  await page.waitForTimeout(400);
  assert(Math.abs((await page.evaluate(() => scrollY)) - 150) <= 2);
  await page.mouse.wheel(0, 420);
  await expectSection("About Us", false);

  await nav("CEO Message");
  await expectSection("CEO Message");
  await nav("Contact Us");
  await expectSection("Contact Us");
  await page.goBack();
  await expectSection("CEO Message");
  await page.getByRole("link", { name: "Back to home", exact: true }).click();
  await expectSection("Home");
  await page.keyboard.press("PageDown");
  await page.waitForFunction(() => scrollY > 300);
  await page.keyboard.press("End");
  await expectSection("Contact Us", false);
  await page.keyboard.press("Home");
  await page.waitForFunction(() => scrollY === 0);
  assert.equal(images.length, loaded, "no photo is requested after arrival");
  assert.equal(await page.evaluate(() => window.missing), 0);

  // Arriving from another page, and opening a shared link directly.
  await page.goto(base + "#Login");
  await page.locator('input[name="loginId"]').waitFor();
  await page.evaluate(() => (location.hash = "#Vision"));
  await expectSection("Vision");
  for (const name of sections) {
    const direct = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    await direct.goto(base + "#" + encodeURIComponent(name));
    await direct.waitForTimeout(900);
    assert.equal(
      await direct.evaluate(
        (n) =>
          Math.abs(
            document.getElementById(n).getBoundingClientRect().top -
              document.querySelector("header").offsetHeight,
          ) <= 2,
        name,
      ),
      true,
      name + " opens directly",
    );
    await direct.close();
  }
  console.log("Photos, wheel, links, history and keyboard passed");

  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    for (const name of sections) {
      await page.evaluate((n) => (location.hash = encodeURIComponent(n)), name);
      await expectSection(name);
    }
  }
  await page.locator("main form textarea").fill("A question");
  assert.deepEqual(errors, []);
  console.log("Small screens, reduced motion and the question form passed");
} finally {
  await browser.close();
}
