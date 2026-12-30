import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
try {
  await db.exec(`create schema auth;
create role anon; create role authenticated; create role service_role bypassrls;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`);
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (file.endsWith(".sql"))
      await db.exec(
        readFileSync("supabase/migrations/" + file, "utf8").replace(
          /^\uFEFF/,
          "",
        ),
      );
  }
  const rpc = async (op, args = {}) =>
    (
      await db.query("select public.sphere_runtime($1,$2::jsonb) as result", [
        op,
        JSON.stringify(args),
      ])
    ).rows[0].result;
  for (const role of ["authenticated", "anon"]) {
    await db.exec("set role " + role);
    await assert.rejects(rpc("read"), /permission denied/);
    for (const name of ["sphere_sessions", "sphere_workspace", "sphere_limits"])
      await assert.rejects(
        db.exec("select * from " + name),
        /permission denied/,
      );
    const { rows: views } = await db.query(
      "select viewname from pg_views where schemaname='public'",
    );
    assert(views.length >= 10);
    for (const { viewname } of views)
      await assert.rejects(
        db.exec("select * from " + viewname),
        /permission denied/,
      );
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  assert.equal(await rpc("read"), null);
  assert.equal(await rpc("commit", { rev: 1, users: {} }), true);
  assert.equal(await rpc("commit", { rev: 1, users: { stale: true } }), false);
  assert.deepEqual(await rpc("read"), { rev: 1, users: {} });
  const testSession = {
    digest: "fixture",
    loginId: "test",
    tag: "tag",
    previous: "",
    expires: new Date(Date.now() + 60000).toISOString(),
  };
  await rpc("open", testSession);
  assert.equal((await rpc("session", testSession)).login_id, "test");
  await rpc("revoke", testSession);
  assert.equal(await rpc("session", testSession), null);
  assert.equal(await rpc("limit", { bucket: "demo", max: 1 }), false);
  assert.equal(await rpc("limit", { bucket: "demo", max: 1 }), true);
  await db.exec("reset role");
  const [a, b, user, staff] = Array.from({ length: 4 }, () =>
    crypto.randomUUID(),
  );
  await db.exec(`insert into auth.users values ('${user}'),('${staff}');
insert into organisations(id,name) values ('${a}','A'),('${b}','B');
insert into organisation_members values ('${a}','${user}','member');
insert into bs_private.staff values ('${staff}','admin');
set role authenticated; set test.uid='${user}'`);
  const count = async (table) =>
    (await db.query("select * from " + table)).rows.length;
  assert.equal(await count("organisations"), 1);
  await db.exec(`insert into departments(org_id,name) values ('${a}','Sales')`);
  await assert.rejects(
    db.exec(`update departments set org_id='${b}'`),
    /row-level security/,
  );
  await assert.rejects(
    db.exec(`insert into departments(org_id,name) values ('${b}','Sales')`),
    /row-level security/,
  );
  await assert.rejects(
    db.exec("update organisation_members set role='admin'"),
    /permission denied/,
  );
  await assert.rejects(
    db.exec("update organisations set verification='verified'"),
    /permission denied/,
  );
  await assert.rejects(
    db.exec(
      `insert into professional_requirements(org_id,title,quantity,skills,status) values ('${a}','Marketing',1,'{}','approved')`,
    ),
    /row-level security/,
  );
  await db.exec(`set test.uid='${staff}'`);
  assert.equal(await count("organisations"), 2);
  console.log("Isolated Postgres migration and tenant policy checks passed");
} finally {
  await db.close();
}
