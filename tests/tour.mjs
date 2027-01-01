import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateAccounts } from "../scripts/accounts.mjs";
import { registerOrganisation } from "./registration.mjs";

const fixed = generateAccounts();
const base = "http://127.0.0.1:3152";
const temp = mkdtempSync(join(tmpdir(), "sphere-tour-"));
const shots = process.env.TOUR_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const server = spawn(
  process.execPath,
  [
    "--import",
    "./tests/otp-fixture.mjs",
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3152",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      ...fixed.config,
      FIXTURE_MAIL: join(temp, "mail.json"),
      SPHERE_BACKEND: "supabase",
      SPHERE_SIGNUP: "verified",
      SPHERE_ADMIN_EMAIL_SHA256: createHash("sha256")
        .update("boss@example.test")
        .digest("hex"),
      SUPABASE_URL: "https://fixture.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "fixture",
      SPHERE_GATEWAY_SECRET: randomBytes(32).toString("hex"),
    },
  },
);
let browser;
try {
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch({
    channel: process.env.CHANNEL || "msedge",
    headless: true,
  });
  const errors = [];
  const open = async (width, height) => {
    const context = await browser.newContext({ viewport: { width, height } });
    const p = await context.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    return p;
  };
  const tour = (p) => p.locator('dialog[aria-labelledby="tour-title"]');
  const press = (p, name) =>
    tour(p).getByRole("button", { name, exact: true }).click();

  // Walk every step. The card stays on screen and never hides its target.
  async function take(p, label, expected) {
    const box = tour(p);
    await box.waitFor();
    const titles = [];
    for (;;) {
      await p.waitForTimeout(420);
      titles.push(await box.locator("h2").innerText());
      const at = label + " · " + titles.at(-1);
      const place = await p.evaluate(() => {
        const dialog = document.querySelector("dialog[open]");
        const [light, card] = [...dialog.children].map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top, r: r.right, b: r.bottom };
        });
        return {
          light,
          card,
          on: dialog.firstChild.hasAttribute("data-on"),
          width: innerWidth,
          height: innerHeight,
        };
      });
      const { light, card } = place;
      assert(
        card.x >= 0 &&
          card.y >= 0 &&
          card.r <= place.width + 1 &&
          card.b <= place.height + 1,
        at + " leaves the screen " + JSON.stringify(place),
      );
      if (place.on)
        assert(
          card.x >= light.r - 1 ||
            card.r <= light.x + 1 ||
            card.y >= light.b - 1 ||
            card.b <= light.y + 1 ||
            light.b - light.y > place.height * 0.4,
          at + " covers its target " + JSON.stringify(place),
        );
      else
        assert(
          titles.length === 1 ||
            ["What happens next", "You are ready to start"].includes(
              titles.at(-1),
            ),
          at + " has no target",
        );
      if (shots)
        await p.screenshot({
          path: join(shots, label + "-" + titles.length + ".png"),
        });
      const next = box.getByRole("button", { name: /^(Start tour|Next)$/ });
      if (!(await next.count())) break;
      await next.click();
    }
    assert.equal(titles.length, expected, label + ": " + titles.join(" | "));
  }
  let n = 1;
  const again = async (p) => {
    // Only the profile menu offers the tour.
    assert.equal(await p.locator("[data-tour=start]").count(), 0);
    await p.locator("[data-tour=profile]").click();
    const panel = p.locator("#profile-panel");
    const box = await panel.boundingBox();
    assert(box.x >= 0 && box.x + box.width <= p.viewportSize().width);
    if (shots)
      await p.screenshot({ path: join(shots, "profile-" + n++ + ".png") });
    await panel.getByRole("button", { name: "Take the tour" }).click();
    await tour(p).waitFor();
  };
  const never = async (p) => {
    await p.waitForTimeout(1800);
    assert.equal(await tour(p).count(), 0, "The tour opens by itself once");
  };

  const enter = async (p, email, password) => {
    await p.goto(base + "/#Login");
    await p.locator("#workspace-id").fill(email);
    await p.locator("#workspace-password").fill(password);
    await p.getByRole("button", { name: "Sign in", exact: true }).click();
  };
  async function setup(p, company) {
    const field = (name) => p.locator('[name="' + name + '"]');
    for (const [name, value] of Object.entries({
      name: company,
      Type: "MSME",
      Industry: "Printing",
      Activity: "Printing",
      Country: "India",
      State: "Gujarat",
      City: "Surat",
      Size: "11–50",
      Contact: "Example",
      Designation: "Director",
      Mobile: "0000000000",
    })) {
      const input = field(name);
      if (await input.evaluate((el) => el.tagName === "SELECT"))
        await input.selectOption({ label: value });
      else await input.fill(value);
    }
    await p.getByRole("checkbox", { name: /I accept the terms/ }).check();
    await registerOrganisation(p);
  }
  const password = "Tour " + randomBytes(10).toString("hex");

  for (const [size, width, height] of [
    ["wide", 1366, 768],
    ["phone", 390, 844],
    ["small", 360, 640],
  ]) {
    const email = size + "@example.test";
    const p = await open(width, height);
    // A visitor lands on the home page. The tour waits for the intro.
    await p.goto(base);
    await take(p, size + "-visitor", 6);
    await press(p, "Finish");
    await p.reload();
    await p.waitForTimeout(4200);
    await never(p);
    assert.equal(await p.locator("[data-tour=start]").count(), 0);
    assert.equal(await p.locator("[data-tour=profile]").count(), 0);
    await p.evaluate(() => localStorage.removeItem("sphere-tours"));
    await p.reload();
    await tour(p).waitFor();
    await p.keyboard.press("ArrowRight");
    await tour(p).getByText("Step 2 of 6").waitFor();
    await p.keyboard.press("Escape");
    await tour(p).waitFor({ state: "detached" });

    // A new client sees the registration tour, then the workspace tour.
    await p.request.post(base + "/api/session", {
      headers: { origin: base },
      data: { action: "sendVerification", email },
    });
    await p.goto(base + "/#verify-email=" + "a".repeat(64));
    await p.getByText(/Email verified/).waitFor();
    await p.locator("[name=password]").fill(password);
    await p.locator("[name=confirmPassword]").fill(password);
    await p
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await take(p, size + "-setup", 4);
    await press(p, "Finish");
    await again(p);
    await press(p, "Skip tour");
    await setup(p, "Tour " + size);
    await take(p, size + "-client", 9);
    await press(p, "Create a requirement");
    await p.locator(".workspace").waitFor();
    assert(p.url().endsWith("#New%20requirement"), p.url());
    assert.equal(await p.locator("aside.open").count(), 0);
    // The button works from any page and returns to the dashboard.
    await again(p);
    assert(p.url().endsWith("#Dashboard"));
    await press(p, "Skip tour");
    await p.reload();
    await p.locator(".workspace").waitFor();
    await never(p);
    if (width > 500) {
      const boss = await open(width, height);
      await boss.request.post(base + "/api/session", {
        headers: { origin: base },
        data: { action: "sendReset", email: "boss@example.test" },
      });
      await boss.goto(base + "/#reset-password=" + "a".repeat(64));
      await boss.locator("#reset-password").fill(password);
      await boss.locator("#reset-confirm").fill(password);
      await boss.getByRole("button", { name: "Save new password" }).click();
      await boss.getByRole("heading", { name: "Password changed" }).waitFor();
      await enter(boss, "boss@example.test", password);
      await take(boss, size + "-admin", 9);
      await press(boss, "Finish");
      await boss.close();
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Guided tours passed for visitors, new clients, clients and administrators",
  );
} finally {
  await browser?.close();
  server.kill();
  rmSync(temp, { recursive: true, force: true });
}
