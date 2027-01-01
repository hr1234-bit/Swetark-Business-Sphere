import { hosted, gateway, digest, requireBackend } from "./hosted";
import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { seed } from "../../model";
import {
  clientLogins,
  loginsFor,
  unconfirmed,
  profileOf,
  adminByEmail,
  adminLogin,
  emailTaken,
  isAdminEmail,
  ownerEmail,
  type Identity,
  type State,
  load,
  scope,
  valid,
  isTeamMember,
  persist,
  log,
  organisation,
  save,
  saveRegistration,
  directory,
  InputError,
} from "./workspace";
import { join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  sendLink,
  sendResetLink,
  redeemLink,
  setProof,
  verifiedEmail,
  signupMode,
} from "./email-link";
import { normalizeEmail, emailError } from "../../email";
import { emailEnquiry } from "./enquiry";

const menus = {
  Client: [
    ["Dashboard", "Notifications"],
    [
      "New requirement",
      "Requirements",
      "Recommendations",
      "START referrals",
      "Engagements",
    ],
    [
      "Profile",
      "Know Your Business",
      "Departments",
      "Chairs",
      "Team",
      "Membership details",
    ],
    [
      "Business health",
      "Monthly reports",
      "SWOT",
      "Growth opportunities",
      "Service requests",
    ],
    ["Settings"],
  ],
  Admin: [
    ["Dashboard", "Analytics", "Inbox"],
    [
      "Requirements",
      "Candidates",
      "Matching",
      "START referrals",
      "Engagements",
    ],
    ["Organisations", "Verification", "Memberships", "Chair catalogue"],
    ["Service catalogue", "Service requests", "Monthly reports", "SWOT"],
    ["Settings", "Audit log"],
  ],
};
type Session = Identity & { expires: number };
const cookie = "sphere_session";
const ttl = 8 * 60 * 60;
const sessions = new Map<string, Session>();
const attempts = new Map<string, number[]>();

async function limited(key: string, limit: number) {
  if (hosted)
    return gateway<boolean>("limit", { bucket: digest(key), max: limit });
  const now = Date.now();
  for (const [id, times] of attempts) {
    if (times[times.length - 1] <= now - 60000) attempts.delete(id);
  }
  const recent = (attempts.get(key) ?? []).filter((time) => time > now - 60000);
  if (recent.length >= limit) return true;
  attempts.set(key, [...recent, now]);
  return false;
}

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Build": process.env.NEXT_PUBLIC_BUILD ?? "",
    },
  });
}
function mutateAllowed(req: NextRequest) {
  const origin = req.headers.get("origin");
  return (
    req.headers.get("content-type") === "application/json" &&
    !!origin &&
    (origin === "https://" + req.headers.get("host") ||
      (!process.env.RENDER && origin === "http://" + req.headers.get("host")))
  );
}
function token(req: NextRequest) {
  return req.cookies.get(cookie)?.value || "";
}
function setToken(req: NextRequest, response: NextResponse, value: string) {
  response.cookies.set(cookie, value, {
    httpOnly: true,
    secure:
      Boolean(process.env.RENDER) ||
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https",
    sameSite: "lax",
    path: "/",
    maxAge: value ? ttl : 0,
  });
  return response;
}

