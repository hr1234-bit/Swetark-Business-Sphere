import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { registerOrganisation } from "./registration.mjs";
import { generateAccounts } from "../scripts/accounts.mjs";
const fixed = generateAccounts();
const base = "http://127.0.0.1:3150";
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
    "3150",
  ],
  {
    windowsHide: true,
    stdio: "inherit",
    env: {
      ...process.env,
      ...fixed.config,
      SPHERE_BACKEND: "supabase",
      SPHERE_SIGNUP: "verified",
      SUPABASE_URL: "https://fixture.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "fixture",
      SPHERE_GATEWAY_SECRET: randomBytes(32).toString("hex"),
    },
  },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("Test server stopped");
    if (
      await fetch(base)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({
    channel: process.env.CHANNEL || "msedge",
    headless: true,
  });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8500);
  const field = (name) => p.locator('[name="' + name + '"]');
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const email = "validation@example.test",
    password = randomBytes(20).toString("hex");
  const sender = await browser.newPage();
  await sender.goto(base + "/#Register");
  await sender.locator("#signup-email").fill(email);
  await sender.getByRole("button", { name: "Send verification link" }).click();
  await sender.getByText(/check your inbox/i).waitFor({ timeout: 7500 });
  assert.equal(await sender.locator("input[type=password]").count(), 0);
  const tryCreate = async (tab, address) =>
    (
      await tab.request.post(base + "/api/session", {
        headers: { origin: base },
        data: {
          action: "createClient",
          email: address,
          password,
          proof: "19283746",
        },
      })
    ).status();
  assert.equal(await tryCreate(sender, email), 401);
  const link = base + "/#verify-email=" + "a".repeat(64);
  await p.goto(base + "/#verify-email=" + "b".repeat(64));
  await p.getByText(/expired or was already used/).waitFor();
  assert.equal(await tryCreate(p, email), 401);
  // A mail app can also open a link in an already loaded tab.
  await p.goto(base + "/#verify-email=" + "c".repeat(64));
  await p.getByText(/expired or was already used/).waitFor();
  await p.goto(link);
  await p.getByText(/Email verified/).waitFor();
  assert.equal(p.url(), base + "/#Register");
  assert.equal(await field("Email").inputValue(), email);
  assert(await field("Email").evaluate((el) => el.readOnly));
  const proofCookie = (await p.context().cookies()).find(
    (c) => c.name === "sphere_signup",
  );
  assert(proofCookie?.httpOnly);
  assert(
    proofCookie.expires > Date.now() / 1000 &&
      proofCookie.expires <= Date.now() / 1000 + 901,
  );
  await sender
    .context()
    .addCookies([{ ...proofCookie, value: "x" + proofCookie.value.slice(1) }]);
  assert.equal(await tryCreate(sender, email), 401);
  assert.equal(await tryCreate(p, "other@example.test"), 401);
  const replay = await browser.newPage();
  await replay.goto(link);
  await replay
    .getByText(/expired or was already used/)
    .waitFor({ timeout: 7500 });
  assert.equal(await tryCreate(replay, email), 401);
  await p.reload();
  await field("password").fill(password);
  await field("confirmPassword").fill(password);
  await click("Create Client ID");
  const id = await p.locator(".clientIdentity h3").innerText();
  assert(
    !(await p.context().cookies()).some((c) => c.name === "sphere_signup"),
  );
  assert.match(id, /^SBS-\d{8}$/);
  assert.equal(await field("Email").inputValue(), email);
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
  await setup(p, "Fixture Firm");
  const second = await browser.newPage();
  await second.goto(base + "/#Login");
  await second.locator("#workspace-id").fill(id);
  await second.locator("#workspace-password").fill(password);
  await second.getByRole("button", { name: "Sign in", exact: true }).click();
  await second.locator(".workspace").waitFor({ timeout: 7500 });
  const grant = await (await second.request.get(base + "/api/session")).json();
  assert(
    grant.db.rows.some(
      (r) => r.kind === "Organisation" && r.name === "Fixture Firm",
    ),
  );
  const owner = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  owner.setDefaultTimeout(9000);
  await owner.goto(base + "/#Login");
  await owner.locator("#workspace-id").fill(fixed.ids.Client);
  await owner.locator("#workspace-password").fill(fixed.passwords.Client);
  await owner.getByRole("button", { name: "Sign in", exact: true }).click();
  await owner.locator('[name="Email"]').fill("owner@example.test");
  await setup(owner, "Owner Firm");
  await owner.reload();
  await owner.locator(".workspace").waitFor();
  const result = await (await owner.request.get(base + "/api/session")).json();
  assert(result.db.org && result.db.org !== grant.db.org);
  assert.deepEqual(
    result.db.rows.filter((r) => r.kind === "Organisation").map((r) => r.name),
    ["Owner Firm"],
  );
  console.log(
    "Initial client completed registration and retained only their organisation on reload",
  );
  console.log(
    "Verified simulated email link across devices, blocked invalid links, reuse and email changes, verified returning login",
  );
} finally {
  await browser?.close();
  server.kill();
}
