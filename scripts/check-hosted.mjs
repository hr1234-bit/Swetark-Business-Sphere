// Run before opening the hosted HTTP listener. Never log settings or response bodies.
import { createHash } from "node:crypto";
const env = process.env;

// Report setting names only, so a failed start says what to correct.
const hash = /^[a-f0-9]{32}:[a-f0-9]{128}$/;
const rules = {
  SPHERE_BACKEND: /^supabase$/,
  SPHERE_SIGNUP: /^(closed|verified)$/,
  SUPABASE_URL: /^https:\/\/[a-z0-9]+\.supabase\.co$/,
  SUPABASE_PUBLISHABLE_KEY: /^(sb_publishable_|eyJ)\S+$/,
  SPHERE_GATEWAY_SECRET: /^[^]{64}$/,
  SPHERE_ADMIN_ID: /^SBS-\d{4}$/,
  // With an administrator email, the original password is never used.
  ...(env.SPHERE_ADMIN_EMAIL_SHA256
    ? { SPHERE_ADMIN_EMAIL_SHA256: /^[a-f0-9]{64}$/ }
    : { SPHERE_ADMIN_HASH: hash }),
  SPHERE_CLIENT_ID: /^SBS-\d{4}$/,
  SPHERE_CLIENT_HASH: hash,
};
// Describe a rejected password hash without revealing it or its exact length.
const describe = (name) => {
  const value = env[name];
  if (!value) return " (missing)";
  if (!name.endsWith("_HASH")) return " (wrong format)";
  const text = value.trim();
  if (hash.test(text)) return " (extra space or line break around the code)";
  if (/[a-f0-9]{32}:[a-f0-9]{128}/.test(text))
    return " (the code is there, with extra text around it)";
  if (/^[a-f0-9:]{40,}$/.test(text)) return " (part of the code is missing)";
  if (text.length < 40)
    return " (too short: looks like a password or ID, not the code)";
  return " (long text that is not the code)";
};
const problems = Object.entries(rules)
  .filter(([name, rule]) => !rule.test(env[name] || ""))
  .map(([name]) => name + describe(name));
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
if (!probe.ok) {
  // 401 comes from the Supabase API, 403 from the sphere-gateway secret check.
  const cause =
    { 401: "SUPABASE_PUBLISHABLE_KEY", 403: "SPHERE_GATEWAY_SECRET" }[
      probe.status
    ] || "the sphere-gateway service";
  throw Error(
    "Could not verify the hosted workspace gateway: status " +
      probe.status +
      ", check " +
      cause,
  );
}
if ((await probe.json()) !== null)
  throw Error("Unexpected reply from the hosted workspace gateway");
console.log("Hosted settings and storage connection verified");
