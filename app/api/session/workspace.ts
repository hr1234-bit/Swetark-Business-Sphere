import { createHash } from "node:crypto";
import { hosted, gateway, requireBackend } from "./hosted";
import { normalizeEmail, emailError } from "../../email";
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import {
  chairFields,
  chairModels,
  departmentFields,
  memberFields,
  memberOptions,
  profile as profileFields,
  questions,
  steps,
  type Registration,
} from "../../registration-data";
import {
  DB,
  Row,
  seed,
  stages,
  training,
  types,
  active,
  foundationId,
} from "../../model";

export const directory =
  process.env.SPHERE_CLIENT_DIR || join(process.cwd(), ".sphere-clients");
const file = join(directory, "workspace.json");
export type Identity = {
  loginId: string;
  account: "Admin" | "Client";
  superAdmin: boolean;
};
export type Credential = {
  hash: string;
  email?: string;
  gmail?: string; // Accounts created before provider-independent signup.
  account: Identity["account"];
  org?: string;
  member?: string;
  recovery?: string;
  confirmed?: string; // The address a team member proved with an email link.
  temporary?: boolean; // Set by an admin reset until the client changes it.
  disabled?: boolean;
};
export type State = {
  db: DB;
  users: Record<string, Credential>;
  rev: number;
  readActivity?: Record<string, string[]>;
  verifiedEmails?: Record<string, string>;
  registrations?: Record<string, Registration>;
};
export class InputError extends Error {}
function check(
  condition: unknown,
  message = "This action is unavailable for your account.",
): asserts condition {
  if (!condition) throw new InputError(message);
}
export async function load(): Promise<State> {
  requireBackend();
  if (hosted) {
    const state = await gateway<State | null>("read");
    if (state) return state;
    return { db: scope({ db: seed(), users: {}, rev: 0 }), users: {}, rev: 0 };
  }
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return { db: seed(), users: {}, rev: 0 };
  }
}
export async function persist(state: State) {
  if (hosted) {
    state.rev++;
    check(
      await gateway<boolean>("commit", state),
      "The workspace changed. Refresh and try again.",
    );
    return;
  }
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  state.rev++;
  const temp = file + ".tmp";
  writeFileSync(temp, JSON.stringify(state), { mode: 0o600 });
  renameSync(temp, file);
}
export function organisation(state: State, s: Identity) {
  if (s.account === "Admin") return "";
  const user = state.users[s.loginId];
  if (user?.org) return user.org;
  const registered = state.db.clientOrgs?.[s.loginId];
  if (registered) return registered;
  if (process.env.SPHERE_CLIENT_ID?.trim().toUpperCase() === s.loginId)
    return state.db.org;
  return "";
}
export function isTeamMember(state: State, s: Identity) {
  const user = state.users[s.loginId];
  if (!user?.member || s.account !== "Client") return false;
  return !state.db.rows.some(
    (r) =>
      r.kind === "Member" &&
      r.id === user.member &&
      r.org === user.org &&
      r.status === "Active" &&
      r.Role === "Team lead",
  );
}
export function valid(state: State, s: Identity) {
  if (s.account !== "Admin" && s.account !== "Client") return false;
  const u = state.users[s.loginId];
  return (
    !u?.disabled &&
    (!u?.member ||
      state.db.rows.some(
        (r) =>
          r.kind === "Member" &&
          r.org === u.org &&
          r.id === u.member &&
          r.status === "Active",
      ))
  );
}
// Team logins stay closed until the member opens a link sent to their saved
// email. Changing that email asks for a new confirmation.
export function unconfirmed(state: State, id: string) {
  const user = state.users[id];
  if (!user?.member || user.account !== "Client") return "";
  const email =
    state.db.rows.find((r) => r.kind === "Member" && r.id === user.member)
      ?.Email || "";
  return user.confirmed?.toLowerCase() === email.toLowerCase() ? "" : email;
}
export function profileOf(state: State, s: Identity) {
  const user = state.users[s.loginId];
  const login = clientLogins(state).find((c) => c.id === s.loginId);
  if (s.account === "Admin")
    return {
      name: "Swetark admin",
      role: s.superAdmin ? "Super administrator" : "Administrator",
      company: "Swetark",
      email: user?.email || "",
    };
  const org = state.db.rows.find(
    (r) => r.kind === "Organisation" && r.id === login?.org,
  );
  const member = state.db.rows.find(
    (r) => r.kind === "Member" && r.id === user?.member,
  );
  const email = login?.email || "";
  return {
    name: member?.name || org?.Contact || email || s.loginId,
    role: member ? member.Role : "Owner",
    company: org?.name || "Not registered yet",
    email,
  };
}
// Client logins an admin may help. Never includes admin accounts or secrets.
export function clientLogins(state: State) {
  const ids = new Set(
    Object.keys(state.users).filter(
      (id) => state.users[id].account === "Client",
    ),
  );
  const first = process.env.SPHERE_CLIENT_ID?.trim().toUpperCase();
  if (first) ids.add(first);
  return [...ids].map((id) => {
    const user = state.users[id];
    const identity = {
      loginId: id,
      account: "Client" as const,
      superAdmin: false,
    };
    const member = state.db.rows.find(
      (r) => r.kind === "Member" && r.id === user?.member,
    );
    const org = organisation(state, identity);
    // The first client login predates email signup. Its registered business
    // email is used only until the owner issues team logins, because team
    // leads can edit the profile. ownerEmail() then fixes the address.
    const registered = Object.values(state.users).some(
      (u) => u.member && u.org === org,
    )
      ? ""
      : state.db.rows.find((r) => r.kind === "Organisation" && r.id === org)
          ?.Email || "";
    return {
      id,
      org,
      name: user?.member ? member?.name || "Team member" : "Owner",
      email: user?.member
        ? member?.Email || ""
        : user?.email || user?.gmail || registered,
      active: valid(state, identity),
    };
  });
}
export function ownerEmail(state: State, org: string) {
  for (const login of clientLogins(state))
    if (login.org === org && login.name === "Owner" && login.email)
      state.users[login.id] = {
        ...(state.users[login.id] ?? { account: "Client", hash: "" }),
        email: login.email,
      };
}
// The hosted administrator is one mailbox, stored as a digest because this
// repository is public. The original Admin ID and password then stop working,
// and only a link sent to that mailbox can set a new password.
export const adminByEmail = () => !!process.env.SPHERE_ADMIN_EMAIL_SHA256;
export const adminLogin = () =>
  process.env.SPHERE_ADMIN_ID?.trim().toUpperCase() || "";
