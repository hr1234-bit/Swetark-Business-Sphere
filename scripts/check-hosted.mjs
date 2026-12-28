// Run before opening the hosted HTTP listener. Never log settings or response bodies.
import { createHash } from "node:crypto";
const env = process.env;

if (
  env.SPHERE_BACKEND !== "supabase" ||
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.SUPABASE_URL || "") ||
  !env.SUPABASE_PUBLISHABLE_KEY ||
  env.SPHERE_GATEWAY_SECRET?.length !== 64 ||
  !["closed", "verified"].includes(env.SPHERE_SIGNUP)
)
  throw Error("Missing or invalid hosted workspace settings");

for (const role of ["ADMIN", "CLIENT"]) {
  if (
    !/^SBS-\d{4}$/.test(env["SPHERE_" + role + "_ID"] || "") ||
    !/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(env["SPHERE_" + role + "_HASH"] || "")
  )
    throw Error("Missing or invalid hosted " + role + " credentials");
}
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
