import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright-core";

import { workspaceLinks } from "../scripts/workspace-links.mjs";
const preview = process.argv[2];
const { origin, signup } = workspaceLinks(preview);
const prefix = "/Swetark-Business-Sphere/";
const root = (
  await readFile(".pages-build/" + (preview || "latest") + ".txt", "utf8")
).trim();
const types = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const file = resolve(
    root,
    decodeURIComponent(path.slice(prefix.length)) || "index.html",
  );
  if (!path.startsWith(prefix) || !file.startsWith(root + sep))
    return res.writeHead(404).end();
  try {
    const bytes = await readFile(file);
    res
      .writeHead(200, { "Content-Type": types[extname(file)] || "text/plain" })
      .end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url =
  process.env.PAGES_TEST_URL ||
  "http://127.0.0.1:" + server.address().port + prefix;
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "msedge",
  headless: true,
});
try {
  const errors = [];
  for (const width of [1366, 390, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: 820 },
      isMobile: width < 500,
      hasTouch: width < 500,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.url().includes("/api/")) errors.push(r.url());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    const visit = async (hash) => {
      await p.goto(url + "#" + encodeURIComponent(hash));
      await p.waitForFunction(
        (hash) => location.hash === "#" + encodeURIComponent(hash),
        hash,
      );
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
    };
    async function verify(label) {
      await p.evaluate(() => document.fonts.ready.then(() => true));
      assert.equal(
        await p
          .locator(
            'form,input[type=password],a[href^="#Login"],a[href^="#Register"],a[href^="#Service requests"]',
          )
          .count(),
        0,
        label,
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        label + " overflow " + width,
      );
      assert(
        await p
          .locator("header img")
          .first()
          .evaluate((el) => el.complete && el.naturalWidth > 0),
        label + " logo",
      );
    }
    await p.goto(url);
    await p.locator('[data-section="Home"]').waitFor();
    await p.waitForFunction(() =>
      Array.from(document.images).every((i) => i.complete && i.naturalWidth),
    );
    await verify("home");
    await p.screenshot({ path: ".pages-build/home-" + width + ".png" });
    if (width < 500)
      await p.getByRole("button", { name: "Open navigation" }).click();
    const login = p.getByRole("link", { name: "Sign in", exact: true });
    const create = p.getByRole("link", {
      name: "Create Client ID",
      exact: true,
    });
    assert.equal(await login.count(), 1);
    assert.equal(await create.count(), signup ? 1 : 0);
    if (origin) {
      assert.equal(await login.getAttribute("href"), origin + "/#Login");
      if (signup)
        assert.equal(await create.getAttribute("href"), origin + "/#Register");
    }
    if (origin) {
      await visit("Account access");
      await p.getByRole("heading", { name: "Open your workspace" }).waitFor();
      await verify("Account access");
      const account = p.locator("main");
      for (const [label, hash] of [
        ["Client login", "Login"],
        ["Admin login", "Login/admin"],
      ]) {
        assert.equal(
          await account
            .getByRole("link", { name: label, exact: true })
            .getAttribute("href"),
          origin + "/#" + hash,
        );
      }
      assert.equal(
        await account.getByRole("link", { name: "Create Client ID" }).count(),
        signup ? 1 : 0,
      );
      assert.equal(
        await p
          .locator("header")
          .getByRole("link", { name: "Sign in" })
          .getAttribute("href"),
        origin + "/#Login",
      );
      await visit("Home");
      if (width < 500)
        await p.getByRole("button", { name: "Open navigation" }).click();
    } else {
      await login.click();
      await p
        .getByRole("heading", { name: "Sign-in is currently unavailable" })
        .waitFor();
      await verify("Account access");
      assert.equal(
        await p
          .locator("header")
          .getByRole("link", { name: "Sign in" })
          .getAttribute("aria-disabled"),
        "true",
      );
      assert.equal(
        await p
          .locator("header")
          .getByRole("link", { name: "Services", exact: true })
          .count(),
        0,
      );
      await p
        .getByRole("link", { name: "Contact Swetark", exact: true })
        .click();
      await p.locator('[data-section="Contact Us"]').waitFor();
      await visit("Home");
      if (width < 500)
        await p.getByRole("button", { name: "Open navigation" }).click();
    }
    await p
      .getByRole("link", { name: "About Us", exact: true })
      .first()
      .click();
    for (const page of ["About Us", "Vision", "CEO Message", "Contact Us"]) {
      await visit(page);
      await p.locator('[data-section="' + page + '"]').waitFor();
      await verify(page);
    }
    await visit("capacity");
    const peak = p.getByLabel("Peak team size");
    await peak.fill("19");
    await p.getByText("13", { exact: true }).first().waitFor();
    await verify("capacity");
    for (const page of [
      "roles",
      "Explore",
      "Membership",
      "How it works",
      "Professional services",
      "Business growth",
      "Chair-based solutions",
      "Privacy",
      "Terms",
      "Login",
      "Register",
      "Login/admin",
    ]) {
      await visit(page);
      if (["Login", "Register", "Login/admin"].includes(page))
        await p.locator('[data-section="Home"]').waitFor();
      else if (page === "roles") await p.locator("#roles").waitFor();
      else if (page !== "Explore") await p.locator("main h1").first().waitFor();
      await verify(page);
    }
    console.log(
      width,
      "navigation, layout, public-only routes and calculator passed",
    );
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