export function isAdminEmail(email?: string) {
  return (
    adminByEmail() &&
    !!email &&
    createHash("sha256").update(email.trim().toLowerCase()).digest("hex") ===
      process.env.SPHERE_ADMIN_EMAIL_SHA256
  );
}
export function emailTaken(state: State, email: string) {
  return (
    isAdminEmail(email) ||
    clientLogins(state).some(
      (c) => c.email.toLowerCase() === email.toLowerCase(),
    )
  );
}
export function loginsFor(state: State, email: string) {
  if (isAdminEmail(email)) return [adminLogin()];
  return clientLogins(state)
    .filter((c) => c.active && c.email.toLowerCase() === email.toLowerCase())
    .map((c) => c.id)
    .slice(0, 10);
}
const catalog = ["Plan", "Template", "Function", "Challenge", "Offering"];
export function scope(state: State, s?: Identity): DB {
  const rows = state.db.rows,
    org = s ? organisation(state, s) : "";
  const staff = s?.account === "Admin";
  const restricted = s && isTeamMember(state, s);
  const visible = rows.filter((r) => {
    if (catalog.includes(r.kind)) return true;
    if (!s) return false;
    if (
      r.kind === "Activity" &&
      staff &&
      rows.some((a) => a.id === r.link && a.status === "Draft")
    )
      return false;
    if (staff)
      return (
        (s.superAdmin || !["Integration", "Control"].includes(r.kind)) &&
        !(["Health", "Requirement"].includes(r.kind) && r.status === "Draft")
      );
    if (
      !org ||
      r.org !== org ||
      ["Candidate", "Enquiry", "Control", "Integration"].includes(r.kind)
    )
      return false;
    if (r.kind === "Recommendation")
      return rows.some(
        (c) =>
          c.kind === "Candidate" && c.id === r.candidate && c.Consent === "Yes",
      );
    if (restricted && r.kind === "Member") return false;
    return true;
  });
  return { org, rows: visible };
}
export function log(
  state: State,
  s: Identity | undefined,
  name: string,
  org: string,
  link: string,
) {
  state.db.rows.unshift({
    kind: "Activity",
    id: "LOG-" + randomUUID(),
    name,
    org,
    link,
    Actor: s ? s.account + " · " + s.loginId : "Visitor",
    When: new Date().toISOString(),
  });
}
const recordNames: Record<string, string> = {
  KYO: "Know Your Business answers",
  Health: "Monthly report",
  SWOT: "SWOT finding",
  Member: "Team member",
  Task: "Chair task",
  Offering: "Service",
  Challenge: "Pain point",
  Function: "Catalogue department",
  Template: "Catalogue chair",
};
const newId = (prefix: string) =>
  prefix + "-" + randomUUID().slice(0, 12).toUpperCase();
