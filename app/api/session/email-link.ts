import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { normalizeEmail } from "../../email";
import { config, hosted } from "./hosted";

const cookie = "sphere_signup";
const lifetime = 15 * 60;

export function signupMode() {
  if (process.env.SPHERE_SIGNUP === "verified") return "verified";
  // Only the isolated browser suite uses offline account creation.
  if (
    !hosted &&
    process.env.SPHERE_SIGNUP === "local" &&
    process.env.SPHERE_CLIENT_DIR
  )
    return "local";
  return "closed";
}

async function auth(path: "otp" | "verify", body: object) {
  const { url, key } = config();
  return fetch(url + "/auth/v1/" + path, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function sendLink(email: string) {
  return auth("otp", { email, create_user: true });
}

export async function redeemLink(hash: string) {
  const response = await auth("verify", { type: "email", token_hash: hash });
  if (response.status === 429 || response.status >= 500)
    throw Error("Email verification temporarily unavailable");
  if (!response.ok) return "";
  const { user } = await response.json();
  // Never forward the Supabase access or refresh token to the browser.
  return user?.email_confirmed_at ? normalizeEmail(user.email) : "";
}

function signature(value: string) {
  return createHmac("sha256", config().secret)
    .update("sphere:signup:v1:" + value)
    .digest();
}

// A short-lived, signed proof bridges the email click and password submission.
// This cookie grants no access to existing accounts or workspace data.
export function setProof(req: NextRequest, res: NextResponse, email: string) {
  const value = Buffer.from(
    JSON.stringify([email, Date.now() + lifetime * 1000]),
  ).toString("base64url");
  res.cookies.set(
    cookie,
    email ? value + "." + signature(value).toString("base64url") : "",
    {
      httpOnly: true,
      sameSite: "strict",
      secure:
        Boolean(process.env.RENDER) ||
        req.nextUrl.protocol === "https:" ||
        req.headers.get("x-forwarded-proto") === "https",
      path: "/api/session",
      maxAge: email ? lifetime : 0,
    },
  );
  return res;
}

export function verifiedEmail(req: NextRequest) {
  const raw = req.cookies.get(cookie)?.value;
  if (!raw || !/^[A-Za-z0-9_-]{1,512}\.[A-Za-z0-9_-]{43}$/.test(raw)) return "";
  const [value, tag] = raw.split(".");
  if (!timingSafeEqual(signature(value), Buffer.from(tag, "base64url")))
    return "";
  const [email, expires] = JSON.parse(
    Buffer.from(value, "base64url").toString(),
  );
  return expires > Date.now() ? normalizeEmail(email) : "";
}
