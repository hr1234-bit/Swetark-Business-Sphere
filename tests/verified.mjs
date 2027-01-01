import { launch } from "./launch.mjs";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerOrganisation } from "./registration.mjs";
import { generateAccounts } from "../scripts/accounts.mjs";
const fixed = generateAccounts();
const base = "http://127.0.0.1:3150";
const temp = mkdtempSync(join(tmpdir(), "sphere-mail-"));
const mailbox = join(temp, "last.json");
const mail = () => JSON.parse(readFileSync(mailbox, "utf8"));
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
      FIXTURE_MAIL: mailbox,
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
  browser = await launch({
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
  await click("Create account");
  const id = await p.locator(".clientIdentity h3").innerText();
  assert.equal(await p.locator(".recoveryCode").count(), 0);
  await p.getByText("Your ID is only a reference").waitFor();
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
  await second.locator("#workspace-id").fill(email);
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
  // The first login has no email until its owner registers the company.
  const first = {
    loginId: fixed.ids.Client,
    password: fixed.passwords.Client,
    expectedAccount: "Client",
  };
  const enter = async (page, data) =>
    (
      await page.request.post(base + "/api/session", {
        headers: { origin: base },
        data,
      })
    ).status();
  assert.equal(await enter(owner, first), 200);
  await owner.goto(base + "/#Register");
  await owner.reload();
  await owner.locator('[name="Email"]').fill("owner@example.test");
  await setup(owner, "Owner Firm");
  await owner.reload();
  await owner.locator(".workspace").waitFor();
  const visitor = await (await browser.newContext()).newPage();
  assert.equal(await enter(visitor, first), 401, "Email only from now on");
  assert.equal(
    await enter(visitor, { ...first, loginId: "Owner@example.test" }),
    200,
  );
  assert.equal(
    await enter(visitor, { ...first, loginId: email }),
    401,
    "A password only opens its own account",
  );
  const result = await (await owner.request.get(base + "/api/session")).json();
  assert(result.db.org && result.db.org !== grant.db.org);
  assert.deepEqual(
    result.db.rows.filter((r) => r.kind === "Organisation").map((r) => r.name),
    ["Owner Firm"],
  );
  // Forgotten password or Client ID: one email carries the ID and a link.
  const call = async (page, data) => {
    const r = await page.request.post(base + "/api/session", {
      headers: { origin: base },
      data,
    });
    return { status: r.status(), body: await r.text() };
  };
  const anonymous = await browser.newContext();
  const forgot = await anonymous.newPage();
  forgot.setDefaultTimeout(9000);
  await forgot.goto(base + "/#Login");
  await forgot.getByRole("link", { name: "Forgot password?" }).click();
  const before = mail();
  await forgot.locator("#reset-email").fill("nobody@example.test");
  await forgot.getByRole("button", { name: "Send email" }).click();
  await forgot.getByText(/belongs to an account/).waitFor();
  assert.deepEqual(mail(), before, "Unknown addresses receive nothing");
  const unknown = await call(forgot, {
    action: "sendReset",
    email: "nobody2@example.test",
  });
  await forgot.locator("#reset-email").fill(email.toUpperCase());
  await forgot.getByRole("button", { name: "Send email" }).click();
  await forgot.getByText("VALIDATION@EXAMPLE.TEST").waitFor();
  assert.equal(new URL(mail().redirect).search, "?reset=" + id);
  assert.deepEqual(unknown, { status: 200, body: "null" });
  const changed = "New " + randomBytes(12).toString("hex");
  const attempt = (page, loginId) =>
    call(page, { action: "resetPassword", loginId, password: changed });
  assert.equal((await attempt(forgot, id)).status, 401, "No proof, no reset");
  await forgot.goto(base + "/#reset-password=" + "b".repeat(64));
  await forgot.getByText(/expired or was already used/).waitFor();
  assert.equal((await attempt(forgot, id)).status, 401);
  await forgot.goto(base + "/#reset-password=" + "a".repeat(64));
  await forgot
    .getByRole("heading", { name: "Choose a new password" })
    .waitFor();
  assert.equal(forgot.url(), base + "/#Forgot%20password");
  assert.equal(await forgot.locator("#reset-id").count(), 0);
  for (const other of [fixed.ids.Client, fixed.ids.Admin, "SBS-99999999"])
    assert.equal((await attempt(forgot, other)).status, 401, other);
  await forgot.reload();
  await forgot.locator("#reset-password").fill(changed);
  await forgot.locator("#reset-confirm").fill(changed + "x");
  await forgot.getByRole("button", { name: "Save new password" }).click();
  await forgot.getByText("Passwords do not match").waitFor();
  await forgot.locator("#reset-confirm").fill(changed);
  await forgot.getByRole("button", { name: "Save new password" }).click();
  await forgot.getByRole("heading", { name: "Password changed" }).waitFor();
  assert.equal((await attempt(forgot, id)).status, 401, "One reset per link");
  assert.equal(
    await (await second.request.get(base + "/api/session")).json(),
    null,
    "Old sessions end",
  );
  const login = (page, password) =>
    call(page, { loginId: email, password, expectedAccount: "Client" });
  assert.equal((await login(second, password)).status, 401);
  await forgot
    .getByRole("main")
    .getByRole("link", { name: "Sign in", exact: true })
    .click();
  await forgot.locator("#workspace-id").fill(email.toUpperCase());
  await forgot.locator("#workspace-password").fill(changed);
  await forgot.getByRole("button", { name: "Sign in", exact: true }).click();
  await forgot.locator(".workspace").waitFor();
  await forgot.goto(base + "/#Settings");
  await forgot.getByRole("heading", { name: "Sign-in email" }).waitFor();
  assert(
    !(await forgot
      .getByRole("button", { name: "Generate recovery code" })
      .isVisible()),
  );
  // Clients cannot create or redeem a recovery code on the hosted server.
  assert.equal(
    (
      await call(forgot, {
        action: "recoveryCode",
        loginId: id,
        password: changed,
      })
    ).status,
    401,
  );
  // The first login has no signup email, so its business email is used.
  await call(forgot, { action: "sendReset", email: "owner@example.test" });
  assert.deepEqual(mail(), {
    email: "owner@example.test",
    redirect: "https://127.0.0.1:3150/?reset=" + fixed.ids.Client,
  });
  // A team member signs in with the email saved in Team.
  const change = async (data) => {
    const grant = await (await owner.request.get(base + "/api/session")).json();
    const r = await owner.request.put(base + "/api/session", {
      headers: { origin: base },
      data: { ...data, loginId: grant.loginId, rev: grant.rev },
    });
    return { status: r.status(), body: await r.json() };
  };
  const invite = async (name, address, role = "Team member") => {
    const saved = await change({
      rows: [
        {
          kind: "Member",
          name,
          Email: address,
          Role: role,
          status: "Active",
        },
      ],
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const member = saved.body.grant.db.rows.find(
      (r) => r.kind === "Member" && r.name === name,
    );
    return change({ action: "provision", member: member.id });
  };
  const team = await invite("Ravi", "ravi@example.test");
  assert.equal(team.body.issued.email, "ravi@example.test");
  // The password alone is not enough. A link proves the mailbox first.
  const member = await (await browser.newContext()).newPage();
  member.setDefaultTimeout(9000);
  const signIn = async (password) => {
    await member.goto(base + "/#Login");
    await member.locator("#workspace-id").fill("ravi@example.test");
    await member.locator("#workspace-password").fill(password);
    await member.getByRole("button", { name: "Sign in", exact: true }).click();
  };
  const unsent = mail();
  const asMember = { loginId: "ravi@example.test" };
  assert.equal(
    await enter(visitor, { ...asMember, password: "Wrong password 1" }),
    401,
  );
  assert.deepEqual(mail(), unsent, "A wrong password sends nothing");
  await signIn(team.body.issued.password);
  await member.getByText("Confirm your email to continue.").waitFor();
  if (process.env.CONFIRM_SHOT)
    await member.screenshot({ path: process.env.CONFIRM_SHOT + "-1.png" });
  assert.equal(mail().email, "ravi@example.test");
  assert(!mail().redirect?.includes("?reset="));
  const nobody = await member.request.get(base + "/api/session");
  assert.equal(await nobody.json(), null, "No session before confirmation");
  assert.equal(
    (await (await owner.request.get(base + "/api/session")).json()).unconfirmed
      .length,
    1,
  );
  await member.goto(base + "/#verify-email=" + "b".repeat(64));
  await member.getByText(/expired or was already used/).waitFor();
  await member.goto(base + "/#verify-email=" + "a".repeat(64));
  await member.getByText(/Email confirmed for/).waitFor();
  assert.equal(member.url(), base + "/#Login");
  if (process.env.CONFIRM_SHOT)
    await member.screenshot({ path: process.env.CONFIRM_SHOT + "-2.png" });
  await signIn(team.body.issued.password);
  await member.locator(".workspace").waitFor();
  await member.locator("[data-tour=profile]").click();
  const panel = member.locator("#profile-panel");
  for (const text of ["Ravi", "ravi@example.test", "Team member", "Owner Firm"])
    await panel.getByText(text, { exact: true }).waitFor();
  if (process.env.CONFIRM_SHOT)
    await member.screenshot({ path: process.env.CONFIRM_SHOT + "-3.png" });
  await member.keyboard.press("Escape");
  await panel.waitFor({ state: "detached" });
  await member.locator("[data-tour=profile]").click();
  await member.evaluate(() => (location.hash = "Requirements"));
  await panel.waitFor({ state: "detached" });
  assert.equal(
    await enter(visitor, {
      ...asMember,
      password: team.body.issued.password,
    }),
    200,
    "Confirmed once, then the password is enough",
  );
  // Team members view the company structure. Owners and team leads change it.
  const org = {
    KYO: {
      ...(
        await (await owner.request.get(base + "/api/session")).json()
      ).db.rows.find((r) => r.kind === "KYO"),
      name: "Know Your Organisation",
      Section: "0",
      Stage: "Launching",
    },
    Department: { name: "Accounts" },
  };
  for (const [kind, row] of Object.entries(org)) {
    const saved = await change({ rows: [{ ...row, kind }] });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
  }
  const chair = { name: "Cashier", Department: "Accounts", Model: "Dedicated" };
  assert.equal(
    (await change({ rows: [{ ...chair, kind: "Chair" }] })).status,
    200,
  );
  const tryAs = async (page, row) => {
    const grant = await (await page.request.get(base + "/api/session")).json();
    const r = await page.request.put(base + "/api/session", {
      headers: { origin: base },
      data: { rows: [row], loginId: grant.loginId, rev: grant.rev },
    });
    return { status: r.status(), body: await r.json() };
  };
  const shared = (
    await (await member.request.get(base + "/api/session")).json()
  ).db.rows;
  for (const kind of ["KYO", "Department", "Chair"]) {
    const row = shared.find((r) => r.kind === kind);
    for (const attempt of [
      { ...row, name: "Changed" },
      { ...row, id: "" },
    ]) {
      const denied = await tryAs(member, attempt);
      assert.equal(denied.status, 409, kind);
      assert.match(denied.body.error, /owner or a team lead/);
    }
  }
  const task = {
    kind: "Task",
    name: "Close the till",
    Owner: "Ravi",
    status: "Open",
    Chair: shared.find((r) => r.kind === "Chair").id,
  };
  assert.equal((await tryAs(member, task)).status, 200, "Tasks stay open");
  for (const [page, seen] of [
    ["Know Your Business", "Launching"],
    ["Departments", "Accounts"],
    ["Chairs", "Cashier"],
  ]) {
    await member.goto(base + "/#" + page);
    await member.getByText(/You can view these details/).waitFor();
    await member.getByText(seen).first().waitFor();
    const main = member.locator("main");
    assert.equal(
      await main
        .getByText(/Edit details|\+ Add|\+ Chair|Save progress/)
        .count(),
      0,
      page,
    );
    if (process.env.CONFIRM_SHOT)
      await member.screenshot({
        path: process.env.CONFIRM_SHOT + "-" + page.split(" ")[0] + ".png",
        fullPage: true,
      });
  }
  assert.equal(
    (await invite("Copy", email)).status,
    409,
    "One login per email",
  );
  // The owner or a team lead can set a member's password from Team.
  const rows = async (page) =>
    (await (await page.request.get(base + "/api/session")).json()).db.rows;
  const ravi = (await rows(owner)).find((r) => r.name === "Ravi");
  await owner.goto(base + "/#Team");
  await owner.reload();
  const raviCard = owner
    .locator("details")
    .filter({ hasText: "Choose a new password for Ravi" })
    .last();
  await owner.getByText("Ravi", { exact: true }).first().waitFor();
  if (!(await raviCard.locator("summary").isVisible()))
    await owner.getByText("Ravi", { exact: true }).first().click();
  await raviCard.locator("summary").click();
  const chosen = "Chosen " + randomBytes(8).toString("hex");
  await raviCard.locator("[name=password]").fill(chosen);
  await raviCard.locator("[name=confirmPassword]").fill(chosen + "x");
  await raviCard.getByRole("button", { name: "Save password" }).click();
  await raviCard.getByText("Passwords do not match").waitFor();
  await raviCard.locator("[name=confirmPassword]").fill(chosen);
  await raviCard.getByRole("button", { name: "Save password" }).click();
  await raviCard.getByText(/Password changed/).waitFor();
  if (process.env.TEAM_SHOT)
    await owner.screenshot({ path: process.env.TEAM_SHOT, fullPage: true });
  assert.equal(
    await (await visitor.request.get(base + "/api/session")).json(),
    null,
    "The member is signed out",
  );
  const asRavi = (password) =>
    enter(visitor, { loginId: "ravi@example.test", password });
  assert.equal(await asRavi(team.body.issued.password), 401);
  assert.equal(await asRavi(chosen), 200);
  const put = async (page, data) => {
    const grant = await (await page.request.get(base + "/api/session")).json();
    return (
      await page.request.put(base + "/api/session", {
        headers: { origin: base },
        data: {
          action: "memberPassword",
          password: "Another password 1",
          loginId: grant.loginId,
          rev: grant.rev,
          ...data,
        },
      })
    ).status();
  };
  assert.equal(await put(visitor, { member: ravi.id }), 403, "Not a member");
  assert.equal(await put(forgot, { member: ravi.id }), 403, "Other company");
  assert.equal(await put(owner, { member: ravi.id, password: "short" }), 422);
  const sita = await invite("Sita", "sita@example.test", "Team lead");
  assert.equal(sita.status, 200);
  const sitaRow = sita.body.grant.db.rows.find((r) => r.name === "Sita");
  const lead = await (await browser.newContext()).newPage();
  const asSita = {
    loginId: "sita@example.test",
    password: sita.body.issued.password,
  };
  const held = await call(lead, asSita);
  assert.equal(held.status, 403, "Team leads confirm their email too");
  assert.deepEqual(JSON.parse(held.body), {
    confirm: "sita@example.test",
    sent: "sent",
  });
  const proof = { action: "verifyEmail", tokenHash: "a".repeat(64) };
  assert.equal((await call(lead, proof)).status, 200);
  assert.equal(await enter(lead, asSita), 200);
  assert.equal(await put(lead, { member: ravi.id }), 200, "Team leads can");
  assert.equal(await put(lead, { member: sitaRow.id }), 403, "Use Settings");
  assert.equal(await asRavi("Another password 1"), 200);
  // A changed address must be confirmed again, and ends the open session.
  const moved = (await rows(owner)).find((r) => r.name === "Ravi");
  assert.equal(
    (await change({ rows: [{ ...moved, Email: "ravi2@example.test" }] }))
      .status,
    200,
  );
  assert.equal(
    await (await visitor.request.get(base + "/api/session")).json(),
    null,
  );
  assert.equal(
    await enter(visitor, {
      loginId: "ravi2@example.test",
      password: "Another password 1",
    }),
    403,
  );
  // A tab from before a deployment loads the new version when it is reopened,
  // and explains itself if someone signs in first.
  const stale = await (await browser.newContext()).newPage();
  stale.setDefaultTimeout(9000);
  await stale.goto(base + "/#Login");
  await stale.locator("#workspace-id").waitFor();
  await stale.route("**/api/session*", async (route) => {
    if (route.request().method() === "POST")
      return route.fulfill({ status: 500, headers: { "X-Build": "next" } });
    const response = await route.fetch();
    return route.fulfill({
      response,
      headers: { ...response.headers(), "x-build": "next" },
    });
  });
  const reopen = () =>
    stale.evaluate(() => {
      window.before = true;
      document.dispatchEvent(new Event("visibilitychange"));
    });
  await stale.locator("#workspace-id").fill("ravi@example.test");
  await reopen();
  await stale.waitForTimeout(1200);
  assert(await stale.evaluate(() => window.before), "Typed text is kept");
  await stale.locator("#workspace-password").fill("Any password 1");
  await stale.getByRole("button", { name: "Sign in", exact: true }).click();
  await stale.getByText("This page was updated. Reload it").waitFor();
  await stale.locator("#workspace-id").fill("");
  await stale.locator("#workspace-password").fill("");
  await Promise.all([stale.waitForEvent("load"), reopen()]);
  await stale.locator("#workspace-id").waitFor();
  await reopen();
  await stale.waitForTimeout(1200);
  assert(await stale.evaluate(() => window.before), "Reloads only once");
  // The administrator is one mailbox. The original ID and password are dead.
  const adminPage = await (await browser.newContext()).newPage();
  adminPage.setDefaultTimeout(9000);
  const old = { loginId: fixed.ids.Admin, password: fixed.passwords.Admin };
  assert.equal(await enter(adminPage, old), 401, "Old admin login refused");
  assert.equal(
    await enter(adminPage, { ...old, loginId: "boss@example.test" }),
    401,
    "Old password refused with the new email",
  );
  await adminPage.goto(base + "/#Login");
  await adminPage.locator("#workspace-id").waitFor();
  assert(!/admin/i.test(await adminPage.locator("main").innerText()));
  await adminPage.getByRole("link", { name: "Forgot password?" }).click();
  await adminPage.locator("#reset-email").fill("Boss@example.test");
  await adminPage.getByRole("button", { name: "Send email" }).click();
  await adminPage.getByText(/belongs to an account/).waitFor();
  assert.equal(new URL(mail().redirect).search, "?reset=SWETARK");
  await adminPage.goto(base + "/#reset-password=" + "a".repeat(64));
  const adminPassword = "Admin " + randomBytes(12).toString("hex");
  await adminPage.locator("#reset-password").fill(adminPassword);
  await adminPage.locator("#reset-confirm").fill(adminPassword);
  await adminPage.getByRole("button", { name: "Save new password" }).click();
  await adminPage.getByRole("heading", { name: "Password changed" }).waitFor();
  assert.equal(
    await enter(adminPage, { ...old, password: adminPassword }),
    401,
  );
  await adminPage
    .getByRole("main")
    .getByRole("link", { name: "Sign in", exact: true })
    .click();
  await adminPage.locator("#workspace-id").fill("boss@example.test");
  await adminPage.locator("#workspace-password").fill(adminPassword);
  await adminPage.getByRole("button", { name: "Sign in", exact: true }).click();
  await adminPage
    .getByRole("heading", { name: "Operations overview" })
    .waitFor();
  await adminPage.goto(base + "/#Settings");
  await adminPage.getByRole("heading", { name: "Sign-in email" }).waitFor();
  const bossGrant = await (
    await adminPage.request.get(base + "/api/session")
  ).json();
  assert.equal(bossGrant.account, "Admin");
  assert.equal(
    (
      await call(adminPage, {
        action: "recoveryCode",
        loginId: fixed.ids.Admin,
        password: adminPassword,
      })
    ).status,
    401,
  );
  // Clients never gain admin access, and nobody can register that mailbox.
  assert.equal(
    (await (await owner.request.get(base + "/api/session")).json()).account,
    "Client",
  );
  assert.equal((await invite("Other", "boss@example.test")).status, 409);
  // Questions are emailed to HR with the sender's address, and kept in Inbox.
  const guest = await (await browser.newContext()).newPage();
  guest.setDefaultTimeout(9000);
  await guest.goto(base + "/#Contact Us");
  await guest.locator("[name=name]").fill("Meera Joshi");
  await guest.locator("[name=Email]").fill("meera@example.test");
  await guest.locator("[name=Notes]").fill("Line one\nIs #2 <b>open</b>?");
  if (process.env.CONFIRM_SHOT) await guest.waitForTimeout(1500);
  if (process.env.CONFIRM_SHOT)
    await guest.screenshot({
      path: process.env.CONFIRM_SHOT + "-contact.png",
      fullPage: true,
    });
  await guest.getByRole("button", { name: "Send question" }).click();
  await guest.getByText(/Question sent/).waitFor();
  for (let i = 0; i < 40 && mail().email !== "hr@swetark.com"; i++)
    await guest.waitForTimeout(150);
  assert.equal(mail().email, "hr@swetark.com");
  const ask = mail().redirect.split("/?enquiry=")[1];
  const end = ask.charCodeAt(0);
  assert.equal(ask.slice(37, end), "meera@example.test");
  assert(
    ask.endsWith(
      "Meera JoshiLine one / Is No. 2 \u2039b\u203aopen\u2039/b\u203a?",
    ),
  );
  const blank = await guest.request.put(base + "/api/session", {
    headers: { origin: base },
    data: { rows: [{ kind: "Enquiry", name: "X", Email: "bad", Notes: "Y" }] },
  });
  assert.equal(blank.status(), 409, "A reply needs a real address");
  await lead.goto(base + "/#Settings");
  const help = lead.locator(".card", {
    has: lead.getByRole("heading", { name: "Help", exact: true }),
  });
  await help.getByText("sita@example.test").waitFor();
  if (process.env.CONFIRM_SHOT)
    await lead.screenshot({ path: process.env.CONFIRM_SHOT + "-help.png" });
  await help.locator("[name=Notes]").fill("How do I add a chair?");
  await help.getByRole("button", { name: "Send question" }).click();
  await help.getByText(/Question sent/).waitFor();
  await adminPage.goto(base + "/#Inbox");
  await adminPage.reload();
  await adminPage.getByText("Sita (Owner Firm)").first().waitFor();
  assert.deepEqual(
    (
      await adminPage
        .getByRole("link", { name: "Reply by email" })
        .evaluateAll((links) => links.map((a) => a.href.split("?")[0]))
    ).sort(),
    ["mailto:meera@example.test", "mailto:sita@example.test"],
  );
  console.log(
    "Verified email reset: ID in the email, same reply for unknown addresses, blocked other accounts, old password and sessions ended",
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
  rmSync(temp, { recursive: true, force: true });
}
