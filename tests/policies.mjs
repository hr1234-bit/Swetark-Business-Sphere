import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
try {
  await db.exec(`create schema auth;
create role anon; create role authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`);
  await db.exec(
    readFileSync(
      "supabase/migrations/202612240001_businesssphere.sql",
      "utf8",
    ).replace(/^\uFEFF/, ""),
  );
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
