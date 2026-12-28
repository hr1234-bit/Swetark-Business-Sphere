import { createHash } from "node:crypto";

export const hosted = process.env.SPHERE_BACKEND === "supabase";
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export function config() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SPHERE_GATEWAY_SECRET;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (
    !url ||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
    secret?.length !== 64 ||
    !key
  ) {
    throw Error("Hosted workspace configuration is incomplete");
  }
  return { url, key, secret };
}

export async function gateway<T>(op: string, args: object = {}): Promise<T> {
  const { url, key, secret } = config();
  const response = await fetch(url + "/functions/v1/sphere-gateway", {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      "x-sphere-key": secret,
    },
    body: JSON.stringify({ op, args }),
  });
  if (!response.ok)
    throw Error("Workspace storage unavailable (" + response.status + ")");
  return response.json();
}

export function requireBackend() {
  if (
    !hosted &&
    (process.env.RENDER ||
      process.env.NETLIFY ||
      process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME)
  )
    throw Error("Hosted storage is required for deployment");
}
