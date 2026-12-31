"use client";
import { Notifications, updates } from "./notifications";
import { Priorities, queueId } from "./priorities";
import { useState, useEffect, useMemo } from "react";
import {
  Tour,
  TourButton,
  tourPage,
  useFirstTour,
  type TourName,
} from "./tour";
import tourStyle from "./tour.module.css";
import {
  LayoutDashboard,
  Building2,
  ClipboardList,
  UsersRound,
  ChartNoAxesCombined,
  Settings,
  Menu,
  LogOut,
  ChevronRight,
  Bell,
  BriefcaseBusiness,
  Plus,
  ArrowUpRight,
  ShieldCheck,
  FileText,
  GraduationCap,
  HeartPulse,
  Target,
  Armchair,
  UserRoundCheck,
  BookOpen,
  Inbox,
  Network,
  CreditCard,
} from "lucide-react";
import { useSession } from "./session";
import { active, DB, Row, seed, split } from "./model";
import {
  BackHome,
  Brand,
  Context,
  Link,
  Title,
  showDate,
  useStore,
} from "./ui";
import Intro from "./intro";
import { publicOnly } from "./site-mode";
import { companyPages } from "./header";
import { usePlanning } from "./home";
import Public, { publicPages } from "./public";
import { Requirements, Engagements, Recommendations, Referrals } from "./work";
import { Health, Know, Swot, completion } from "./reports";
import Manage from "./manage";
const icons = [
  LayoutDashboard,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  Settings,
];

