import { verifyOrganisation } from "./organisation.mjs";
import { checkSignupLayouts } from "./responsive-signup.mjs";
import { registerOrganisation } from "./registration.mjs";
import { launch } from "./launch.mjs";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { generateAccounts } from "../scripts/accounts.mjs";
const { passwords, ids, config } = generateAccounts();
import { mkdtempSync, readdirSync, unlinkSync, rmdirSync } from "node:fs";
import { join } from "node:path";
const clients = mkdtempSync(join(process.cwd(), ".next", "test-clients-"));
config.SPHERE_CLIENT_DIR = clients;
config.SPHERE_SIGNUP = "local";
// Exercise an upgrade with obsolete environment settings.
config.SPHERE_ORGANISATION_ID = "ORG-1001";
config.SPHERE_ORGANISATION_HASH = config.SPHERE_CLIENT_HASH;
const base = "http://127.0.0.1:3147/";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", "3147", "-H", "127.0.0.1"],
  {
    windowsHide: true,
    stdio: "inherit",
    env: { ...process.env, ...config },
  },
);
let browser;
try {
  browser = await launch({
    channel: process.env.CHANNEL || "msedge",
    headless: true,
  });
  const p = await browser.newPage({ viewport: { width: 1350, height: 940 } });
  const errors = [];
  p.on("response", (r) => {
    if (
      r.url().includes("/api/session") &&
      r.request().method() === "PUT" &&
      !r.ok()
    )
      console.log("save error", r.status());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      /hydrat|react.dev\/errors\/418/i.test(msg.text())
    )
      errors.push(msg.text());
  });
  let cancelLeave = false;
  p.on("dialog", (d) => (cancelLeave ? d.dismiss() : d.accept()));
  p.setDefaultTimeout(4500);
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  // React must attach to the original server markup, even on a warm reload.
  await p.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const main = document.querySelector("div#top > main");
      if (!main) return;
      window.initialCover = main;
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  async function checkHydration() {
    assert.equal(
      await p.evaluate(
        () => window.initialCover === document.querySelector("div#top > main"),
      ),
      true,
      "Hydration replaced the server-rendered cover",
    );
  }
  await p.goto(base);
  const intro = p.getByRole("dialog", {
    name: "Swetark BusinessSphere introduction",
  });
  await intro.waitFor({ state: "visible" });
  await intro.waitFor({ state: "hidden", timeout: 5500 });
  await checkHydration();

  assert.equal(await p.locator("dialog[open]").count(), 0);
  const see = (t) =>
    p.getByText(t, { exact: true }).filter({ visible: true }).first().waitFor();
  const btn = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const signOut = async () => {
    await btn("Sign out");
    await btn("Yes, sign out");
    await p.locator("dialog[open]").waitFor({ state: "detached" });
  };
  const fill = async (data) => {
    for (const [key, value] of Object.entries(data)) {
      const el = p.locator('[name="' + key + '"]').first();
      if ((await el.evaluate((n) => n.tagName)) === "SELECT")
        await el.selectOption(value);
      else await el.fill(value);
    }
  };
  async function go(name) {
    await p.goto(base + "#" + name);
    await p.waitForFunction(
      (n) => decodeURIComponent(location.hash.slice(1)) === n,
      name,
    );
    await p.waitForTimeout(160);
  }
  const password = p.locator("[name=password]");
  const loginId = p.locator("input[name=loginId]");
  async function authenticate(account) {
    await loginId.fill(ids[account]);
    await password.fill(passwords[account]);
    await btn("Sign in");
  }
  async function login(account) {
    await go("Login");
    if (await p.getByRole("button", { name: "Sign out" }).count())
      await signOut();
    await password.waitFor();
    await authenticate(account);
    await see(
      account === "Client" ? "Business overview" : "Operations overview",
    );
  }
  const backHome = p.getByRole("link", { name: "Back to home", exact: true });
  async function checkCover() {
    await p.locator('[data-section="Home"]:not([inert])').waitFor();
    await p.locator("[data-section][inert]").waitFor({ state: "detached" });
    await p
      .locator("#top main")
      .getByText("The role stays.", { exact: true })
      .waitFor();
    assert.equal(
      await p
        .locator(
          "main a, main button, main [tabindex], main input, main select, main summary, main nav, footer",
        )
        .count(),
      0,
    );
    const links = await p.locator("header nav > a").allTextContents();
    assert.match(links.pop(), /^(Sign in|Dashboard|Resume setup)$/);
    assert.deepEqual(links, [
      "About Us",
      "Vision",
      "CEO Message",
      "Contact Us",
    ]);
    assert.equal(await p.locator("header img").count(), 1);
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    );
  }
  async function returnHome() {
    await backHome.click();
    await checkCover();
    assert.equal(await backHome.count(), 0);
    assert.equal(await intro.count(), 0);
    assert.equal(await p.evaluate(() => window.scrollY), 0);
  }
  async function checkCopy() {
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /\b(demo|demonstration|prototype|simulated|simulation)\b/i,
    );
  }
  await checkCover();
  await p.waitForFunction(() => {
    const logo = document.querySelector("main img");
    return logo?.complete && logo.naturalWidth > 0;
  });
  await p
    .locator("main img")
    .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await p.evaluate(() => document.fonts.ready);
  assert(
    await p.evaluate(
      () =>
        document.fonts.check("600 40px Outfit") &&
        document.fonts.check('400 15px "IBM Plex Sans"'),
    ),
  );

  await p.screenshot({ path: "tests/desktop.png" });
  const checkCompany = async (mobile) => {
    await checkCover();
    for (const name of ["About Us", "Vision", "CEO Message", "Contact Us"]) {
      if (mobile) await btn("Open navigation");
      await p
        .locator("header")
        .getByRole("link", { name, exact: true })
        .click();
      await p.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
      await p.locator("[data-section][inert]").waitFor({ state: "detached" });
      assert(await backHome.isVisible());
      assert.equal(
        await p.locator("header [aria-current=page]").textContent(),
        name,
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow",
      );
      if (name === "Vision") {
        await p.reload();
        await p.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
        assert.equal(await p.locator('header a[href="#roles"]').count(), 1);
        assert.deepEqual(errors, []);
      }
      await checkCopy();
    }
    assert.equal(
      await p.locator('main a[href^="tel:"]').getAttribute("href"),
      "tel:+916352730431",
    );
    assert.equal(await p.locator('main a[href^="mailto:"]').count(), 2);
    assert.equal(await p.locator("main address").count(), 2);
    await returnHome();
  };
  await checkCompany(false);
  await btn("Explore");
  assert.deepEqual(await p.locator("#explore-links a").allTextContents(), [
    "About BusinessSphere",
    "How it works",
    "Membership",
    "Professional services",
    "Chair-based solutions",
    "Business growth services",
    "Role library",
    "Capacity planner",
  ]);
  await p.keyboard.press("Escape");
  assert.equal(
    await p.locator("button[aria-controls=explore-links]:focus").count(),
    1,
  );
  await btn("Explore");
  await p.locator('header a[href="#Explore"]').click();
  const finder = p.getByLabel("Find a service", { exact: true });
  await finder.waitFor();
  assert.equal(await finder.locator("option").count(), 24);
  await finder.selectOption({ label: "Seasonal capacity shortages" });
  await p.getByText("Review these services").click();
  await see("3 services");
  await p.goBack();
  assert.equal(
    await finder.locator("option:checked").textContent(),
    "Seasonal capacity shortages",
  );
  await p.getByText("Review these services").click();
  await p.getByText("Show all services").click();
  await see("34 services");
  await p.getByLabel("Filter by category").selectOption("Human capital");
  await see("7 services");
  const search = p.getByRole("searchbox", { name: "Search services" });
  await search.fill("missing offering");
  await btn("Clear filters");
  await see("34 services");
  await search.fill("Seasonal");
  await see("1 service");
  await p.getByRole("link", { name: "Request Seasonal capacity" }).click();
  await p.getByLabel("Client ID", { exact: true }).waitFor();
  assert.equal(await p.getByText("Organisation login").count(), 0);
  await authenticate("Client");
  await see("Request support");
  assert.equal(
    await p.locator('select[name="name"]').inputValue(),
    "Seasonal capacity",
  );
  await signOut();
  await loginId.waitFor();
  await go("Login");
  await see("Client ID");
  // Nothing on the sign-in screen mentions administration.
  for (const page of ["Login", "Login/admin", "Forgot password"]) {
    await go(page);
    assert(!/admin/i.test(await p.locator("main").innerText()), page);
  }
  await go("Login");
  await returnHome();
  for (const hash of ["roles", "capacity"]) {
    await btn("Explore");
    await p.locator('header a[href="#' + hash + '"]').click();
    await p.locator("#" + hash).waitFor();
    await p.waitForFunction(
      (id) =>
        Math.abs(document.getElementById(id).getBoundingClientRect().top - 78) <
        2,
      hash,
    );
  }
  await p.locator('header a[href="#top"]').click();
  await checkCover();
  assert.equal(await p.locator('main a[href="#Register"]').count(), 0);
  await p.locator("header a[href='#Register']").click();
  await see("Create your account");
  await p.screenshot({ path: "tests/site-create.png" });
  await btn("Sign in");
  await loginId.waitFor();
  // The same form opens the administration workspace.
  await authenticate("Admin");
  await see("Operations overview");
  // A mistaken click on Sign out changes nothing until it is confirmed.
  const question = p.locator('dialog[aria-labelledby="sign-out-title"]');
  for (const leave of [
    () => btn("Stay signed in"),
    () => p.keyboard.press("Escape"),
    () => p.keyboard.press("Enter"),
    () => p.mouse.click(4, 4),
  ]) {
    await btn("Sign out");
    await question.waitFor();
    if (process.env.SIGN_OUT_SHOT)
      await p.screenshot({ path: process.env.SIGN_OUT_SHOT });
    await leave();
    await question.waitFor({ state: "detached" });
    assert.equal(
      await p.evaluate(() => document.activeElement?.textContent.trim()),
      "Sign out",
    );
    assert(
      await (await p.request.get(new URL("/api/session", base).href)).json(),
    );
    await see("Operations overview");
  }
  await signOut();
  await go("Login");
  await loginId.waitFor();
  await authenticate("Client");
  await see("Business overview");
  await signOut();
  await loginId.waitFor();
  await go("Register");
  const testPW = generateAccounts().passwords.Client;
  for (const [data, status] of [
    [
      {
        action: "createOrganisation",
        password: testPW,
        email: "removed@company.in",
      },
      400,
    ],
    [
      {
        loginId: "ORG-1001",
        password: passwords.Client,
        expectedAccount: "Organisation",
      },
      401,
    ],
    [
      {
        loginId: "ORG-1001",
        password: passwords.Client,
        expectedAccount: "Client",
      },
      401,
    ],
  ]) {
    const response = await p.request.post(base + "api/session", {
      headers: { origin: new URL(base).origin },
      data,
    });
    assert.equal(response.status(), status);
  }
  const signupEmail = p.getByLabel("Email address *", { exact: true });
  await signupEmail.waitFor();
  assert(await signupEmail.isEditable());
  assert.equal(await p.getByText(/Verify Gmail/).count(), 0);
  for (const email of [
    "",
    "name@domain",
    "name..test@company.com",
    "name@-company.in",
  ]) {
    await signupEmail.fill(email);
    assert.equal(await signupEmail.evaluate((el) => el.checkValidity()), false);
    const res = await p.request.post(base + "api/session", {
      headers: { origin: new URL(base).origin },
      data: { action: "createClient", password: testPW, email },
    });
    assert.equal(res.status(), 422);
  }
  await btn("Show confirmed password");
  assert.equal(
    await p.locator("[name=confirmPassword]").getAttribute("type"),
    "text",
  );
  assert.equal(await password.getAttribute("type"), "password");
  await btn("Hide confirmed password");
  await signupEmail.fill("first+signup@New-Firm.co.in");
  await fill({ password: testPW, confirmPassword: testPW });
  await btn("Create account");
  await see("Register your organisation");
  assert.equal(
    await p.locator("[name=Email]").inputValue(),
    "first+signup@new-firm.co.in",
  );
  assert(await backHome.isVisible());
  const state = p.locator("select[name=State]");
  const city = p.locator("select[name=City]");
  const customCity = p.locator("input[name=CustomCity]");
  assert(await state.isDisabled());
  assert(await city.isDisabled());
  await fill({ Country: "India" });
  assert(await city.isDisabled());
  await fill({ State: "Gujarat", City: "Surat" });
  await fill({ State: "Maharashtra" });
  assert.equal(await city.inputValue(), "");
  assert.equal(await city.getByText("Surat", { exact: true }).count(), 0);
  await fill({ City: "Mumbai", Country: "United States" });
  assert.equal(await state.inputValue(), "");
  assert.equal(await city.inputValue(), "");
  assert(await city.isDisabled());
  await fill({ State: "California", City: "San Francisco" });
  await city.selectOption({ label: "Other — enter city manually" });
  assert(await customCity.evaluate((el) => el.validity.valueMissing));
  await customCity.fill("   ");
  assert(await customCity.evaluate((el) => !el.checkValidity()));
  await customCity.fill("My town");
  await city.selectOption("Los Angeles");
  assert.equal(await customCity.count(), 0);
  await fill({ name: "Keep these details" });
  await see("Unsaved changes");
  cancelLeave = true;
  const leaveWarning = p.waitForEvent("dialog");
  await backHome.click();
  assert.match((await leaveWarning).message(), /Unsaved changes/);
  await p.waitForFunction(() => location.hash === "#Register");
  cancelLeave = false;
  assert.equal(
    await p.locator("[name=name]").inputValue(),
    "Keep these details",
  );
  await p.locator("main summary").click();
  assert.equal(
    await p.locator("[name=name]").inputValue(),
    "Keep these details",
  );
  await login("Client");
  await go("Explore");
  await p.getByRole("button", { name: /Payroll Coordinator/ }).click();
  await p.getByText("Use this brief").click();
  await p.getByRole("link", { name: "Edit requirement" }).click();
  assert.equal(
    await p.locator("[name=name]").inputValue(),
    "Payroll Coordinator",
  );
  assert.equal(await p.locator("[name=Type]").inputValue(), "Chair-based");
  assert.match(await p.locator("[name=Backup]").inputValue(), /cut-off dates/);
  await go("Explore");
  await see("Payroll Coordinator");
  for (const value of ["", "-1", "2.5", "10000"]) {
    await p.getByLabel("Peak team size").fill(value);
    await see("Enter whole numbers between 0 and 9,999 in both fields.");
    assert.equal(await p.getByText("Plan seasonal cover").count(), 0);
  }
  await p.getByLabel("Peak team size").fill("7");
  await p.getByText(/^1\s*additional person$/).waitFor();
  await p.getByLabel("Peak team size").fill("4");
  assert.equal(await p.getByText("Plan seasonal cover").count(), 0);
  await p.getByLabel("Peak team size").fill("23");
  await p.getByText("Plan seasonal cover").click();
  await see("Continue with your brief");
  await p.goBack();
  await see("Managed chairs");
  assert.equal(await p.getByLabel("Peak team size").inputValue(), "23");
  await p.getByText("Plan seasonal cover").click();
  await p.getByRole("link", { name: "Edit requirement" }).click();
  assert.equal(await p.locator("[name=Quantity]").inputValue(), "17");
  assert.equal(await p.locator("[name=Type]").inputValue(), "Seasonal");
  await go("Explore");
  await p.locator("header a[href='#Dashboard']:visible").click();
  await see("Business overview");
  await signOut();
  await password.waitFor();
  await go("Audit log");
  await see("Welcome back");
  assert.equal(await p.locator(".workspace").count(), 0);
  assert.equal(await p.getByRole("radio").count(), 0);
  assert.equal(await p.locator("main select").count(), 0);
  assert(await loginId.isVisible());
  await loginId.fill(ids.Admin);
  await password.fill(passwords.Client);
  await btn("Sign in");
  await see("Incorrect ID or password.");
  await loginId.fill("Client");
  await btn("Sign in");
  await see("Incorrect ID or password.");
  assert.equal(await p.locator(".workspace").count(), 0);
  for (const page of [
    "Home",
    "Login",
    "Register",
    "About",
    "Contact",
    "Professional services",
    "Chair-based solutions",
    "Business growth",
    "How it works",
    "Membership",
    "Terms",
    "Privacy",
  ]) {
    await go(page);
    await checkCopy();
  }
  await login("Client");
  await p
    .locator(".workspace main")
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await p.screenshot({ path: "tests/dashboard.png" });
  await p.locator(".notificationBell").click();
  await btn("Mark as read");
  await see("Read");
  await p.reload();
  await see("Read");
  assert.equal(await p.locator(".notificationBell span").count(), 0);
  console.log("Client notification status persisted across reload");
  await go("Audit log");
  await see("Account access");
  assert.equal(await p.locator(".workspace").count(), 0);
  await go("Dashboard");
  await see("Business overview");
  await go("New requirement");
  await btn("Submit requirement");
  assert((await p.locator("input:invalid").count()) > 0);
  await fill({
    name: "Ledger lead",
    Department: "Finance",
    Skills: "Tally",
    Location: "Ahmedabad",
  });
  await btn("Save draft");
  await see("Requirement history");
  await p.getByRole("link", { name: "Resume draft" }).click();
  assert.equal(await p.locator("[name=name]").inputValue(), "Ledger lead");
  await btn("Submit requirement");
  await see("Requirement history");
  await p.reload();
  await see("Ledger lead");
  await login("Admin");
  await p
    .getByLabel("Filter by organisation")
    .selectOption({ label: "Aarav Precision Works" });
  await p.locator(".priorities").getByText("Review requirements").click();
  await p.getByLabel("Filter status").waitFor();
  assert.equal(await p.getByLabel("Filter status").inputValue(), "Submitted");
  const searchRecords = p.getByLabel("Search records");
  await searchRecords.fill("precision lead ledger");
  await see("Ledger lead");
  await searchRecords.fill("NoSuchRecord");
  await p.getByText(/No records match/).waitFor();
  await btn("Clear filters");
  await p
    .getByText("Ledger lead", { exact: true })
    .locator("xpath=ancestor::article")
    .getByText("View requirement")
    .click();
  await btn("Move to Under review");
  await btn("Move to Matching");
  await fill({ Notes: "Confirm Tally experience" });
  await btn("Approve & recommend");
  await see("Recommended");
  await login("Client");
  await go("Recommendations");
  await btn("Shortlist");
  await btn("Confirm selection");
  await see("Approved");
  await go("START referrals");
  await see("Custom training");
  await go("Growth opportunities");
  await p.getByText("Request service", { exact: true }).first().click();
  await fill({ Notes: "Review headcount" });
  await btn("Send request");
  await p
    .locator("article dd")
    .filter({ hasText: "Review headcount" })
    .first()
    .waitFor();
  assert.equal(await p.locator("[name=Notes]").inputValue(), "");
  await login("Admin");
  await go("Service requests");
  await fill({ status: "In progress", Owner: "Service lead" });
  await btn("Save changes");
  await see("Service lead");
  await go("Engagements");
  await btn("Start engagement");
  await btn("Complete engagement");
  await see("Completed");
  await go("START referrals");
  await fill({ Completion: "Complete" });
  await btn("Confirm · Assessment");
  await btn("Confirm · Practical training");
  await fill({ Assessment: "Passed" });
  await btn("Confirm · Capability confirmed");
  await btn("Confirm · Employer review");
  await login("Client");
  await go("START referrals");
  await btn("Confirm · Selected");
  await login("Admin");
  await go("START referrals");
  await btn("Confirm · Engaged");
  await see("Engaged");
  await login("Client");
  await go("Departments");
  await p.getByText("+ Add department").click();
  await fill({ name: "Studio" });
  await btn("Save changes");
  await see("Studio");
  await p.getByText("+ Chair").first().click();
  await fill({ name: "Designer", Model: "Managed" });
  await btn("Save changes");
  await see("Designer");
  await go("Departments");
  await p.getByRole("link", { name: "Designer", exact: true }).click();
  await see("All chairs");
  assert.equal(await p.locator("main .listItem").count(), 1);
  await p.getByRole("link", { name: "Request capacity" }).click();
  await p
    .getByRole("heading", { name: "New requirement", level: 1, exact: true })
    .waitFor();
  assert.equal(await p.locator("[name=name]").inputValue(), "Designer");
  assert.equal(await p.locator("[name=Department]").inputValue(), "Studio");
  await go("Know Your Business");
  await p.locator("main select").first().selectOption({ index: 1 });
  await btn("Save & continue");
  await see("Business answers saved");
  await p.reload();
  await see("What would you like to achieve?");
  await go("Business health");
  await fill({ Month: "2027-02" });
  await btn("Save draft");
  await see("February 2027");
  await p.getByText("Resume", { exact: true }).click();
  await p.locator('form input[name=Month][value="2027-02"]').waitFor();
  await p.locator("form select").first().waitFor();
  for (const el of await p.locator("form select").all())
    await el.selectOption("Strong");
  await btn("Submit review");
  await p.locator("main h1").filter({ hasText: "Monthly reports" }).waitFor();
  await see("February 2027");
  await go("SWOT");
  await p.getByText("Add SWOT finding").click();
  await fill({ name: "New finding", Unit: "Design", Category: "Strengths" });
  await btn("Save changes");
  await p
    .locator("article h3")
    .filter({ hasText: "New finding" })
    .first()
    .waitFor();
  await signOut();
  await loginId.waitFor();
  await go("Login/accounts");
  await btn("Create new account");
  const labPassword = generateAccounts().passwords.Client;
  await fill({ Email: "accounts@lab-company.in" });
  await fill({ password: labPassword, confirmPassword: labPassword });
  await btn("Create account");
  await see("Register your organisation");
  const labId = await p.locator(".clientIdentity h3").innerText();
  await registerProfile("Fictional Labs");
  await registerOrganisation(p);
  await p.locator("[name=Backup]").waitFor();
  assert.equal(await p.locator("[name=Type]").inputValue(), "Chair-based");
  assert.equal(
    await p.locator("[name=name]").inputValue(),
    "Accounts Executive",
  );
  await go("Profile");
  await p.locator("select[name=City]:enabled").waitFor();
  assert.equal(
    await p.locator("[name=Email]").inputValue(),
    "accounts@lab-company.in",
  );
  const api = base + "api/session";
  const current = await (await p.request.get(api)).json();
  const profile = current.db.rows.find(
    (r) => r.kind === "Organisation" && r.id === current.db.org,
  );
  assert(profile);
  const invalidProfile = await p.request.put(api, {
    headers: { origin: new URL(base).origin },
    data: {
      loginId: current.loginId,
      rev: current.rev,
      rows: [{ ...profile, Email: "broken@company" }],
    },
  });
  assert.equal(invalidProfile.status(), 409);
  assert.match((await invalidProfile.json()).error, /valid email address/);
  await fill({ Email: "billing+accounts@team.labs.co.in" });
  assert.equal(await city.inputValue(), "Surat");
  await city.selectOption({ label: "Other — enter city manually" });
  await customCity.fill("My custom city");
  await btn("Save changes");
  await see("Profile saved for review");
  await p.reload();
  await customCity.waitFor();
  assert.equal(
    await p.locator("input[name=Email]").inputValue(),
    "billing+accounts@team.labs.co.in",
  );
  assert.equal(await customCity.inputValue(), "My custom city");
  await fill({ State: "Maharashtra" });
  assert.equal(await city.inputValue(), "");
  assert.equal(await customCity.count(), 0);
  await go("Requirements");
  assert(!(await p.getByText("Ledger lead", { exact: true }).count()));
  await p.setViewportSize({ width: 375, height: 812 });
  await go("Home");
  await p.waitForSelector("[role=status]", { state: "hidden" });
  await p.screenshot({ path: "tests/mobile.png" });
  await checkCover();
  await checkCompany(true);
  await btn("Open navigation");
  await p
    .locator("header")
    .getByRole("link", { name: "Role library", exact: true })
    .click();
  await p.waitForFunction(() => location.hash === "#roles");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Home overflow",
  );
  await go("Home");
  for (const role of ["Admin", "Client"]) {
    await login(role);
    await returnHome();
    await go("Dashboard");
    await p.locator(".workspace h1").waitFor();
    await btn("Navigation");
    await p.locator("aside.open").waitFor();
    await p.keyboard.press("Escape");
    await p.locator("aside.open").waitFor({ state: "hidden" });
    const links = await p.locator("aside nav a").allTextContents();
    for (const name of links) {
      await go(name);
      await checkCopy();
      assert(await p.locator(".workspace main h1").count(), name);
      assert(await backHome.isVisible(), name);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " mobile overflow",
      );
    }
  }

  async function registerProfile(name) {
    await fill({
      name,
      Type: "MSME",
      Industry: "Design",
      Activity: "Design",
      Country: "India",
      State: "Gujarat",
      City: "Surat",
      Size: "1–10",
      Contact: "Example",
      Designation: "Director",
      Mobile: "0000000000",
    });
    await p.getByRole("checkbox", { name: /I accept the terms/ }).check();
  }
  await signOut();
  await see("Welcome back");
  await btn("Create new account");
  await see("Create your account");
  await p.screenshot({ path: "tests/site-createmobile.png" });
  const newPassword = generateAccounts().passwords.Client;
  await fill({
    Email: "fixture.orbit@gmail.com",
    password: "short",
    confirmPassword: "short",
  });
  await btn("Create account");
  await see("Use at least 10 characters for your password.");
  await password.fill(newPassword);
  await btn("Create account");
  await see("Passwords do not match. Please try again.");
  await fill({ confirmPassword: newPassword });
  await btn("Create account");
  await see("Register your organisation");
  const issued = await p.locator(".clientIdentity h3").innerText();
  assert.match(issued, /^SBS-\d{8}$/);
  assert(readdirSync(clients).includes("workspace.json"));
  await p.screenshot({ path: "tests/site-issued.png" });
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.testCopy = text;
        },
      },
    }),
  );
  for (const [label, selector] of [
    ["Copy ID", ".clientIdentity h3"],
    ["Copy recovery code", ".recoveryCode"],
  ]) {
    await btn(label);
    assert(
      await p.evaluate(
        (sel) => window.testCopy === document.querySelector(sel).textContent,
        selector,
      ),
    );
  }
  await p.evaluate(() => {
    delete navigator.clipboard;
    delete window.testCopy;
  });
  await go("Dashboard");
  await see("Register your organisation");
  await registerProfile("New Orbit");
  await registerOrganisation(p);
  await see("Business overview");
  await see("New Orbit");
  assert.equal(await p.getByText("Fictional Labs").count(), 0);
  await go("Audit log");
  await see("Account access");
  await signOut();
  await loginId.fill(issued);
  await password.fill(passwords.Client);
  await btn("Sign in");
  await see("Incorrect ID or password.");
  await password.fill(newPassword);
  await btn("Sign in");
  await see("New Orbit");
  await p.reload();
  await see("New Orbit");
  await go("Settings");
  await see(issued);
  await signOut();
  await loginId.fill(labId);
  await password.fill(labPassword);
  await btn("Sign in");
  await see("Fictional Labs");
  assert.equal(await p.getByText("New Orbit").count(), 0);
  await go("Settings");
  assert.equal(await p.getByText("Reset workspace data").count(), 0);
  await login("Admin");
  await go("Settings");
  assert.equal(await p.getByText("Reset workspace data").count(), 0);
  await login("Super");
  await go("Settings");
  await btn("Reset workspace data");
  await see("Operations overview");
  await signOut();
  await see("Welcome back");
  await go("Login");
  await p.reload();
  await see("Welcome back");
  assert.equal(await intro.count(), 0, "Direct links skip the opening");
  await go("Home");
  await checkCover();
  assert.equal(await intro.count(), 0, "Internal navigation skips the opening");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await p.waitForSelector("[data-done] > dialog", { state: "attached" });
  assert.equal(await intro.count(), 0, "Reduced motion skips the opening");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.reload();
  await btn("Skip intro");
  await intro.waitFor({ state: "hidden", timeout: 750 });
  await p.reload();
  await intro.waitFor({ state: "visible" });
  await p.keyboard.press("Escape");
  await intro.waitFor({ state: "hidden", timeout: 750 });
  await checkHydration();
  await checkCover();
  assert.deepEqual(errors, []);
  await verifyOrganisation({
    browser,
    base,
    ids,
    passwords,
    generateAccounts,
    assert,
  });
  await checkSignupLayouts(browser, base);
  console.log(
    "Homepage intro, workspace lifecycle, forms, tenant views, persistence and mobile navigation passed",
  );
} finally {
  await browser?.close();
  server.kill();
  for (const f of readdirSync(clients))
    if (f === "workspace.json" || /^SBS-\d{8}\.hash$/.test(f))
      unlinkSync(join(clients, f));
  rmdirSync(clients);
}
