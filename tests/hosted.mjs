// Run after npm run build with the private .env.hosted.local environment.
// No email is sent. Only short-lived login sessions and rate counters are created.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { generateAccounts } from "../scripts/accounts.mjs";

assert.equal(process.env.SPHERE_BACKEND, "supabase");
const { config, ids, passwords } = generateAccounts();
const base = "http://127.0.0.1:3149";
let server;
async function start() {
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3149",
    ],
    {
      windowsHide: true,
      stdio: "inherit",
      env: {
        ...process.env,
        ...config,
        RENDER: "true",
        SPHERE_SIGNUP: "closed",
      },
    },
  );
  for (let i = 0; i < 50; i++) {
    if (server.exitCode !== null) throw Error("Server stopped");
    if (
      await fetch(base)
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw Error("Server did not start");
}
async function stop() {
  if (server?.exitCode === null) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
  }
}
async function call(
  method,
  body,
  cookie = "",
  suffix = "",
  origin = base.replace("http:", "https:"),
) {
  return fetch(base + "/api/session" + suffix, {
    method,
    headers: { origin, "Content-Type": "application/json", cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
}
const sessions = [];
try {
  await start();
  assert.equal((await call("POST", {}, "", "", base)).status, 403);
  assert.equal(
    (await (await call("GET", null, "", "?signup")).json()).mode,
    "closed",
  );
  const catalog = await (await call("GET", null, "", "?catalogue")).json();
  assert(catalog.rows.some((row) => row.kind === "Plan"));
  assert(!catalog.rows.some((row) => row.kind === "Organisation"));
  assert.equal(
    (
      await call("POST", {
        action: "createClient",
        email: "example@example.org",
        password: passwords.Client,
      })
    ).status,
    403,
  );
  for (const account of ["Admin", "Client"]) {
    const res = await call("POST", {
      loginId: ids[account],
      password: passwords[account],
      expectedAccount: account,
    });
    assert.equal(res.status, 200);
    const header = res.headers.get("set-cookie");
    for (const flag of ["HttpOnly", "Secure", "SameSite=lax"])
      assert(header.toLowerCase().includes(flag.toLowerCase()));
    const cookie = header.split(";")[0];
    sessions.push(cookie);
    assert.equal((await res.json()).account, account);
  }
  await stop();
  await start();
  for (const [i, cookie] of sessions.entries()) {
    const session = await (await call("GET", null, cookie)).json();
    assert.equal(session.account, ["Admin", "Client"][i]);
    assert.equal((await call("DELETE", null, cookie)).status, 200);
    assert.equal(await (await call("GET", null, cookie)).json(), null);
  }
  console.log(
    "Supabase catalogue, signup gate, admin and client sessions, restart and logout passed",
  );
} finally {
  await stop();
}
