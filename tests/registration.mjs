import assert from "node:assert/strict";

export async function registerOrganisation(p, { detailed = false } = {}) {
  const button = (name) => p.getByRole("button", { name, exact: true });
  const step = async (name) => {
    const heading = p.getByRole("heading", { name, exact: true, level: 2 });
    await heading.waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflow",
    );
  };
  const next = () => button("Save and continue").click();
  const field = (name) => p.locator('[name="' + name + '"]');
  const session = async () =>
    (await p.request.get(new URL("/api/session", p.url()).href)).json();
  await step("Profile");
  await next();
  await step("Know Your Business");
  if (detailed) {
    await field("Operating history").selectOption("1–5 years");
    await p
      .getByText("What would you like to achieve?", { exact: false })
      .first()
      .click();
    await field("Main goal").selectOption("Build a team");
    await button("Save progress").click();
    await p.getByText("Last step saved", { exact: true }).waitFor();
    await p.reload();
    await step("Know Your Business");
    await p.getByRole("link", { name: "Back to home" }).click();
    await p.locator('[data-section="Home"]').waitFor();
    if (await button("Open navigation").isVisible())
      await button("Open navigation").click();
    await p.getByRole("link", { name: "Resume setup" }).click();
    await step("Know Your Business");
    assert.equal(await field("Main goal").inputValue(), "Build a team");
  }
  await next();
  await step("Departments");
  if (detailed) {
    await button("Add department").click();
    await field("name").fill("Finance");
    await field("Lead").fill("Audit lead");
    await button("Save department").click();
    await next();
    await step("Chairs");
    await button("Add chair").click();
    assert.equal(await field("Department").inputValue(), "Finance");
    await field("name").fill("Accounting lead");
    await field("Model").selectOption("Shared");
    await field("Responsibilities").fill("Monthly reconciliation");
    await button("Save chair").click();
    await button("Back").click();
    await step("Departments");
    await button("Edit").click();
    await field("name").fill("Accounts");
    await button("Save department").click();
    await next();
    await step("Chairs");
    await p.getByText("Accounts · Shared", { exact: true }).waitFor();
    await next();
    await step("Team");
    await button("Add team member").click();
    await field("name").fill("Registration member");
    await field("Email").fill("registration@example.test");
    await button("Save team member").click();
    await next();
  } else {
    await button("Continue without departments").click();
    await step("Chairs");
    await button("Continue without chairs").click();
    await step("Team");
    await button("Continue without team members").click();
  }
  await step("Membership details");
  assert(
    await p
      .locator("main dl > div")
      .evaluateAll(
        (rows) =>
          rows.length === 5 &&
          rows.every(
            (row) => row.clientWidth >= row.parentElement.clientWidth - 2,
          ),
      ),
  );
  const finish = button("Finish registration");
  assert(await finish.isDisabled());
  const plan = detailed ? "Professional" : "Foundation";
  await p.getByRole("radio", { name: new RegExp(plan) }).check();
  const draft = await session();
  assert.equal(draft.db.org, "");
  assert.equal(draft.registration.step, 5);
  assert(!draft.db.rows.some((r) => r.kind === "Organisation"));
  await finish.click();
  await p.locator(".workspace").waitFor();
  const grant = await session();
  assert(!grant.registration);
  const rows = grant.db.rows.filter((r) => r.org === grant.db.org);
  const byKind = (k) => rows.find((r) => r.kind === k);
  assert.equal(byKind("Organisation").Plan, plan);
  assert.equal(byKind("Organisation").Membership, "Pending");
  if (detailed) {
    assert.equal(byKind("KYO")["Team size"], "11–50");
    assert.equal(byKind("KYO")["Main goal"], "Build a team");
    assert.equal(byKind("Department").name, "Accounts");
    assert.equal(byKind("Chair").Department, "Accounts");
    assert.equal(byKind("Member").name, "Registration member");
    assert(!byKind("Member").Login);
  }
  console.log("Registration completed", plan);
}