const editable = [
  "KYO",
  "Chair",
  "Department",
  "Health",
  "SWOT",
  "Task",
  "Preference",
  "Member",
];
const central = ["Candidate", ...catalog, "Integration", "Control"];
const openRec = (x: Row) => ["Recommended", "Shortlisted"].includes(x.status);
function refreshDemand(rows: Row[], id: string) {
  const r = rows.find((x) => x.kind === "Requirement" && x.id === id);
  if (!r || ![3, 4, 5].includes(stages.indexOf(r.status))) return;
  const linked = rows.filter((x) => x.link === id);
  const recs = linked.filter((x) => x.kind === "Recommendation" && openRec(x));
  const taken = linked.filter(
    (x) => x.kind === "Engagement" && x.status !== "Cancelled",
  ).length;
  if (taken >= +r.Quantity) {
    r.status = "Approved";
    for (const rec of recs) rec.status = "Closed";
  } else
    r.status = recs.some((x) => x.status === "Shortlisted")
      ? "Organisation selection"
      : recs.length
        ? "Recommendations available"
        : "Matching";
}
function formValues(input: unknown): Row {
  check(!!input && typeof input === "object" && !Array.isArray(input));
  const out: Row = {};
  for (const [k, v] of Object.entries(input)) {
    check(
      typeof v === "string" &&
        v.length <= 3000 &&
        k.length < 128 &&
        !["__proto__", "constructor", "prototype", "password", "hash"].includes(
          k,
        ),
    );
    out[k] = v.trim();
  }
  return out;
}
function row(input: unknown): Row {
  const out = formValues(input);
  check(out.kind && (!out.id || /^[A-Za-z0-9_-]{1,100}$/.test(out.id)));
  return out;
}
function registrationRow(raw: unknown, fields: string) {
  const input = formValues(raw);
  const result: Row = {};
  for (const spec of fields.split("|")) {
    const key = spec.replace(/^\*/, "").split(":")[0];
    if (spec.startsWith("*"))
      check(input[key], "Complete all required fields.");
    if (input[key]) result[key] = input[key];
  }
  return result;
}

