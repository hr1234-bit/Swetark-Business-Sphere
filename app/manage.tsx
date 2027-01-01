import { Help, ViewOnly } from "./help";
import {
  departmentFields,
  chairFields,
  chairModels,
  memberFields,
  memberOptions,
} from "./registration-data";
import {
  AccountTools,
  ClientLogins,
  IssueAccess,
  MemberPassword,
} from "./account-tools";
import { useState } from "react";
import { groups, Row, split, types } from "./model";
import {
  Facts,
  Form,
  Link,
  List,
  Options,
  profile,
  profileOptions,
  Title,
  showDate,
  useStore,
} from "./ui";
import { Plans } from "./public";
function ChairWork({ chair }: { chair: Row }) {
  const { list, save } = useStore();
  const tasks = list("Task").filter((t) => t.Chair === chair.id);
  const done = tasks.filter((t) => t.status === "Completed").length;
  const people = new Set(tasks.map((t) => t.Owner)).size;
  const taskForm = (task?: Row) => (
    <Form
      fields="*name:Task|*Owner:Assigned professional|Target:Due date|Outputs:Expected output|Measure:Quality measure|Result:Actual result|*status:Progress"
      options={{
        status: ["Open", "In progress", "Completed"],
        Owner: [
          "+",
          ...new Set([
            ...list("Member")
              .filter((r) => r.status === "Active")
              .map((r) => r.name),
            ...list("Engagement")
              .filter((e) => e.Chair === chair.id)
              .map((e) => e.Professional),
          ]),
        ],
      }}
      initial={task || { status: "Open" }}
      submit={task ? "Update task" : "Save task"}
      onSave={(v) =>
        save([{ ...v, kind: "Task", Chair: chair.id }], "Chair task saved")
      }
    />
  );
  return (
    <div>
      <p>
        {done} of {tasks.length} tasks completed · {people} assigned{" "}
        {people === 1 ? "professional" : "professionals"}
      </p>
      {tasks.length > 0 && <progress value={done} max={tasks.length} />}
      <details key={tasks.length}>
        <summary>Add chair task</summary>
        {taskForm()}
      </details>
      {tasks.map((t) => (
        <details key={t.id + t.status}>
          <summary>
            {t.name} · {t.status}
          </summary>
          <Facts row={t} />
          {taskForm(t)}
        </details>
      ))}
    </div>
  );
}
const nouns: Record<string, string> = {
  Member: "team member",
  Offering: "service",
  Challenge: "pain point",
  Function: "department",
  Template: "chair",
};
function Manager({
  kind,
  fields,
  options = {},
  global = false,
}: {
  kind: string;
  fields: string;
  options?: Options;
  global?: boolean;
}) {
  const { save, list, id, access } = useStore();
  const noun = nouns[kind] || kind.toLowerCase();
  // Team members see the company structure. Owners and team leads change it.
  const locked =
    !!access.session?.member && ["Department", "Chair"].includes(kind);
  const selected =
    kind === "Chair" && id ? list(kind).find((c) => c.id === id) : undefined;
  const editor = (r?: Row) => (
    <details key={r ? JSON.stringify(r) : list(kind).length}>
      <summary>{r ? "Edit details" : "+ Add " + noun}</summary>
      <Form
        fields={fields}
        initial={r}
        options={options}
        onSave={(v) => {
          if (
            list(kind).some(
              (a) =>
                a.id !== v.id && a.name.toLowerCase() === v.name.toLowerCase(),
            )
          )
            return "That name already exists.";
          save(
            [{ ...v, kind, ...(global ? { org: "" } : {}) }],
            noun[0].toUpperCase() + noun.slice(1) + " saved · " + v.name,
          );
        }}
      />
    </details>
  );
  return (
    <>
      {locked && <ViewOnly />}
      {selected ? (
        <Link to="Chairs">All chairs</Link>
      ) : locked ? null : (
        <section className="card">{editor()}</section>
      )}
      <List rows={selected ? [selected] : list(kind)}>
        {(r) => (
          <>
            <Title row={r} />
            <Facts row={r} />
            {kind === "Department" && (
              <div className="row">
                {list("Chair")
                  .filter((c) => c.Department === r.name)
                  .map((c) => (
                    <Link key={c.id} to="Chairs" id={c.id}>
                      {c.name}
                    </Link>
                  ))}
                {!locked && (
                  <Link to="Chairs" id={r.id}>
                    + Chair
                  </Link>
                )}
              </div>
            )}
            {kind === "Chair" && (
              <>
                <Link to="New requirement" id={r.id}>
                  Request capacity
                </Link>
                <ChairWork chair={r} />
                {[...list("Requirement"), ...list("Engagement")]
                  .filter((e) =>
                    e.Chair ? e.Chair === r.id : e.name === r.name,
                  )
                  .map((x) => (
                    <p key={x.id}>
                      {x.kind} · {x.id} · {x.status} {x.Notes}
                    </p>
                  ))}
              </>
            )}
            {access.session?.unconfirmed?.includes(r.id) && (
              <p>
                <span className="pill">Email not confirmed</span> They must open
                the link sent at sign-in before they can use the workspace.
              </p>
            )}
            {kind === "Member" && r.status === "Active" && (
              <>
                <IssueAccess member={r.id} existing={!!r.Login} />
                {r.Login && <MemberPassword member={r} />}
              </>
            )}
            {!locked && editor(r)}
          </>
        )}
      </List>
    </>
  );
}
export default function Manage() {
  const { page, list, admin, company, save, reset, access, id } = useStore();
  const [tab, select] = useState(0);
  const tabs = (labels: string[]) => (
    <div className="row">
      {labels.map((t, i) => (
        <button
          key={t}
          className="tabChoice"
          aria-pressed={i === tab}
          onClick={() => select(i)}
        >
          {t}
        </button>
      ))}
    </div>
  );
  const names = (kind: string) => list(kind).map((x) => x.name);
  switch (page) {
    case "Profile":
      return (
        <div className="card">
          <Title row={company} />
          <Form
            sections={{
              name: "About the organisation",
              Country: "Location",
              Contact: "Primary contact",
            }}
            fields={profile}
            initial={company}
            options={profileOptions}
            onSave={(v) =>
              save([{ ...v, status: "Pending" }], "Profile saved for review")
            }
          />
        </div>
      );
    case "Team":
      return (
        <>
          <p>
            Issue a login to each active team member. They sign in with their
            email and confirm it with a link the first time. Team leads can also
            manage the organisation profile and team. Suspend a member to block
            their access.
          </p>
          <Manager
            kind="Member"
            fields={memberFields}
            options={memberOptions}
          />
        </>
      );
    case "Membership details":
      return (
        <>
          <article className="card">
            <h2>
              {company.Plan} · {company.Membership}
            </h2>
            <p>
              Included reports ·{" "}
              {list("Plan").find((p) => p.name === company.Plan)?.Reports ||
                "Confirm with Swetark"}
            </p>
            <p>
              Renewal ·{" "}
              {company.Renewal ? showDate(company.Renewal) : "To be confirmed"}
            </p>
          </article>
          <Plans />
        </>
      );
    case "Departments":
      return (
        <Manager
          kind="Department"
          fields={departmentFields}
          options={{ name: ["+", ...names("Function")] }}
        />
      );
    case "Chairs": {
      const dept = list("Department").find((d) => d.id === id);
      const fields = chairFields;
      const options = {
        name: ["+", ...names("Template")],
        Department: names("Department"),
        Model: chairModels,
      };
      return !options.Department.length ? (
        access.session?.member ? (
          <ViewOnly />
        ) : (
          <Link to="Departments">Create a department first</Link>
        )
      ) : dept && !access.session?.member ? (
        <article className="card">
          <Form
            fields={fields}
            options={options}
            initial={{ Department: dept.name }}
            onSave={(v) => {
              if (
                names("Chair").some(
                  (name) => name.toLowerCase() === v.name.toLowerCase(),
                )
              )
                return "That name already exists.";
              save([{ ...v, kind: "Chair" }], "Chair added", "Chairs");
            }}
          />
        </article>
      ) : (
        <>
          <p>Track role responsibilities, capacity and delivery below.</p>
          <Manager kind="Chair" fields={fields} options={options} />
        </>
      );
    }
    case "Candidates":
      return (
        <>
          <p>
            Add people you can recommend. Clients see the name you enter, so use
            a short form if needed. Only available people who agreed to share
            their details can be recommended.
          </p>
          <Manager
            global
            kind="Candidate"
            fields="*name:Candidate name|*Skills:Skills, separated by commas|Qualifications|*Years:Years of experience|*Location|*Mode:Work preference|*Type:Engagement type|Employment:Employment preference|*Availability|*Consent:Sharing consent"
            options={{
              Mode: split("Remote|Hybrid|On-site"),
              Type: types,
              Employment: split("Employee|Contractor|Service provider"),
              Availability: ["Available", "Unavailable"],
              Consent: ["Yes", "No"],
            }}
          />
        </>
      );
    case "Chair catalogue":
      return (
        <>
          {tabs(["Department master", "Chair master"])}
          {tab ? (
            <Manager
              key="t"
              global
              kind="Template"
              fields="*name:Chair|*Department|Responsibilities"
              options={{ Department: names("Function") }}
            />
          ) : (
            <Manager global kind="Function" fields="*name:Department" />
          )}
        </>
      );
    case "Service catalogue":
      return (
        <>
          {tabs(["Services", "Pain points"])}
          {tab ? (
            <Manager
              key="p"
              global
              kind="Challenge"
              fields="*name:Challenge|*Category|*Solutions:Suggested services, separated by commas"
              options={{ Category: groups }}
            />
          ) : (
            <Manager
              global
              kind="Offering"
              fields="*name:Service|*Category|Description"
              options={{ Category: groups }}
            />
          )}
        </>
      );
    case "Growth opportunities":
      return (
        <>
          <p>Choose a service to prepare a request for review.</p>
          {tabs(groups)}
          <div className="grid2">
            {list("Offering")
              .filter((x) => x.Category === groups[tab])
              .map((x) => (
                <section className="card" key={x.id}>
                  <h3>{x.name}</h3>
                  <p>{x.Description}</p>
                  <Link to="Service requests" id={x.id}>
                    Request service
                  </Link>
                </section>
              ))}
          </div>
        </>
      );
    case "Service requests":
      return (
        <>
          {!admin && (
            <article className="card">
              <h3>Request support</h3>
              <p>
                Swetark reviews each request. The status, target date and
                updates appear below.
              </p>
              <Form
                key={list("Service").length}
                fields="*name:Service|*Notes:What would you like to achieve?"
                options={{ name: names("Offering") }}
                initial={{
                  name: list("Offering").find((x) => x.id === id)?.name || "",
                }}
                submit="Send request"
                onSave={(v) =>
                  save(
                    [{ ...v, kind: "Service", status: "Submitted" }],
                    "Service request sent",
                    "Service requests",
                  )
                }
              />
            </article>
          )}
          <List
            empty={
              admin
                ? undefined
                : "No requests yet. Choose a service above to send your first one."
            }
            rows={list("Service")}
          >
            {(r) => (
              <>
                <Title row={r} />
                <Facts row={r} />
                {admin && (
                  <Form
                    fields="*status:Delivery status|Owner:Responsible person|Target:Target date|Update:Update for the client"
                    initial={r}
                    options={{
                      status: split(
                        "Submitted|Under review|Approved|In progress|Completed|Closed",
                      ),
                    }}
                    onSave={(v) => save([v], "Delivery · " + v.status)}
                  />
                )}
              </>
            )}
          </List>
        </>
      );
    case "Organisations":
    case "Verification":
    case "Memberships":
      return (
        <>
          {page === "Memberships" && (
            <details className="card">
              <summary>Configure plans</summary>
              <Manager
                global
                kind="Plan"
                fields="*name:Tier|Features|Reports|Support|Pricing"
              />
            </details>
          )}
          {page === "Organisations" &&
            access.session?.clients?.some((c) => !c.org) && (
              <section className="card">
                <h3>Registration not finished</h3>
                <p>These people have a login but no organisation yet.</p>
                <ClientLogins org="" />
              </section>
            )}
          <List
            empty="No organisations yet. They appear here when a client finishes registration."
            rows={list("Organisation").map((r) =>
              page === "Memberships"
                ? { ...r, status: r.Membership, Registration: r.status }
                : r,
            )}
          >
            {(r) => (
              <>
                <Title row={r} />
                <Facts row={r} />
                {page === "Organisations" ? (
                  <>
                    <p>
                      Requirements sent ·{" "}
                      {list("Requirement").filter((x) => x.org === r.id).length}
                    </p>
                    <Facts
                      row={list("KYO").find((x) => x.org === r.id) || {}}
                    />
                    <ClientLogins org={r.id} />
                  </>
                ) : (
                  <Form
                    fields={
                      page === "Verification"
                        ? "*status:Registration status|Remarks:Remarks for the client"
                        : "*Plan|*Membership|Renewal"
                    }
                    initial={r}
                    options={{
                      status: ["Pending", "Verified", "Needs changes"],
                      Plan: names("Plan"),
                      Membership: ["Pending", "Active", "Suspended", "Expired"],
                    }}
                    onSave={(v) => {
                      const { Registration, ...rest } = v;
                      save(
                        [
                          Registration
                            ? { ...rest, status: Registration }
                            : rest,
                        ],
                        (page === "Memberships"
                          ? "Membership"
                          : "Verification") +
                          " updated · " +
                          v.name,
                      );
                    }}
                  />
                )}
              </>
            )}
          </List>
        </>
      );
    case "Settings":
      return (
        <>
          <div className="card">
            <h3>
              {access.session?.superAdmin
                ? "Super administrator"
                : access.session?.account}{" "}
              account
            </h3>
            <p>
              {access.session?.account} ID ·{" "}
              <strong>{access.session?.loginId}</strong>
            </p>
            <p>Keep your login details private.</p>
            {access.session?.canReset && (
              <>
                <p>
                  Reset clears shared records for all organisations. Keep a
                  backup first.
                </p>
                <button onClick={reset}>Reset workspace data</button>
              </>
            )}
          </div>
          {!admin && <Help />}
          <AccountTools />
          {!admin && (
            <Manager
              kind="Preference"
              fields="*name:Display label|Language|TimeZone:Time zone"
            />
          )}
          {access.session?.superAdmin && (
            <>
              {tabs(["Integration settings", "Platform controls"])}
              <p>
                These settings record your integration plans without granting
                access or connecting external accounts. Market Miner supports
                only full-time and part-time employment. Business University
                brainstorming and Business Integration Systems may support
                solution design.
              </p>
              {tab === 0 ? (
                <Manager
                  key="Integration"
                  global
                  kind="Integration"
                  fields="*name:Programme|Owner|Notes:Readiness notes"
                />
              ) : (
                <Manager
                  key="Control"
                  global
                  kind="Control"
                  fields="*name:Setting|*Value|Notes"
                />
              )}
            </>
          )}
        </>
      );
    case "Inbox":
      return (
        <List
          empty="No enquiries yet. Messages sent from the Contact Us page appear here."
          rows={list("Enquiry")}
        >
          {(r) => (
            <>
              <Title row={r} />
              <Facts row={r} />
              <div className="row">
                {r.Email && (
                  <a
                    className="btn"
                    href={
                      "mailto:" +
                      r.Email +
                      "?subject=Your%20question%20to%20Swetark%20BusinessSphere"
                    }
                  >
                    Reply by email
                  </a>
                )}
                {r.status !== "Reviewed" && (
                  <button
                    onClick={() =>
                      save([{ ...r, status: "Reviewed" }], "Enquiry reviewed")
                    }
                  >
                    Mark reviewed
                  </button>
                )}
              </div>
            </>
          )}
        </List>
      );
    default:
      return (
        <List rows={list("Activity")}>
          {(r) => (
            <>
              <Title row={r} />
              <Facts row={r} />
              {r.link && list("Requirement").some((x) => x.id === r.link) && (
                <Link to="Requirement" id={r.link}>
                  View requirement
                </Link>
              )}
            </>
          )}
        </List>
      );
  }
}
