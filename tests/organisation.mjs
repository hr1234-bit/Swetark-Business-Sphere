import { registerOrganisation } from "./registration.mjs";
export async function verifyOrganisation({
  browser,
  base,
  ids,
  passwords,
  generateAccounts,
  assert,
}) {
  const checks = [];
  const note = (label, value) => {
    console.log(label, JSON.stringify(value));
    checks.push(label);
  };
  const startPage = async () => {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 880 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(6500);
    p.on("dialog", (d) => d.accept());
    p.on("pageerror", (err) =>
      console.log("runtime", err.message.slice(0, 80)),
    );
    return p;
  };
  const visit = async (p, hash) => {
    await p.goto(base + "#" + hash);
    await p.waitForTimeout(175);
  };
  const btn = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fill = async (p, data) => {
    for (const [k, v] of Object.entries(data)) {
      const e = p.locator('[name="' + k + '"]').first();
      if (await e.evaluate((el) => el.tagName === "SELECT"))
        await e.selectOption(v);
      else await e.fill(v);
    }
  };
  const login = async (
    p,
    role,
    loginId = ids[role],
    password = passwords[role],
  ) => {
    await visit(p, role === "Admin" ? "Login/admin" : "Login");
    await fill(p, { loginId, password });
    await btn(p, "Sign in");
    await p.locator(".workspace h1,.clientIdentity").first().waitFor();
  };
  const logout = async (p) => {
    await btn(p, "Sign out");
    await p.locator('[name="loginId"]').waitFor();
  };
  const main = async (p) => await p.locator("main").innerText();
  const p1 = await startPage();
  await visit(p1, "Login/organisation");
  await p1.getByLabel("Client ID", { exact: true }).waitFor();
  assert.equal(
    await p1.getByText(/Organisation login|Organisation ID/).count(),
    0,
  );
  await p1.screenshot({ path: "tests/site-organisation.png" });
  await p1.setViewportSize({ width: 375, height: 840 });
  await p1.screenshot({ path: "tests/site-orgmobile.png" });
  await btn(p1, "Create Client ID");
  await p1.getByLabel("Confirm password").waitFor();
  await fill(p1, { Email: "director@paperworks.in" });
  const pass = generateAccounts().passwords.Client;
  await fill(p1, { password: pass, confirmPassword: pass });
  await btn(p1, "Create Client ID");
  const issued = await p1.locator(".clientIdentity h3").innerText();
  const code = await p1.locator(".recoveryCode").innerText();
  assert(code.length >= 20);
  assert.match(issued, /^SBS-\d{8}$/);
  await fill(p1, {
    Email: "contact@paperworks.in",
    name: "Audit Paper Works",
    Type: "MSME",
    Industry: "Printing",
    Activity: "Printing",
    Country: "India",
    State: "Gujarat",
    City: "Surat",
    Size: "11–50",
    Contact: "Example",
    Designation: "Director",
    Mobile: "+++++++",
  });
  await p1.getByRole("checkbox", { name: /I accept the terms/ }).check();
  assert.equal(
    await p1.locator("[name=Mobile]").evaluate((e) => e.checkValidity()),
    false,
  );
  await fill(p1, { Mobile: "0000000000" });
  await registerOrganisation(p1, { detailed: true });
  await p1.locator(".workspace h1").waitFor();
  await visit(p1, "New requirement");
  await fill(p1, {
    name: "Paper manager",
    Department: "Accounts",
    Skills: "Tally",
    Location: "Surat",
  });
  await btn(p1, "Submit requirement");
  await p1.getByText("Requirement history", { exact: true }).waitFor();
  const req = p1.url().split("#")[1];
  note("Submitted", (await main(p1)).includes("Submitted"));

  assert.equal(await p1.getByText("Refer unfilled demand to START").count(), 0);
  await visit(p1, "Team");
  await p1.locator("summary").first().click();
  await fill(p1, {
    name: "Audit member",
    Email: "team@example.test",
    Role: "Team member",
    status: "Active",
  });
  await btn(p1, "Save changes");
  await p1
    .locator("article")
    .filter({
      has: p1.getByRole("heading", { name: "Audit member", exact: true }),
    })
    .getByRole("button", { name: "Issue login" })
    .click();
  const temp = await p1.locator("code").first().innerText();
  const linkedId = (await p1.locator(".clientIdentity strong").innerText())
    .split(" ")
    .pop();
  assert.match(linkedId, /^SBS-\d{8}$/);
  await visit(p1, "Dashboard");
  await visit(p1, "Team");
  await p1.locator("summary").first().click();
  await fill(p1, {
    name: "Audit lead",
    Email: "lead@example.test",
    Role: "Team lead",
    status: "Active",
  });
  await btn(p1, "Save changes");
  const leadRow = p1.locator("article").filter({
    has: p1.getByRole("heading", { name: "Audit lead", exact: true }),
  });
  await leadRow.getByRole("button", { name: "Issue login" }).click();
  const leadPassword = await leadRow.locator("code").innerText();
  const leadId = (await leadRow.locator(".clientIdentity strong").innerText())
    .split(" ")
    .pop();
  assert.match(leadId, /^SBS-\d{8}$/);
  const p2 = await startPage();
  await login(p2, "Client", leadId, leadPassword);
  assert.equal(await p2.locator('aside a[href="#Team"]').count(), 1);
  assert.equal(await p2.locator('aside a[href="#Profile"]').count(), 1);
  await visit(p2, "Notifications");
  await btn(p2, "Mark all as read");
  await p2
    .locator(".listItem")
    .getByText("Read", { exact: true })
    .first()
    .waitFor();
  await logout(p2);
  await login(p2, "Client", linkedId, temp);
  assert((await main(p2)).includes("Paper manager"));
  assert.equal(await p2.locator('aside a[href="#Team"]').count(), 0);
  await visit(p2, "Notifications");
  await p2
    .locator(".listItem")
    .getByText("Unread", { exact: true })
    .first()
    .waitFor();
  await visit(p2, "Team");
  assert.equal(await p2.locator(".workspace").count(), 0);
  await logout(p2);
  await login(p2, "Client", issued, pass);
  assert((await main(p2)).includes("Audit Paper Works"));
  await visit(p2, "Service requests");
  await p2.locator("form select").first().selectOption({ index: 1 });
  await fill(p2, { Notes: "Audit service across browsers" });
  await btn(p2, "Send request");
  await p2
    .locator("article dd")
    .filter({ hasText: "Audit service across browsers" })
    .first()
    .waitFor();
  await logout(p2);
  await login(p2, "Client");
  assert(!(await main(p2)).includes("Audit Paper Works"));

  await visit(p2, "Chairs");
  await p2.getByText("Add chair task").first().click();
  const task = p2.locator("details[open]").first();
  await task.locator("[name=name]").fill("Review ledger");
  await task.locator("[name=Owner]").fill("Test operator");
  await btn(p2, "Save task");
  await p2
    .getByText(/Review ledger/)
    .first()
    .waitFor();
  await visit(p2, "Requirement/BS-1001");
  await btn(p2, "Shortlist");
  await p2
    .locator(".pill")
    .filter({ hasText: "Organisation selection" })
    .waitFor();
  await btn(p2, "Reject");
  await p2.locator(".pill").filter({ hasText: "Matching" }).waitFor();
  await logout(p2);
  await login(p2, "Admin");
  await visit(p2, "Service requests");
  assert((await main(p2)).includes("Audit service across browsers"));
  await visit(p2, req);
  await btn(p2, "Move to Under review");
  await btn(p2, "Move to Matching");
  await p2.getByText("Refer unfilled demand to START").click();
  await fill(p2, { Gaps: "Still missing payroll knowledge" });
  await btn(p2, "Save referral");
  await p2
    .locator(".pill")
    .filter({ hasText: "Vacancy identified" })
    .first()
    .waitFor();
  await visit(p2, "Memberships");
  const mem = p2
    .locator("article")
    .filter({ hasText: "Audit Paper Works" })
    .last();
  await mem.locator("select[name=Membership]").selectOption("Suspended");
  await mem.getByText("Save changes").click();
  await mem.locator("dd").filter({ hasText: "Suspended" }).first().waitFor();
  await visit(p1, "New requirement");
  await p1.getByText(/Changes are paused/).waitFor();
  assert.equal(await p1.locator("form").count(), 0);
  await logout(p1);
  await visit(p1, "Forgot password");
  const changed = generateAccounts().passwords.Client;
  await fill(p1, {
    loginId: issued,
    code,
    password: changed,
    confirmPassword: changed,
  });
  await btn(p1, "Reset password");
  await p1.getByText(/Password updated/).waitFor();
  await login(p1, "Client", issued, changed);
  assert((await main(p1)).includes("Audit Paper Works"));
  await logout(p1);
  await visit(p1, "Forgot password");
  await fill(p1, {
    loginId: issued,
    code,
    password: pass,
    confirmPassword: pass,
  });
  await btn(p1, "Reset password");
  await p1.getByText(/Check your ID, code/).waitFor();
  note(
    "Client ID, mobile validation, membership, status, START, recovery, team and shared workspace",
    true,
  );

  // An admin reset ends old access without touching admin or suspended logins.
  await login(p1, "Client", issued, changed);
  const put = async (page, target, rev) => {
    const grant = await (await page.request.get(base + "api/session")).json();
    return page.request.put(base + "api/session", {
      headers: { origin: new URL(base).origin },
      data: {
        action: "resetClient",
        target,
        loginId: grant.loginId,
        rev: rev ?? grant.rev,
      },
    });
  };
  assert.equal((await put(p1, ids.Client)).status(), 403);
  assert.equal(
    (await (await p1.request.get(base + "api/session")).json()).clients,
    undefined,
  );
  assert.equal((await put(p2, ids.Admin)).status(), 403);
  assert.equal((await put(p2, ids.Super)).status(), 403);
  assert.equal((await put(p2, "SBS-00000000")).status(), 403);
  assert.equal((await put(p2, issued, 0)).status(), 409);
  assert.doesNotMatch(
    JSON.stringify(
      (await (await p2.request.get(base + "api/session")).json()).clients,
    ),
    /hash|recovery|[a-f0-9]{32}:/,
  );
  await visit(p2, "Organisations");
  await p2
    .getByRole("button", { name: "Reset password for " + issued, exact: true })
    .click();
  const temporary = await p2.locator(".clientIdentity code").innerText();
  assert.equal(await (await p1.request.get(base + "api/session")).json(), null);
  await visit(p1, "Login");
  await fill(p1, { loginId: issued, password: changed });
  await btn(p1, "Sign in");
  await p1.getByText("Incorrect ID or password.").waitFor();
  await login(p1, "Client", issued, temporary);
  await p1.getByText(/using a temporary password/).waitFor();
  await visit(p1, "Settings");
  const own = generateAccounts().passwords.Client;
  await fill(p1, { old: temporary, next: own, repeat: own });
  await btn(p1, "Change password");
  await p1
    .getByText(/Password updated/)
    .first()
    .waitFor();
  await visit(p1, "Dashboard");
  await p1.getByText("Business overview", { exact: true }).waitFor();
  assert.equal(await p1.getByText(/using a temporary password/).count(), 0);
  await logout(p1);
  await visit(p2, "Audit log");
  await p2
    .getByText("Password reset · " + issued)
    .first()
    .waitFor();
  note("Admin password reset, revoked access and account protection", true);

  await logout(p2);
  await login(p2, "Client");
  await visit(p2, "Settings");
  const replacement = generateAccounts().passwords.Client;
  await fill(p2, {
    old: passwords.Client,
    next: replacement,
    repeat: replacement,
  });
  await btn(p2, "Change password");
  await p2
    .getByText(/Password updated/)
    .first()
    .waitFor();
  await fill(p2, { current: replacement });
  await btn(p2, "Generate recovery code");
  await p2.locator(".recoveryCode").waitFor();
  await logout(p2);
  await login(p2, "Client", ids.Client, replacement);
  await logout(p2);
  await login(p2, "Admin", ids.Super, passwords.Super);
  await visit(p2, "Settings");
  await btn(p2, "Create staff login");
  await p2.locator("code").first().waitFor();
  await btn(p2, "Disable");
  await p2.getByRole("button", { name: "Enable", exact: true }).waitFor();
  note(
    "Password replacement, recovery code, chair tasks and staff access",
    true,
  );
}