function registrationList(raw: unknown, fields: string) {
  check(Array.isArray(raw) && raw.length <= 300);
  const entries = raw.map((item) => registrationRow(item, fields));
  check(
    new Set(entries.map((item) => item.name.toLowerCase())).size ===
      entries.length,
    "Use a different name for each entry.",
  );
  return entries;
}

// Incomplete registrations are private to the owner. Publish all linked
// records together only after a plan has been selected and confirmed.
export async function saveRegistration(
  state: State,
  s: Identity,
  rev: number,
  raw: Partial<Registration>,
  finish: boolean,
) {
  check(
    s.account !== "Admin" && !organisation(state, s) && valid(state, s) && raw,
  );
  check(
    state.rev === rev,
    "Your workspace changed. Review your entries and try again.",
  );
  const previous = state.registrations?.[s.loginId];
  const step = raw.step;
  check(
    typeof step === "number" &&
      Number.isInteger(step) &&
      step >= 0 &&
      step < steps.length &&
      step <= (previous?.step ?? 0) + 1,
  );
  const profile = registrationRow(raw.profile, profileFields + "|*Acceptance");
  check(
    profile.Acceptance === "I accept the terms and privacy notice",
    "Please accept the terms and privacy notice.",
  );
  check(
    /^\+?[0-9]{7,15}$/.test(profile.Mobile.replace(/ /g, "")),
    "Enter a valid mobile number.",
  );
  profile.Email = normalizeEmail(profile.Email);
  check(profile.Email, emailError);
  const departments = registrationList(raw.departments, departmentFields);
  const chairs = registrationList(raw.chairs, chairFields);
  for (const chair of chairs) {
    check(
      chairModels.includes(chair.Model) &&
        departments.some((d) => d.name === chair.Department),
      "Choose a department and model for each chair.",
    );
  }
  const team = registrationList(raw.team, memberFields);
  check(
    new Set(team.map((person) => person.Email.toLowerCase())).size ===
      team.length,
    "Use a different email address for each team member.",
  );
  for (const person of team) {
    check(
      memberOptions.Role.includes(person.Role) &&
        memberOptions.status.includes(person.status) &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.Email),
      "Check the team email, role and access.",
    );
  }
  const answers: Row = {};
  const supplied = formValues(raw.answers);
  for (const section of questions)
    for (const question of section.slice(1)) {
      const [key, ...options] = question.split("/");
      const value = supplied[key];
      if (!value) continue;
      if (key === "Challenges") {
        check(
          value
            .split("|")
            .every((name) =>
              state.db.rows.some(
                (r) => r.kind === "Challenge" && r.name === name,
              ),
            ),
          "Review the selected challenges.",
        );
      } else if (key === "Target region" && supplied["New markets?"] !== "Yes")
        continue;
      else check(options.includes(value), "Check your business answers.");
      answers[key] = value;
    }
  if (answers["New markets?"] === "No") answers["Target region"] = "N/A";
  const planId = typeof raw.planId === "string" ? raw.planId : "";
  const returnId =
    typeof raw.returnId === "string" && /^[\w-]{1,100}$/.test(raw.returnId)
      ? raw.returnId
      : "";
  const setup = {
    step,
    profile,
    answers,
    departments,
    chairs,
    team,
    planId,
    returnId,
  };
  if (!finish) {
    (state.registrations ??= {})[s.loginId] = setup;
    await persist(state);
    return;
  }
  check(
    previous?.step === steps.length - 1 && step === previous.step,
    "Complete the registration steps first.",
  );
  await save(state, s, [{ ...profile, kind: "Organisation" }], rev, setup);
}