async function current(req: NextRequest, state: State) {
  if (hosted) {
    const raw = token(req);
    if (!raw) return;
    const entry = await gateway<{
      login_id: string;
      credential_tag: string;
      expires_at: string;
    } | null>("session", { digest: digest(raw) });
    if (!entry) return;
    const record = lookup(state, entry.login_id);
    if (!record?.hash || digest(record.hash) !== entry.credential_tag) return;
    const s = {
      loginId: entry.login_id,
      account: record.account,
      superAdmin: record.superAdmin,
      expires: Date.parse(entry.expires_at),
    };
    if (
      s.expires > Date.now() &&
      valid(state, s) &&
      !unconfirmed(state, s.loginId)
    )
      return s;
    return;
  }
  const id = token(req),
    s = sessions.get(id);
  if (s && s.expires > Date.now() && valid(state, s)) return s;
  sessions.delete(id);
}
function view(state: State, s?: Session) {
  if (!s) return null;
  const member = isTeamMember(state, s);
  const nav =
    s.account === "Admin"
      ? menus.Admin
      : menus.Client.map((group) =>
          group.filter((n) => !member || !["Team", "Profile"].includes(n)),
        );
  const staff = s.superAdmin
    ? Object.entries(state.users)
        .filter(([id, u]) => id.startsWith("STAFF-") && u.account === "Admin")
        .map(([id, u]) => ({ id, disabled: !!u.disabled }))
    : undefined;
  const db = scope(state, s);
  const user = state.users[s.loginId];
  const registration =
    !db.org && s.account !== "Admin"
      ? state.registrations?.[s.loginId]
      : undefined;
  return {
    ...s,
    nav,
    member,
    staff,
    clients: s.account === "Admin" ? clientLogins(state) : undefined,
    temporary: !!user?.temporary,
    profile: profileOf(state, s),
    // Lets the Team page show who has not opened their email link yet.
    unconfirmed:
      hosted && s.account === "Client" && !member
        ? db.rows
            .filter((r) => r.kind === "Member" && r.Login)
            .filter((r) => unconfirmed(state, r.Login))
            .map((r) => r.id)
        : undefined,
    resetEmail:
      hosted && s.account === "Client"
        ? (clientLogins(state).find((c) => c.id === s.loginId)?.email ?? "")
        : adminByEmail() && s.loginId === adminLogin()
          ? user?.email
          : undefined,
    canReset: s.superAdmin && !hosted,
    db,
    readActivity: state.readActivity?.[s.loginId] ?? [],
    email: db.org ? undefined : (user?.email ?? user?.gmail),
    registration,
    rev: state.rev,
  };
}
export async function GET(req: NextRequest) {
  requireBackend();
  if (req.nextUrl.searchParams.has("signup")) {
    const mode = signupMode();
    const email = hosted ? verifiedEmail(req) : "";
    return reply({
      mode,
      email: mode === "verified" ? email : "",
      emailReset: hosted,
      reset: email ? { email, logins: loginsFor(await load(), email) } : null,
    });
  }
  if (hosted && !token(req) && !req.nextUrl.searchParams.has("catalogue"))
    return reply(null);
  const state = await load();
  if (req.nextUrl.searchParams.has("catalogue")) return reply(scope(state));
  return reply(view(state, await current(req, state)));
}
async function openSession(
  req: NextRequest,
  state: State,
  user: Identity,
  recovery?: string,
) {
  const now = Date.now();
  for (const [id, s] of sessions) if (s.expires <= now) sessions.delete(id);
  sessions.delete(token(req));
  const id = randomBytes(32).toString("base64url");
  const session = { ...user, expires: now + ttl * 1000 };
  if (hosted) {
    const hash = lookup(state, user.loginId)?.hash;
    if (!hash) return reply(null, 401);
    await gateway("open", {
      previous: digest(token(req)),
      digest: digest(id),
      loginId: user.loginId,
      tag: digest(hash),
      expires: new Date(session.expires).toISOString(),
    });
  } else sessions.set(id, session);
  return setToken(req, reply({ ...view(state, session), recovery }), id);
}
function lookup(state: State, id: string) {
  const fixed = [
    [process.env.SPHERE_ADMIN_ID, process.env.SPHERE_ADMIN_HASH, "Admin"],
    [process.env.SPHERE_SUPER_ID, process.env.SPHERE_SUPER_HASH, "Admin"],
    [process.env.SPHERE_CLIENT_ID, process.env.SPHERE_CLIENT_HASH, "Client"],
  ] as const;
  const record = fixed.find(
    ([name]) => name && id === name.trim().toUpperCase(),
  );
  const user = Object.hasOwn(state.users, id) ? state.users[id] : undefined;
  const account = record?.[2] || user?.account;
  if (adminByEmail() && id === adminLogin())
    return {
      account: "Admin" as const,
      hash: isAdminEmail(user?.email) ? user?.hash : undefined,
      superAdmin: false,
    };
  if (account === "Client" || account === "Admin")
    return {
      account,
      hash: user?.hash || record?.[1],
      superAdmin: id === process.env.SPHERE_SUPER_ID?.toUpperCase(),
    };
  if (!hosted && /^SBS-[0-9]{8}$/.test(id)) {
    try {
      return {
        account: "Client" as const,
        hash: readFileSync(join(directory, id + ".hash"), "utf8"),
        superAdmin: false,
      };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
  }
}
async function hashed(value: string) {
  const salt = randomBytes(16);
  return (
    salt.toString("hex") + ":" + (await derive(value, salt)).toString("hex")
  );
}
async function matches(value: string, hash?: string) {
  const [salt, key] = (hash || "").split(":");
  const computed = await derive(
    value,
    Buffer.from(salt || "00".repeat(16), "hex"),
  );
  return (
    !!key &&
    key.length === 128 &&
    timingSafeEqual(computed, Buffer.from(key, "hex"))
  );
}
function issue(state: State) {
  let id: string;
  do {
    id = "SBS-" + randomInt(10000000, 100000000);
  } while (lookup(state, id));
  return id;
}
// The link works once, so retry if another change was saved at the same moment.
async function confirmMember(email: string) {
  for (let attempt = 1; ; attempt++) {
    const state = await load();
    const teams = loginsFor(state, email).filter(
      (id) => state.users[id]?.member,
    );
    const ids = teams.filter((id) => unconfirmed(state, id));
    if (!ids.length) return teams.length > 0;
    for (const loginId of ids) {
      state.users[loginId].confirmed = email;
      const identity = {
        loginId,
        account: "Client" as const,
        superAdmin: false,
      };
      log(
        state,
        identity,
        "Team email confirmed",
        organisation(state, identity),
        state.users[loginId].member || "",
      );
    }
    try {
      await persist(state);
      return true;
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
}
async function revoke(id: string) {
  if (hosted) return gateway("revoke", { loginId: id });
  for (const [k, v] of sessions) if (v.loginId === id) sessions.delete(k);
}
export async function POST(req: NextRequest) {
  requireBackend();
  if (!mutateAllowed(req)) return reply(null, 403);
  if (Number(req.headers.get("content-length")) > 4096) return reply(null, 413);
  const body = await req.json().catch(() => null);
  if (body?.action === "sendVerification") {
    if (signupMode() !== "verified") return reply(null, 403);
    const email = normalizeEmail(body.email);
    if (!email) return reply(null, 422);
    if (
      (await limited("verify:" + email.toLowerCase(), 3)) ||
      (await limited("verify", 30))
    )
      return reply(null, 429);
    try {
      const result = await sendLink(email);
      return reply(null, result.ok ? 200 : result.status === 429 ? 429 : 503);
    } catch {
      return reply(null, 503);
    }
  }
  if (body?.action === "sendReset") {
    if (!hosted) return reply(null, 403);
    const email = normalizeEmail(body.email);
    if (!email) return reply(null, 422);
    if (
      (await limited("reset-email:" + email.toLowerCase(), 3)) ||
      (await limited("verify", 30))
    )
      return reply(null, 429);
    try {
      // The reply and its timing do not reveal whether an account uses this email.
      const wait = new Promise((resolve) => setTimeout(resolve, 2500));
      const logins = loginsFor(await load(), email);
      const result = logins.length
        ? await sendResetLink(
            email,
            "https://" + req.headers.get("host"),
            isAdminEmail(email) ? ["SWETARK"] : logins,
          )
        : { ok: true, status: 200 };
      await wait;
      if (result.status === 429)
        console.warn("Password reset email held by the sending limit");
      return reply(null, result.ok || result.status === 429 ? 200 : 503);
    } catch {
      return reply(null, 503);
    }
  }
  if (body?.action === "verifyEmail") {
    const reset = hosted && body.purpose === "reset";
    if (!reset && !hosted && signupMode() !== "verified")
      return reply(null, 403);
    if (
      typeof body.tokenHash !== "string" ||
      !/^[a-zA-Z0-9_-]{32,128}$/.test(body.tokenHash)
    )
      return reply(null, 401);
    if (await limited("email-links", 60)) return reply(null, 429);
    try {
      const email = await redeemLink(body.tokenHash);
      if (!email) return reply(null, 401);
      if (!reset) {
        if (await confirmMember(email)) return reply({ email, member: true });
        if (signupMode() !== "verified") return reply(null, 403);
      }
      return setProof(
        req,
        reply({
          email,
          logins: reset ? loginsFor(await load(), email) : undefined,
        }),
        email,
      );
    } catch {
      return reply(null, 503);
    }
  }
  if (
    typeof body?.password !== "string" ||
    !body.password ||
    body.password.length > 256
  )
    return reply(null, 400);
  const password: string = body.password;
  if (
    body.action !== undefined &&
    ![
      "createClient",
      "recover",
      "changePassword",
      "recoveryCode",
      "resetPassword",
    ].includes(body.action)
  )
    return reply(null, 400);
  if (body.action === "resetPassword") {
    const email = hosted ? verifiedEmail(req) : "";
    const id = String(body.loginId || "").toUpperCase();
    if (!email) return reply(null, 401);
    if (password.trim().length < 10 || password.toUpperCase().includes(id))
      return reply(null, 400);
    if (await limited("reset-password:" + email.toLowerCase(), 8))
      return reply(null, 429);
    const hash = await hashed(password);
    const state = await load();
    if (!id || !loginsFor(state, email).includes(id)) return reply(null, 401);
    const account = isAdminEmail(email) ? "Admin" : "Client";
    state.users[id] = {
      ...state.users[id],
      account,
      hash,
      email: state.users[id]?.member ? undefined : email,
      confirmed: state.users[id]?.member ? email : undefined,
      recovery: undefined,
      temporary: undefined,
    };
    const client = { loginId: id, account } as const;
    const identity = { ...client, superAdmin: false };
    log(
      state,
      identity,
      "Password reset by email · " + id,
      organisation(state, identity),
      "",
    );
    await persist(state);
    await revoke(id);
    return setProof(req, reply(client), "");
  }
  if (body.action === "createClient") {
    if (password.trim().length < 10) return reply(null, 400);
    const email = normalizeEmail(body.email);
    if (!email) return reply({ error: emailError }, 422);
    const mode = signupMode();
    if (mode === "closed") return reply(null, 403);
    if (
      mode === "verified" &&
      verifiedEmail(req).toLowerCase() !== email.toLowerCase()
    )
      return reply(null, 401);
    if (await limited(hosted ? "signup:" + email.toLowerCase() : "signup", 8))
      return reply(null, 429);
    const account = "Client";
    const code = randomBytes(18).toString("base64url");
    const hash = await hashed(password),
      // Hosted clients reset by email, so they never receive a code.
      recovery = hosted ? undefined : await hashed(code);
    const state = await load(),
      loginId = issue(state);
    if (mode === "verified" && emailTaken(state, email))
      return reply(null, 409);
    state.users[loginId] = { account, hash, recovery, email };
    await persist(state);
    const response = await openSession(
      req,
      state,
      { account, loginId, superAdmin: false },
      hosted ? undefined : code,
    );
    return setProof(req, response, "");
  }
  if (
    typeof body.loginId !== "string" ||
    !body.loginId.trim() ||
    body.loginId.length > 254
  )
    return reply(null, 400);
  const before = await load();
  // Clients sign in with their email. Saved sessions still use the Client ID.
  const email = body.action ? "" : normalizeEmail(body.loginId);
  const choices = email ? loginsFor(before, email) : [];
  let loginId = choices[0] || body.loginId.trim().toUpperCase();
  let record = lookup(before, loginId);
  if (
    hosted &&
    !body.action &&
    !email &&
    ((adminByEmail() && loginId === adminLogin()) ||
      clientLogins(before).some((c) => c.id === loginId && c.email))
  )
    record = undefined;
  const key = record ? "login:" + (email.toLowerCase() || loginId) : "unknown";
  if (await limited(key, record ? 8 : 30)) return reply(null, 429);
  // One person can own a company and also belong to another team.
  for (const id of choices.slice(1)) {
    if (await matches(password, record?.hash)) break;
    loginId = id;
    record = lookup(before, id);
  }
  if (
    hosted &&
    (record?.account === "Client" || adminByEmail()) &&
    ["recover", "recoveryCode"].includes(body.action)
  )
    return reply(null, 401);
  if (body.action === "recover") {
    if (
      password.trim().length < 10 ||
      password.toUpperCase().includes(loginId) ||
      typeof body.code !== "string"
    )
      return reply(null, 400);
    const recovery = before.users[loginId]?.recovery;
    if (!(await matches(body.code.trim(), recovery)) || !record || !recovery)
      return reply(null, 401);
    const hash = await hashed(password);
    const state = await load(),
      u = state.users[loginId];
    if (u?.recovery !== recovery) return reply(null, 401);
    u.hash = hash;
    delete u.recovery;
    delete u.temporary;
    await persist(state);
    await revoke(loginId);
    return reply({ account: record.account });
  }
  if (!(await matches(password, record?.hash)) || !record)
    return reply(null, 401);
  let state = await load();
  const identity = {
    loginId,
    account: record.account,
    superAdmin: record.superAdmin,
  };
  if (lookup(state, loginId)?.hash !== record.hash || !valid(state, identity))
    return reply(null, 401);
  if (body.action === "changePassword") {
    const next = body.next;
    if (
      typeof next !== "string" ||
      next.trim().length < 10 ||
      next.length > 256 ||
      next === password ||
      next.toUpperCase().includes(loginId)
    )
      return reply(null, 400);
    const hash = await hashed(next),
      latest = await load();
    if (
      (await current(req, latest))?.loginId !== loginId ||
      lookup(latest, loginId)?.hash !== record.hash
    )
      return reply(null, 401);
    latest.users[loginId] = {
      ...latest.users[loginId],
      hash,
      account: record.account,
      recovery: undefined,
      temporary: undefined,
    };
    await persist(latest);
    await revoke(loginId);
    attempts.delete(key);
    return openSession(req, latest, identity);
  }
  if (body.action === "recoveryCode") {
    const code = randomBytes(18).toString("base64url"),
      recovery = await hashed(code);
    const latest = await load();
    if (
      !record.hash ||
      (await current(req, latest))?.loginId !== loginId ||
      lookup(latest, loginId)?.hash !== record.hash
    )
      return reply(null, 401);
    latest.users[loginId] = {
      ...latest.users[loginId],
      hash: record.hash,
      account: record.account,
      recovery,
    };
    await persist(latest);
    attempts.delete(key);
    return reply({ code });
  }
  if (
    password.toUpperCase().includes(loginId) &&
    !["localhost", "127.0.0.1", "[::1]"].includes(req.nextUrl.hostname)
  )
    return reply(null, 401);
  // One sign-in form serves everyone. The credentials decide which dashboard opens.
  attempts.delete(key);
  const waiting = hosted ? unconfirmed(state, loginId) : "";
  if (waiting) {
    // The password is right, but nobody has proved they own this mailbox yet.
    let sent: "sent" | "recent" | "failed" = "recent";
    if (
      !(await limited("confirm:" + waiting.toLowerCase(), 2)) &&
      !(await limited("verify", 30))
    )
      try {
        const result = await sendLink(waiting);
        sent = result.ok ? "sent" : result.status === 429 ? "recent" : "failed";
      } catch {
        sent = "failed";
      }
    return reply({ confirm: waiting, sent }, 403);
  }
  if (hosted && email && !state.users[loginId]?.email) {
    // Fix the first owner's login email, so a later profile edit cannot move it.
    try {
      ownerEmail(state, organisation(state, identity));
      if (state.users[loginId]?.email) await persist(state);
    } catch {
      state = await load();
    }
  }
  return openSession(req, state, identity);
}
export async function PUT(req: NextRequest) {
  requireBackend();
  if (!mutateAllowed(req)) return reply(null, 403);
  if (Number(req.headers.get("content-length")) > 500000)
    return reply(null, 413);
  const body = await req.json().catch(() => null);
  if (!body) return reply(null, 400);
  try {
    const state = await load(),
      s = await current(req, state);
    if (
      !s &&
      !(
        body.rows?.length === 1 &&
        body.rows[0].kind === "Enquiry" &&
        !body.rows[0].id
      )
    )
      return reply(null, 401);
    if (s && s.loginId !== body.loginId) return reply(null, 401);
    if (body.action === "markRead") {
      if (!s || s.account === "Admin") return reply(null, 403);
      if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > 100)
        return reply(null, 400);
      const visible = scope(state, s)
        .rows.filter(
          (r) =>
            r.kind === "Activity" &&
            r.Actor !== s.account + " \u00b7 " + s.loginId,
        )
        .slice(0, 100);
      const ids = new Set(visible.map((r) => r.id));
      if (
        !body.ids.every((id: unknown) => typeof id === "string" && ids.has(id))
      )
        return reply(null, 400);
      const read = new Set([
        ...(state.readActivity?.[s.loginId] ?? []),
        ...body.ids,
      ]);
      (state.readActivity ??= {})[s.loginId] = [...ids].filter((id) =>
        read.has(id),
      );
      await persist(state);
    } else if (body.action === "registration") {
      if (!s) return reply(null, 401);
      await saveRegistration(
        state,
        s,
        body.rev,
        body.registration,
        body.finish === true,
      );
    } else if (body.action === "reset") {
      if (!s?.superAdmin || body.rev !== state.rev) return reply(null, 403);
      if (hosted)
        return reply(
          { error: "Reset is disabled on the hosted workspace." },
          403,
        );
      const history = state.db.rows.filter((r) => r.kind === "Activity");
      state.db = seed();
      delete state.verifiedEmails;
      delete state.readActivity;
      state.registrations = {};
      state.db.rows.push(
        ...history
          .filter((x) => !state.db.rows.some((r) => r.id === x.id))
          .map((x) => ({ ...x, org: "" })),
      );
      log(state, s, "Workspace reset", "", "");
      await persist(state);
    } else if (body.action === "provision") {
      if (!s || isTeamMember(state, s) || (await limited("provision", 8)))
        return reply(null, 403);
      const password = randomBytes(16).toString("base64url"),
        hash = await hashed(password);
      const latest = await load(),
        org = organisation(latest, s);
      const company = latest.db.rows.find(
        (r) => r.kind === "Organisation" && r.id === org,
      );
      const member = latest.db.rows.find(
        (r) => r.id === body.member && r.kind === "Member" && r.org === org,
      );
      const staff = s.superAdmin && body.member === "staff";
      if (
        !(await current(req, latest)) ||
        latest.rev !== body.rev ||
        (!staff &&
          (!member ||
            member.Login ||
            !company ||
            ["Suspended", "Expired"].includes(company.Membership) ||
            member.status !== "Active"))
      )
        return reply(null, 403);
      const email = normalizeEmail(member?.Email);
      if (hosted && !staff) {
        if (!email)
          return reply(
            { error: "Add a valid email for this member first." },
            422,
          );
        if (emailTaken(latest, email))
          return reply(
            {
              error:
                "This email already has a login. Use a different email for this member.",
            },
            409,
          );
      }
      const account = staff ? "Admin" : "Client";
      const loginId = staff
        ? "STAFF-" + randomBytes(8).toString("hex").toUpperCase()
        : issue(latest);
      if (!staff) ownerEmail(latest, org);
      latest.users[loginId] = {
        account,
        hash,
        org,
        member: staff ? undefined : member?.id,
      };
      if (!staff && member) member.Login = loginId;
      log(
        latest,
        s,
        account + " access issued · " + loginId,
        org,
        member?.id || "",
      );
      await persist(latest);
      return reply({
        grant: view(latest, s),
        issued: {
          loginId,
          password,
          account,
          email: hosted && !staff ? email : undefined,
        },
      });
    } else if (body.action === "resetClient") {
      if (s?.account !== "Admin" || typeof body.target !== "string")
        return reply(null, 403);
      if (await limited("reset:" + s.loginId, 8))
        return reply({ error: "Too many resets. Try again in a minute." }, 429);
      const password = randomBytes(12).toString("base64url"),
        hash = await hashed(password);
      const latest = await load();
      const target = clientLogins(latest).find((c) => c.id === body.target);
      if (!(await current(req, latest)) || !target?.active)
        return reply(null, 403);
      if (latest.rev !== body.rev)
        return reply(
          { error: "Newer changes were saved. Check the page and try again." },
          409,
        );
      latest.users[target.id] = {
        ...latest.users[target.id],
        account: "Client",
        hash,
        recovery: undefined,
        temporary: true,
      };
      log(latest, s, "Password reset · " + target.id, target.org, "");
      await persist(latest);
      await revoke(target.id);
      return reply({
        grant: view(latest, s),
        issued: {
          loginId: target.id,
          password,
          account: "Client",
          email: hosted ? target.email : undefined,
        },
      });
    } else if (body.action === "memberPassword") {
      // Owners and team leads set a password for a login in their own company.
      const password = body.password;
      if (
        s?.account !== "Client" ||
        isTeamMember(state, s) ||
        typeof password !== "string" ||
        password.length > 256
      )
        return reply(null, 403);
      if (await limited("member-password:" + s.loginId, 8))
        return reply(
          { error: "Too many changes. Try again in a minute." },
          429,
        );
      const hash = await hashed(password);
      const latest = await load(),
        org = organisation(latest, s);
      const member = latest.db.rows.find(
        (r) => r.id === body.member && r.kind === "Member" && r.org === org,
      );
      const target = clientLogins(latest).find(
        (c) => c.id === member?.Login && c.org === org && c.active,
      );
      if (
        !org ||
        !(await current(req, latest)) ||
        isTeamMember(latest, s) ||
        !member ||
        !target ||
        target.id === s.loginId ||
        latest.users[target.id]?.member !== member.id
      )
        return reply(null, 403);
      if (
        password.trim().length < 10 ||
        password.toUpperCase().includes(target.id)
      )
        return reply(
          { error: "Use at least 10 characters and leave the Client ID out." },
          422,
        );
      if (latest.rev !== body.rev)
        return reply(
          { error: "Newer changes were saved. Check the page and try again." },
          409,
        );
      latest.users[target.id] = {
        ...latest.users[target.id],
        account: "Client",
        hash,
        recovery: undefined,
        temporary: true,
      };
      log(latest, s, "Team password changed · " + member.name, org, member.id);
      await persist(latest);
      await revoke(target.id);
      return reply({ grant: view(latest, s) });
    } else if (body.action === "toggleStaff") {
      const u = state.users[body.target];
      if (
        !s?.superAdmin ||
        !u ||
        u.account !== "Admin" ||
        !body.target.startsWith("STAFF-")
      )
        return reply(null, 403);
      u.disabled = !u.disabled;
      await revoke(body.target);
      log(
        state,
        s,
        (u.disabled ? "Disabled " : "Enabled ") + body.target,
        "",
        "",
      );
      await persist(state);
    } else {
      const asked =
        body.rows?.[0]?.kind === "Enquiry" && !body.rows[0].id
          ? body.rows[0]
          : undefined;
      if (
        asked &&
        (await limited(s ? "enquiry:" + s.loginId : "enquiry", s ? 4 : 8))
      )
        return reply(
          { error: "Please wait a minute before sending another question." },
          429,
        );
      if (asked && s?.account === "Client") {
        // Answer the signed-in person, whatever the request says.
        const who = profileOf(state, s);
        asked.name = who.name + " (" + who.company + ")";
        asked.Email = who.email;
      }
      await save(state, s, body.rows, body.rev);
      if (asked)
        emailEnquiry(
          {
            name: asked.name,
            email: normalizeEmail(asked.Email),
            text: asked.Notes,
          },
          "https://" + req.headers.get("host"),
        );
    }
    return reply({ grant: view(state, s) });
  } catch (error) {
    if (error instanceof InputError)
      return reply({ error: error.message }, 409);
    return reply(
      { error: "Could not save the change. Please try again." },
      500,
    );
  }
}
export async function DELETE(req: NextRequest) {
  requireBackend();
  if (!mutateAllowed(req)) return reply(null, 403);
  if (hosted) await gateway("close", { digest: digest(token(req)) });
  else sessions.delete(token(req));
  return setProof(req, setToken(req, reply(null), ""), "");
}
