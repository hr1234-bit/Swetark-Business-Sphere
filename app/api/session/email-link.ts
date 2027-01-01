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

async function auth(path: "otp" | "verify", body: object, query = "") {
  const { url, key } = config();
  return fetch(url + "/auth/v1/" + path + query, {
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

// The email template reads the Client IDs from this address on our own origin.
// Its one-time link proves control of the mailbox, exactly like signup.
export function sendResetLink(email: string, origin: string, ids: string[]) {
  const redirect = origin + "/?reset=" + ids.join(",");
  return auth(
    "otp",
    { email, create_user: true },
    "?redirect_to=" + encodeURIComponent(redirect),
  );
}

// Keep one line, and nothing a mail template or web address could act on.
function plain(value: string, bytes: number) {
  let text = value
    .replace(/\s*[\r\n]+\s*/g, " / ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/#/g, "No. ")
    .replace(/</g, "\u2039")
    .replace(/>/g, "\u203a")
    .replace(/"/g, "\u201d")
    .trim();
  while (Buffer.byteLength(text) > bytes)
    text = [...text].slice(0, -1).join("");
  return text;
}

// Mail templates can only cut text at a position. So each field is preceded by
// 36 or 37 fixed characters, and one character whose code is where it ends.
const filler = "-".repeat(36);
export function enquiryRedirect(
  origin: string,
  enquiry: { name: string; email: string; text: string },
) {
  const name = plain(enquiry.name, 80) || "Website visitor";
  const end = (value: string) =>
    String.fromCharCode(37 + Buffer.byteLength(value));
  return (
    origin +
    "/?enquiry=" +
    end(enquiry.email) +
    filler +
    enquiry.email +
    end(name) +
    filler +
    name +
    plain(enquiry.text, 1800)
  );
}

// The one-time code this service creates is not part of the enquiry email.
export function sendEnquiryLink(
  mailbox: string,
  origin: string,
  enquiry: { name: string; email: string; text: string },
) {
  return auth(
    "otp",
    { email: mailbox, create_user: true },
    "?redirect_to=" + encodeURIComponent(enquiryRedirect(origin, enquiry)),
  );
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
// It opens no workspace. It can only create a login for this address, or set a
// new password on client logins already registered to it.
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
