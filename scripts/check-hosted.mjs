// Run before opening the hosted HTTP listener. Never log settings or response bodies.
import { createHash } from "node:crypto";
const env = process.env;

// Report setting names only, so a failed start says what to correct.
const hash = /^[a-f0-9]{32}:[a-f0-9]{128}$/;
const rules = {
  SPHERE_BACKEND: /^supabase$/,
  SPHERE_SIGNUP: /^(closed|verified)$/,
  SUPABASE_URL: /^https:\/\/[a-z0-9]+\.supabase\.co$/,
  SUPABASE_PUBLISHABLE_KEY: /./,
  SPHERE_GATEWAY_SECRET: /^[^]{64}$/,
  SPHERE_ADMIN_ID: /^SBS-\d{4}$/,
  SPHERE_ADMIN_HASH: hash,
  SPHERE_CLIENT_ID: /^SBS-\d{4}$/,
  SPHERE_CLIENT_HASH: hash,
};
const problems = Object.entries(rules)
  .filter(([name, rule]) => !rule.test(env[name] || ""))
  .map(([name]) => name + (env[name] ? " (wrong format)" : " (missing)"));
if (problems.length)
  throw Error("Correct these hosted settings: " + problems.join(", "));
if (env.SPHERE_ADMIN_ID === env.SPHERE_CLIENT_ID)
  throw Error("The two account IDs must be distinct");

const probe = await fetch(env.SUPABASE_URL + "/functions/v1/sphere-gateway", {
  method: "POST",
  redirect: "error",
  signal: AbortSignal.timeout(15000),
  headers: {
    "Content-Type": "application/json",
    apikey: env.SUPABASE_PUBLISHABLE_KEY,
    "x-sphere-key": env.SPHERE_GATEWAY_SECRET,
  },
  body: JSON.stringify({
    op: "session",
    args: { digest: createHash("sha256").update("startup").digest("hex") },
  }),
});
if (!probe.ok || (await probe.json()) !== null)
  throw Error("Could not verify the hosted workspace gateway");
console.log("Hosted settings and storage connection verified");
