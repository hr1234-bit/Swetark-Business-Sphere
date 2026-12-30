// Loaded only by the isolated verification test. Never forward mail to a real inbox.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = "https://fixture.supabase.co";
assert.equal(process.env.SUPABASE_URL, base);
const db = new PGlite();
await db.exec(
  "create role anon; create role authenticated; create role service_role bypassrls;",
);
for (const path of readdirSync("supabase/migrations")
  .sort()
  .filter((f) => /hosted_workspace/.test(f))) {
  await db.exec(readFileSync("supabase/migrations/" + path, "utf8"));
}
await db.exec("set role service_role");
const original = globalThis.fetch;
let pending;
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith(base + "/")) return original(url, init);
  const body = JSON.parse(init.body);
  if (String(url).startsWith(base + "/auth/v1/otp")) {
    pending = body.email;
    // Stand in for the email so the test can read the Client IDs it carries.
    writeFileSync(
      process.env.FIXTURE_MAIL,
      JSON.stringify({
        email: body.email,
        redirect: new URL(url).searchParams.get("redirect_to"),
      }),
    );
    return Response.json({});
  }
  if (url === base + "/auth/v1/verify") {
    if (
      body.type !== "email" ||
      !pending ||
      body.email !== undefined ||
      body.token_hash !== "a".repeat(64)
    )
      return Response.json({}, { status: 403 });
    const email = pending;
    pending = undefined;
    return Response.json({
      user: { email, email_confirmed_at: new Date().toISOString() },
    });
  }
  assert.equal(url, base + "/functions/v1/sphere-gateway");
  const { rows } = await db.query(
    "select public.sphere_runtime($1,$2::jsonb) as result",
    [body.op, JSON.stringify(body.args)],
  );
  return Response.json(rows[0].result);
};