export async function save(
  state: State,
  s: Identity | undefined,
  raw: unknown,
  rev: number,
  setup?: Registration,
) {
  check(Array.isArray(raw) && raw.length > 0 && raw.length <= 300);
  const data: Row[] = raw.map(row);
  const x = data[0],
    kind = x.kind;
  const rows = state.db.rows;
  const staff = s?.account === "Admin";
  const org = s ? organisation(state, s) : "";
  const company = rows.find((r) => r.id === org && r.kind === "Organisation");
  const byId = (id: string) => rows.find((r) => r.id === id);
  const old = byId(x.id);
  const changes: Row[] = [];
  const invalidate = new Set<string>();
  let label =
    kind === "Service"
      ? old
        ? "Service request updated"
        : "Service request sent"
      : (recordNames[kind] || kind) + (staff && old ? " updated" : " saved");
  const put = (record: Row) => {
    if (!record.id) record.id = newId(record.kind.slice(0, 3).toUpperCase());
    changes.push(record);
  };
  const getReq = (id: string) => {
    const r = byId(id);
    check(
      r?.kind === "Requirement" && (staff || r.org === org) && active(r),
      "This vacancy is no longer open.",
    );
    return r;
  };
  const room = (r: Row) =>
    +r.Quantity -
    rows.filter(
      (e) =>
        e.kind === "Engagement" && e.link === r.id && e.status !== "Cancelled",
    ).length;
  const eligible = (id: string) =>
    rows.some(
      (c) =>
        c.id === id &&
        c.kind === "Candidate" &&
        c.Availability === "Available" &&
        c.Consent === "Yes",
    );
  const place = (r: Row, professional: string) => {
    check(room(r) > 0 && professional, "All positions are filled.");
    put({
      kind: "Engagement",
      name: r.name,
      org: r.org,
      link: r.id,
      Professional: professional,
      Chair: r.Chair || "",
      status: "Approved",
    });
    invalidate.add(r.id);
  };
  if (kind === "Enquiry" && !x.id) {
    check(x.name && x.Notes, "Enter your name and question.");
    x.Email = normalizeEmail(x.Email);
    check(x.Email, emailError);
    put({
      kind,
      name: x.name,
      Email: x.Email,
      Notes: x.Notes,
      org: "",
      status: "New",
    });
  } else {
    check(s && valid(state, s));
    check(
      rev === state.rev,
      "Newer changes were saved. Review the refreshed page and try again.",
    );
    check(!old || (old.kind === kind && (staff || old.org === org)));
    check(
      !x.id || old || ["Organisation", "Requirement", "KYO"].includes(kind),
    );
    check(staff || !!company || kind === "Organisation");
    if (!staff && ["Suspended", "Expired"].includes(company?.Membership || ""))
      check(
        false,
        "Your membership is inactive. Please contact Swetark to restore access.",
      );
    if (isTeamMember(state, s))
      check(
        !["Member", "Organisation", "KYO", "Department", "Chair"].includes(
          kind,
        ),
        "Only the owner or a team lead can change organisation details.",
      );
    x.org = old?.org ?? org;
    if (kind === "Organisation") {
      if (staff) {
        check(old);
        check(
          ["Pending", "Verified", "Needs changes"].includes(x.status) &&
            ["Pending", "Active", "Suspended", "Expired"].includes(
              x.Membership,
            ),
        );
        check(rows.some((p) => p.kind === "Plan" && p.name === x.Plan));
        put({
          ...old,
          status: x.status,
          Remarks: x.Remarks || "",
          Plan: x.Plan,
          Membership: x.Membership,
          Renewal: x.Renewal || "",
        });
        label =
          "Organisation updated · " +
          x.name +
          " · " +
          x.status +
          " · " +
          x.Membership;
      } else {
        check(
          [
            "name",
            "Country",
            "State",
            "City",
            "Industry",
            "Type",
            "Activity",
            "Size",
            "Contact",
            "Designation",
            "Email",
            "Mobile",
          ].every((k) => !!x[k]),
          "Complete your organisation details.",
        );
        check(
          /^\+?[0-9]{7,15}$/.test(x.Mobile.replace(/ /g, "")),
          "Enter 7 to 15 digits, with an optional leading +.",
        );
        x.Email = normalizeEmail(x.Email);
        check(x.Email, emailError);
        if (!old) {
          check(setup, "Complete organisation registration first.");
          check(
            !org && x.Acceptance === "I accept the terms and privacy notice",
            "Your profile is already registered, or terms were not accepted.",
          );
          x.id = newId("ORG");
          x.org = x.id;
          state.db.clientOrgs = { ...state.db.clientOrgs, [s.loginId]: x.id };
        } else check(x.id === org);
        const profile: Row = {
          id: x.id,
          org: x.id,
          kind,
          status: "Pending",
          Plan: old?.Plan || byId(foundationId)?.name || "Foundation",
          Membership: old?.Membership || "Pending",
          Renewal: old?.Renewal || "",
          Remarks: old?.Remarks || "",
        };
        for (const key of [
          "name",
          "Country",
          "State",
          "City",
          "Industry",
          "Type",
          "Activity",
          "Website",
          "Size",
          "Contact",
          "Designation",
          "Email",
          "Mobile",
          "Acceptance",
        ])
          profile[key] = x[key] || "";
        if (old && old.Email !== x.Email) delete state.verifiedEmails?.[x.id];
        if (
          hosted &&
          !old &&
          state.users[s.loginId]?.email?.toLowerCase() === x.Email.toLowerCase()
        )
          (state.verifiedEmails ??= {})[x.id] = x.Email;
        put(profile);
        if (!old && setup) {
          const plan = byId(setup.planId);
          check(plan?.kind === "Plan", "Select an available membership plan.");
          profile.Plan = plan.name;
          if (Object.keys(setup.answers).length)
            put({
              ...setup.answers,
              kind: "KYO",
              org: x.id,
              name: "Know Your Organisation",
              Section: "0",
            });
          for (const d of setup.departments)
            put({ ...d, kind: "Department", org: x.id });
          for (const c of setup.chairs) put({ ...c, kind: "Chair", org: x.id });
          for (const m of setup.team)
            put({ ...m, kind: "Member", org: x.id, Login: "" });
          delete state.registrations?.[s.loginId];
        }
        label = old ? "Profile sent for review" : "Organisation registered";
      }
    } else if (kind === "Requirement") {
      if (!old || old.status === "Draft") {
        check(!staff && ["Submitted", "Draft"].includes(x.status) && x.name);
        if (x.status === "Submitted")
          check(
            types.includes(x.Type) &&
              x.Department &&
              x.Skills &&
              x.Location &&
              Number.isInteger(+x.Quantity) &&
              +x.Quantity >= 1 &&
              +x.Quantity <= 10000 &&
              (x.Type !== "Seasonal" || x.Peak),
            "Check the role, location, skills and required headcount.",
          );
        if (x.Chair)
          check(byId(x.Chair)?.org === org && byId(x.Chair)?.kind === "Chair");
        put(x);
      } else if (x.status === (staff ? "Cancelled" : "Withdrawn")) {
        check(active(old));
        put({ ...old, status: x.status });
        for (const a of rows.filter(
          (t) =>
            t.link === old.id &&
            ["Recommendation", "Referral", "Engagement"].includes(t.kind) &&
            active(t),
        ))
          put({ ...a, status: x.status });
      } else {
        check(staff);
        if (data[1]?.kind === "Recommendation") {
          const rec = data[1],
            candidate = byId(rec.candidate);
          check(
            [3, 4, 5].includes(stages.indexOf(old.status)) &&
              room(old) > 0 &&
              eligible(rec.candidate) &&
              candidate &&
              rec.Notes,
          );
          const prior = rows.find(
            (a) =>
              a.kind === "Recommendation" &&
              a.link === old.id &&
              a.candidate === candidate.id,
          );
          check(!prior || prior.status === "Unavailable");
          put({
            ...rec,
            id: prior?.id || newId("REC"),
            link: old.id,
            org: old.org,
            name: candidate.name,
            status: "Recommended",
          });
          invalidate.add(old.id);
          label = "Candidate recommended";
        } else {
          const n = stages.indexOf(old.status);
          check([1, 2, 8].includes(n) && x.status === stages[n + 1]);
          put({ ...old, status: x.status });
        }
      }
      if (!invalidate.size)
        label =
          x.status === "Draft" ? "Draft saved" : x.name + " · " + x.status;
    } else if (kind === "Recommendation") {
      check(!staff && old && openRec(old) && eligible(old.candidate));
      const r = getReq(old.link);
      check(
        room(r) > 0 &&
          (x.status === "Rejected" ||
            (old.status === "Recommended" && x.status === "Shortlisted") ||
            (old.status === "Shortlisted" && x.status === "Selected")),
      );
      put({ ...old, status: x.status });
      if (x.status === "Selected") place(r, old.name);
      invalidate.add(r.id);
      label = "Recommendation · " + x.status;
    } else if (kind === "Referral") {
      const r = getReq(old?.link || x.link);
      check(
        [3, 4, 5].includes(stages.indexOf(r.status)) && room(r) > 0,
        "Review the vacancy and complete matching before referral.",
      );
      if (!old) {
        check(
          staff &&
            x.Gaps &&
            !rows.some(
              (a) =>
                a.kind === "Referral" &&
                a.link === r.id &&
                active(a) &&
                a.status !== "Engaged",
            ),
          "Record the skills gap after matching.",
        );
        put({
          kind,
          org: r.org,
          name: r.name,
          link: r.id,
          Gaps: x.Gaps,
          Training: x.Training || "",
          status: training[0],
        });
      } else {
        const i = training.indexOf(old.status);
        check(
          i >= 0 &&
            i < 13 &&
            (staff ? i !== 11 : i === 11) &&
            (x.status === training[i + 1] || x.status === "Closed"),
        );
        const next = { ...old, status: x.status, Notes: x.Notes || "" } as Row;
        if (x.status !== "Closed") {
          if (i === 2) {
            check(x.Participant);
            next.Participant = x.Participant;
          }
          if (i === 5) {
            check(x.Consent === "Confirmed");
            next.Consent = x.Consent;
          }
          if (i >= 6) check(old.Consent === "Confirmed");
          if (i === 7) {
            check(x.Completion === "Complete");
            next.Completion = x.Completion;
          }
          if (i === 9) {
            check(x.Assessment === "Passed");
            next.Assessment = x.Assessment;
          }
          if (i === 12) place(r, old.Participant);
        }
        put(next);
      }
      label = "START · " + changes[changes.length - 1].status;
    } else if (kind === "Engagement") {
      check(staff && old && ["Approved", "In progress"].includes(old.status));
      const r = getReq(old.link);
      const status = old.status === "Approved" ? "In progress" : "Completed";
      put({ ...old, status, Start: x.Start || "", Notes: x.Notes || "" });
      if (room(r) === 0)
        put({
          ...r,
          status:
            status === "Completed" &&
            rows
              .filter(
                (a) =>
                  a.kind === "Engagement" && a.link === r.id && a.id !== old.id,
              )
              .every((a) => a.status === "Completed")
              ? "Completed"
              : "In progress",
        });
      label = "Engagement · " + status;
    } else if (staff) {
      if (central.includes(kind)) {
        check(s.superAdmin || !["Control", "Integration"].includes(kind));
        check(x.name);
        x.org = "";
        if (kind === "Candidate") {
          check(
            ["Yes", "No"].includes(x.Consent) &&
              ["Available", "Unavailable"].includes(x.Availability),
          );
          if (x.Availability !== "Available" || x.Consent !== "Yes") {
            for (const rec of rows.filter(
              (a) =>
                a.kind === "Recommendation" &&
                a.candidate === x.id &&
                openRec(a),
            )) {
              put({ ...rec, status: "Unavailable" });
              invalidate.add(rec.link);
            }
          }
        }
        put(x);
      } else {
        check(old);
        if (["Health", "SWOT"].includes(kind)) {
          check(old.status === "Submitted" && x.Review);
          put({ ...old, status: "Reviewed", Review: x.Review });
        } else if (kind === "Enquiry") put({ ...old, status: "Reviewed" });
        else {
          check(
            kind === "Service" &&
              [
                "Submitted",
                "Under review",
                "Approved",
                "In progress",
                "Completed",
                "Closed",
              ].includes(x.status),
          );
          put({
            ...old,
            status: x.status,
            Owner: x.Owner || "",
            Target: x.Target || "",
            Update: x.Update || "",
          });
        }
      }
    } else {
      check(editable.includes(kind) || (kind === "Service" && !old));
      if (kind === "Service") {
        check(x.name && x.Notes);
        x.status = "Submitted";
      }
      if (kind === "Health")
        check(
          /^\d{4}-(0[1-9]|1[012])$/.test(x.name) &&
            !rows.some(
              (r) =>
                r.kind === "Health" &&
                r.org === org &&
                r.name === x.name &&
                r.id !== x.id,
            ),
          "Select a different month.",
        );
      if (kind === "Health" || kind === "SWOT") {
        check(
          x.status === "Submitted" ||
            (kind === "Health" && x.status === "Draft"),
        );
        x.Review = "";
      }
      if (kind === "Task") {
        const chair = byId(x.Chair);
        check(
          chair?.kind === "Chair" &&
            chair.org === org &&
            x.name &&
            x.Owner &&
            ["Open", "In progress", "Completed"].includes(x.status),
        );
        check(!old || old.Chair === x.Chair);
      }
      if (kind === "Member") {
        check(
          ["Team lead", "Team member"].includes(x.Role) &&
            ["Active", "Suspended"].includes(x.status),
        );
        x.Login = old?.Login || "";
        if (x.Login)
          check(
            x.Role === old?.Role,
            "For a different role, suspend the old login and issue a separate one.",
          );
      }
      if (kind === "Chair")
        check(
          rows.some(
            (a) =>
              a.org === org &&
              a.kind === "Department" &&
              a.name === x.Department,
          ),
        );
      if (kind === "KYO")
        check(
          !rows.some((a) => a.kind === "KYO" && a.org === org && a.id !== x.id),
        );
      put(x);
    }
  }
  const first = changes[0];
  const rest = rows.filter((r) => !changes.some((a) => a.id === r.id));
  if (kind === "Challenge") {
    const services = rows.filter((a) => a.kind === "Offering");
    x.ServiceIds = x.Solutions.split(",")
      .map(
        (v) =>
          services.find((q) => q.name.toLowerCase() === v.trim().toLowerCase())
            ?.id || "",
      )
      .join("|");
  }
  if (old && old.name !== x.name)
    for (const a of rest) {
      if (
        (kind === "Function" &&
          a.kind === "Template" &&
          a.Department === old.name) ||
        (kind === "Department" &&
          a.kind === "Chair" &&
          a.org === org &&
          a.Department === old.name)
      )
        a.Department = x.name;
      if (kind === "Plan" && a.kind === "Organisation" && a.Plan === old.name)
        a.Plan = x.name;
      if (kind === "Offering" && a.kind === "Challenge")
        a.Solutions = a.Solutions.split(",")
          .map((v, i) =>
            a.ServiceIds?.split("|")[i] === x.id || v.trim() === old.name
              ? x.name
              : v.trim(),
          )
          .join(", ");
    }
  state.db.rows = [...changes, ...rest];
  for (const id of invalidate) refreshDemand(state.db.rows, id);
  log(
    state,
    s,
    label,
    kind === "Candidate" ? "" : first.org,
    kind === "Requirement" ? x.id : first.link || first.id,
  );
  await persist(state);
}