function openView(to: string, key: string) {
  window.location.hash =
    encodeURIComponent(to) + (key ? "/" + encodeURIComponent(key) : "");
}
function route() {
  try {
    const parts = location.hash.slice(1).split("/").map(decodeURIComponent);
    if (
      publicOnly &&
      !publicPages.includes(parts[0]) &&
      !["roles", "capacity", "questions", "contact"].includes(parts[0])
    )
      return ["Home"];
    return parts;
  } catch {
    return ["Home"];
  }
}
export default function Application({
  children,
}: {
  children: React.ReactNode;
}) {
  const planning = usePlanning();
  const access = useSession();
  const { session, signOut } = access;
  const [catalogue, setCatalogue] = useState<DB>(() => ({
      org: "",
      rows: seed().rows.filter((r) =>
        ["Plan", "Offering", "Challenge", "Function", "Template"].includes(
          r.kind,
        ),
      ),
    })),
    [[path, id = ""], navigate] = useState<string[]>(["Home"]),
    [message, notify] = useState(""),
    [error, warn] = useState(""),
    [menu, toggle] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const wide = window.matchMedia("(min-width: 1051px)");
    function close() {
      toggle(false);
    }
    wide.addEventListener("change", close);
    document
      .querySelector<HTMLElement>(
        "#workspace-navigation .selected, #workspace-navigation nav a",
      )
      ?.focus();
    return () => wide.removeEventListener("change", close);
  }, [menu]);
  useEffect(() => {
    let previous = location.href;
    function update() {
      if (
        previous !== location.href &&
        document.querySelector("[data-registration-dirty=true]") &&
        !window.confirm(
          "Leave registration? Unsaved changes on this step will be lost.",
        )
      ) {
        history.replaceState(history.state, "", previous);
        return;
      }
      previous = location.href;
      const next = route();
      navigate(next);
      toggle(false);
      if (!document.getElementById(next[0])) window.scrollTo(0, 0);
    }
    update();
    window.addEventListener("hashchange", update);

    return () => {
      window.removeEventListener("hashchange", update);
    };
  }, []);
  useEffect(() => {
    if (["top", "roles", "capacity", "questions", "contact"].includes(path))
      document.getElementById(path)?.scrollIntoView();
  }, [path]);
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => warn(""), 5500);
      return () => clearTimeout(timer);
    }
    if (message) {
      const t = setTimeout(() => notify(""), 3200);
      return () => clearTimeout(t);
    }
  }, [message, error]);
  useEffect(() => {
    if (publicOnly || session !== null) return;
    const controller = new AbortController();
    fetch("/api/session?catalogue", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setCatalogue(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [session]);
  const db = session?.db ?? catalogue;
  const byKind = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const row of db.rows) {
      const group = map.get(row.kind);
      if (group) group.push(row);
      else map.set(row.kind, [row]);
    }
    return map;
  }, [db]);
  const admin = session?.account === "Admin";
  const nav = session?.nav ?? [];
  const home = ["", "Home", "top"].includes(path);
  const explore = [
    "Explore",
    "roles",
    "capacity",
    "questions",
    "contact",
  ].includes(path);
  const needsClient = path === "Register";
  const allowed = needsClient
    ? !!session && !admin
    : publicPages.includes(path) ||
      nav.flat().includes(path) ||
      (session && path === "Requirement");
  const activeOrg = db.org;
  const company = db.rows.find(
    (r) => r.kind === "Organisation" && r.id === activeOrg,
  );
  const setupRequired =
    session && !admin && !company && !publicPages.includes(path);
  const page = home
    ? "Home"
    : explore
      ? "Explore"
      : setupRequired
        ? "Register"
        : allowed
          ? needsClient && company
            ? "Dashboard"
            : path === "About"
              ? "About Us"
              : path === "Contact"
                ? "Contact Us"
                : path
          : "Login";
  const inactive =
    !admin &&
    !!company &&
    ["Suspended", "Expired"].includes(company.Membership);
  // Each arrival sees the tour for the place they land in.
  const audience: TourName | null =
    session === undefined ||
    (!session && !publicOnly && access.mode === "loading")
      ? null
      : !session
        ? "visitor"
        : admin
          ? "admin"
          : company
            ? "client"
            : "setup";
  const [tour, startTour] = useState<TourName | null>(null);
  const tourOwner = session?.loginId ?? "";
  const arrived = !!audience && page === tourPage[audience];
  useFirstTour(arrived ? audience : null, tourOwner, startTour);
  function list(kind: string) {
    return byKind.get(kind) ?? [];
  }
  const unread = !session
    ? 0
    : admin
      ? list("Enquiry").filter((row) => row.status === "New").length
      : updates(access, list).filter((row) => row.status === "Unread").length;
  function go(to: string, key = "") {
    openView(to, key);
    toggle(false);
  }
  async function save(data: Row[], msg: string, to?: string, key?: string) {
    if (!session && data[0]?.kind !== "Enquiry") {
      go("Login");
      return;
    }
    try {
      const origin = window.location.hash;
      await access.commit({ rows: data });
      warn("");
      notify(msg);
      if (to && origin === window.location.hash) go(to, key);
    } catch (err) {
      warn(err instanceof Error ? err.message : "Unable to save. Try again.");
    }
  }
  async function reset() {
    if (
      !session?.superAdmin ||
      !confirm(
        "Reset business records for all organisations on this server? Save a backup first. This cannot be undone.",
      )
    )
      return;
    try {
      await access.commit({ action: "reset" });
      go("Dashboard");
      notify("Workspace data reset");
    } catch {
      warn("Reset failed. Check your access and try again.");
    }
  }
  return (
    <Context.Provider
      value={{
        db,
        page,
        id,
        admin,
        access,
        requested: path,
        list,
        company: company ?? {},
        go,
        save,
        reset,
        startTour() {
          if (!audience) return;
          startTour(audience);
          if (!arrived) go(tourPage[audience]);
        },
      }}
    >
      <Intro />
      {tour && tour === audience && arrived && (
        <Tour
          name={tour}
          owner={tourOwner}
          openMenu={toggle}
          close={() => startTour(null)}
        />
      )}
      {access.saving && (
        <div
          role="progressbar"
          aria-label="Saving changes"
          className="savingBar"
        />
      )}
      {!home && (error || access.notice) && (
        <div role="alert">{error || access.notice}</div>
      )}
      {!home && message && <div role="status">{message}</div>}
      {home || companyPages.includes(page) ? (
        children
      ) : publicPages.includes(page) ? (
        <Public
          key={page === "Explore" ? page : page + path + id}
          planning={planning}
        />
      ) : (
        <div
          className="shell"
          onKeyDown={(e) => {
            if (e.key === "Escape" && menu) {
              toggle(false);
              requestAnimationFrame(() =>
                document.getElementById("workspace-toggle")?.focus(),
              );
            }
          }}
        >
          {menu && (
            <button
              type="button"
              tabIndex={-1}
              className="menuShade"
              aria-label="Close navigation"
              onClick={() => toggle(false)}
            />
          )}
          <aside id="workspace-navigation" className={menu ? "open" : ""}>
            <Brand />
            {menu && (
              <button
                type="button"
                className="drawerClose"
                onClick={() => {
                  toggle(false);
                  requestAnimationFrame(() =>
                    document.getElementById("workspace-toggle")?.focus(),
                  );
                }}
              >
                Close menu
              </button>
            )}
            <nav>
              {nav.map((group, i) => {
                const sectionIcon = icons[i];
                return (
                  <section key={i}>
                    <small>
                      {
                        [
                          "Workspace",
                          "Hiring",
                          "Organisation",
                          "Business services",
                          "Account",
                        ][i]
                      }
                    </small>
                    {group.map((n) => {
                      const Icon =
                        (
                          {
                            Notifications: Bell,
                            Requirements: ClipboardList,
                            Recommendations: UserRoundCheck,
                            "START referrals": GraduationCap,
                            "New requirement": Plus,
                            "Business health": HeartPulse,
                            "Monthly reports": FileText,
                            SWOT: Target,
                            Chairs: Armchair,
                            Team: UsersRound,
                            Departments: Network,
                            "Know Your Business": BookOpen,
                            "Membership details": CreditCard,
                            Inbox,
                            Candidates: UsersRound,
                          } as Record<string, typeof sectionIcon>
                        )[n] || sectionIcon;
                      return (
                        <a
                          key={n}
                          onClick={() => toggle(false)}
                          aria-current={page === n ? "page" : undefined}
                          className={page === n ? "selected" : ""}
                          href={"#" + n}
                        >
                          <Icon size={16} />
                          {n}
                        </a>
                      );
                    })}
                  </section>
                );
              })}
            </nav>
          </aside>
          <div className="workspace" inert={menu}>
            <header className="spread">
              <button
                className="mobile"
                id="workspace-toggle"
                aria-label="Navigation"
                aria-expanded={menu}
                aria-controls="workspace-navigation"
                onClick={() => toggle(!menu)}
              >
                <Menu />
              </button>
              <div className="row">
                {page === "Dashboard" ? (
                  <span>{admin ? "Swetark" : company?.name}</span>
                ) : (
                  <a href="#Dashboard">{admin ? "Swetark" : company?.name}</a>
                )}
                <ChevronRight size={14} />
                {page}
              </div>
              <div className="row">
                <a
                  className="notificationBell"
                  aria-label={
                    (admin ? "Inbox" : "Notifications") +
                    (unread ? ", " + unread + " unread" : "")
                  }
                  title={admin ? "Enquiries" : "Notifications"}
                  href={admin ? "#Inbox" : "#Notifications"}
                >
                  <Bell size={18} />
                  {unread > 0 && (
                    <span aria-hidden="true">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </a>
                <TourButton className={tourStyle.compact} />
                <span className="roleLabel">
                  {session?.superAdmin ? "Super admin" : session?.account}
                </span>
                <button className="signOut" onClick={signOut}>
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            </header>
            <main key={page + id + session?.loginId + activeOrg}>
              <BackHome />
              <small>
                {admin ? "Swetark administration" : "Organisation workspace"}
              </small>
              <h1>
                {page === "Dashboard"
                  ? admin
                    ? "Operations overview"
                    : "Business overview"
                  : page}
              </h1>
              {session?.temporary && page !== "Settings" && (
                <p className="card">
                  You&apos;re using a temporary password.{" "}
                  <a href="#Settings">Change it in Settings</a>.
                </p>
              )}
              {inactive && (
                <p className="card">
                  Your membership is {company?.Membership.toLowerCase()}.
                  Changes are paused. <a href="#Contact Us">Contact Swetark</a>{" "}
                  for help.
                </p>
              )}
              {inactive &&
              [
                "New requirement",
                "Service requests",
                "Growth opportunities",
              ].includes(page) ? (
                <Link to="Membership details" />
              ) : (
                <Content />
              )}
            </main>
          </div>
        </div>
      )}
    </Context.Provider>
  );
}
function Content() {
  const { page } = useStore();
  switch (page) {
    case "Notifications":
      return <Notifications />;
    case "Dashboard":
    case "Analytics":
      return <Overview />;
    case "Requirement":
    case "Requirements":
    case "Matching":
    case "New requirement":
      return <Requirements />;
    case "Recommendations":
      return <Recommendations />;
    case "Engagements":
      return <Engagements />;
    case "START referrals":
      return <Referrals />;
    case "Know Your Business":
      return <Know />;
    case "Monthly reports":
    case "Business health":
      return <Health />;
    case "SWOT":
      return <Swot />;
    default:
      return <Manage />;
  }
}
function Overview() {
  const { list: all, company, admin, page } = useStore();
  const [scope, filter] = useState("");
  const list = (kind: string) =>
    all(kind).filter((r) => !scope || r.org === scope);
  const req = list("Requirement").filter((r) => !admin || r.status !== "Draft"),
    open = req.filter(active),
    recs = list("Recommendation"),
    orgs = list("Organisation"),
    jobs = list("Engagement"),
    reports = list("Health")
      .filter((r) => r.status !== "Draft")
      .sort((a, b) => b.name.localeCompare(a.name));
  const stats: [string, number, string][] = [
    ["Open requirements", open.length, "Requirements"],
    [
      "Open vacancies",
      open.reduce(
        (n, x) =>
          n +
          Math.max(
            0,
            +x.Quantity -
              jobs.filter((e) => e.link === x.id && e.status !== "Cancelled")
                .length,
          ),
        0,
      ),
      "Requirements",
    ],
    [
      "Recommendations",
      recs.filter((x) => x.status === "Recommended").length,
      admin ? "Matching" : "Recommendations",
    ],
    [
      "Selected candidates",
      jobs.filter((x) => !["Cancelled", "Withdrawn"].includes(x.status)).length,
      "Engagements",
    ],
    ["Active assignments", jobs.filter(active).length, "Engagements"],
    [
      "Pending referrals",
      list("Referral").filter(
        (x) =>
          active(x) &&
          x.status !== "Engaged" &&
          open.some(
            (r) =>
              r.id === x.link &&
              !["Approved", "In progress"].includes(r.status),
          ),
      ).length,
      "START referrals",
    ],
    [
      "In progress",
      jobs.filter((x) => x.status === "In progress").length,
      "Engagements",
    ],
    [
      "Service requests",
      list("Service").filter(active).length,
      "Service requests",
    ],
    ["SWOT findings", list("SWOT").length, "SWOT"],
  ];
  if (admin)
    stats.unshift(
      ["Organisations", orgs.length, "Organisations"],
      [
        "Pending verification",
        orgs.filter((x) => x.status === "Pending").length,
        "Verification",
      ],
      [
        "Active members",
        orgs.filter((x) => x.Membership === "Active").length,
        "Memberships",
      ],
      [
        "Awaiting review",
        req.filter((x) => x.status === "Submitted").length,
        "Requirements",
      ],
      [
        "Shortlisted",
        recs.filter((x) => x.status === "Shortlisted").length,
        "Matching",
      ],
      ["Health reports", reports.length, "Monthly reports"],
    );
  const pct = completion(list("KYO")[0]);
  return (
    <>
      {page === "Dashboard" && (
        <section className="hero banner spread">
          <div>
            <h2>{admin ? "Review the work queue" : company.name}</h2>
            <p>
              {admin
                ? "Review registrations, hiring requests and active assignments."
                : [
                    company.Industry,
                    company.City,
                    company.Plan &&
                      company.Plan +
                        " plan, membership " +
                        company.Membership.toLowerCase(),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
            </p>
          </div>
          <Link primary to={admin ? "Verification" : "New requirement"}>
            {admin ? <ShieldCheck /> : <Plus />}
            {admin ? "Review organisations" : "New requirement"}
          </Link>
        </section>
      )}
      {admin && (
        <label>
          Filter by organisation
          <select value={scope} onChange={(e) => filter(e.target.value)}>
            <option value="">All organisations</option>
            {all("Organisation").map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {page === "Dashboard" && <Priorities scope={scope} />}
      <div className="stats" data-admin={admin}>
        {stats.map(([label, n, to], i) => {
          const Icon = [
            ClipboardList,
            BriefcaseBusiness,
            UsersRound,
            Building2,
          ][i % 4];
          const queue: Record<string, string> = {
            "Awaiting review": "Submitted",
            "Pending verification": "Pending",
            "In progress": "In progress",
          };
          const actionFilter = queue[label];
          const actionable =
            page === "Dashboard" &&
            n > 0 &&
            (!scope || !!actionFilter) &&
            !["Open vacancies", "Active members", "Shortlisted"].includes(
              label,
            );
          if (!actionable)
            return (
              <div className="card" key={label}>
                <strong>{n}</strong>
                {label}
              </div>
            );
          return (
            <a
              key={label}
              className="card"
              href={
                "#" +
                to +
                (actionFilter
                  ? "/" + encodeURIComponent(queueId(actionFilter, scope))
                  : "")
              }
            >
              <div className="spread">
                <Icon size={18} />
                <ArrowUpRight size={15} />
              </div>
              <strong>{n}</strong>
              {label}
            </a>
          );
        })}
      </div>
      {!admin && (
        <section className="card shortcuts">
          <h3>Quick actions</h3>
          <div className="row">
            {["Full-time", "Freelance", "Chair-based", "Professional team"].map(
              (id, i) => (
                <Link key={id} to="New requirement" id={id}>
                  {
                    [
                      "Hire an employee",
                      "Hire a freelancer",
                      "Hire a chair",
                      "Request a team",
                    ][i]
                  }
                </Link>
              ),
            )}
            <Link to="Growth opportunities">Request a service</Link>
            <Link to="Business health">Review business health</Link>
            <Link to="SWOT">Review SWOT</Link>
          </div>
        </section>
      )}
      {page === "Dashboard" && (
        <>
          {" "}
          <div className="grid2">
            <section className="card">
              <h3>Recent requirements</h3>
              {!req.length && <p>Start by describing the work you need.</p>}
              {req.slice(0, 4).map((r) => (
                <a
                  className="record"
                  key={r.id}
                  href={
                    "#" +
                    (r.status === "Draft" ? "New requirement" : "Requirement") +
                    "/" +
                    r.id
                  }
                >
                  <Title row={r} />
                </a>
              ))}
              {req.length > 4 && <Link to="Requirements">View all</Link>}
            </section>
            <section className="card">
              {admin ? (
                <>
                  <h3>Service delivery</h3>
                  {split(
                    "Submitted|Under review|Approved|In progress|Completed|Closed",
                  ).map((s) => (
                    <div className="spread record" key={s}>
                      {s}
                      <b>
                        {list("Service").filter((x) => x.status === s).length}
                      </b>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <h3>Know Your Business · {pct}%</h3>
                  <progress max={100} value={pct} />
                  <Link to="Know Your Business">Continue answers</Link>
                  <p>
                    Active chair assignments ·{" "}
                    {jobs.filter((j) => j.Chair && active(j)).length}
                  </p>
                  <p>
                    Monthly health ·{" "}
                    {reports[0]
                      ? showDate(reports[0].name) + " · " + reports[0].status
                      : "Not started"}
                  </p>
                  <p>
                    Quarterly SWOT · {list("SWOT")[0]?.Quarter || "Not started"}
                  </p>
                  <small>
                    Next monthly review ·{" "}
                    {new Date(
                      new Date().getFullYear(),
                      new Date().getMonth() + 1,
                      0,
                    ).toLocaleDateString("en-IN")}{" "}
                    · Next SWOT ·{" "}
                    {new Date(
                      new Date().getFullYear(),
                      Math.ceil((new Date().getMonth() + 1) / 3) * 3,
                      0,
                    ).toLocaleDateString("en-IN")}
                  </small>
                </>
              )}
            </section>
          </div>
          <section className="card">
            <h3>Recent activity</h3>
            {list("Activity")
              .slice(0, 4)
              .map((x) => (
                <p key={x.id}>
                  {Number.isNaN(Date.parse(x.When))
                    ? x.When
                    : new Date(x.When).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                  · {x.name}
                </p>
              ))}
          </section>
        </>
      )}
      {page === "Analytics" && (
        <article className="card">
          <h3>Organisation demand</h3>
          <table className="demandTable">
            <thead>
              <tr>
                <th>Organisation</th>
                <th>Requirements</th>
                <th>Engagements</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((o) => (
                <tr key={o.id}>
                  <td data-label="Organisation">{o.name}</td>
                  <td data-label="Requirements">
                    {req.filter((r) => r.org === o.id).length}
                  </td>
                  <td data-label="Engagements">
                    {jobs.filter((r) => r.org === o.id).length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      )}
    </>
  );
}
