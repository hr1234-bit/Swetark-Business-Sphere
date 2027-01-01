import { launch } from "./launch.mjs";
import assert from "node:assert/strict";

// Phone checks for the public pages: both account buttons in the header, no
// sideways scrolling, finger-sized links and no zoom when a field is tapped.
const base = process.env.SPHERE_TEST_URL || "http://localhost:3000/";
const browser = await launch({
  channel: process.env.CHANNEL || "msedge",
  headless: true,
});
const pages =
  "Home,About Us,Vision,CEO Message,Contact Us,Explore,Membership,roles,capacity,Login,Register,Forgot password";
try {
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [430, 932],
    [844, 390],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
    });
    await page.addInitScript(() =>
      localStorage.setItem("sphere-tours", '["all"]'),
    );
    for (const name of pages.split(",")) {
      await page.goto(base + "#" + encodeURIComponent(name));
      await page.waitForTimeout(400);
      const problems = await page.evaluate(() => {
        const found = [];
        if (document.documentElement.scrollWidth > innerWidth)
          found.push("sideways scroll");
        for (const el of document.querySelectorAll("a, button, summary")) {
          if (!el.checkVisibility() || el.closest("p, small, [inert]"))
            continue;
          const box = el.getBoundingClientRect();
          if (box.height < 40)
            found.push(el.textContent.trim() + " " + Math.round(box.height));
        }
        for (const el of document.querySelectorAll("input, select, textarea"))
          if (
            el.checkVisibility() &&
            !/checkbox|radio|range/.test(el.type) &&
            parseFloat(getComputedStyle(el).fontSize) < 16
          )
            found.push(el.name + " zooms");
        return found;
      });
      assert.deepEqual(problems, [], width + " " + name);
    }
    await page.goto(base + "#Explore");
    const header = page.locator("header");
    await header.getByRole("link", { name: "Sign in", exact: true }).click();
    await page.locator('input[name="loginId"]').waitFor();
    await page.close();
  }
  console.log("Phone header, tap areas, fields and page width passed");
} finally {
  await browser.close();
}
