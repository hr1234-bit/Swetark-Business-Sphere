import { briefFor } from "./briefs";
import { useState } from "react";
import { active, demo, Row, split, stages, training, types } from "./model";
import { Facts, Form, Link, List, Title, showDate, useStore, uid } from "./ui";
const preferences = {
  Type: types,
  Mode: split("Remote|Hybrid|On-site"),
  Employment: split("Employee|Contractor|Service provider"),
  Priority: split("Normal|High|Urgent"),
};
export function Requirements() {
  const { id, page, admin, list, company, save, access } = useStore();
  // Clients see who acted without staff login IDs.
  const actor = (value = "") => {
    const [account, login] = value.split(" · ");
    return admin
      ? value
      : account === "Admin"
        ? "Swetark"
        : login === access.session?.loginId
          ? "You"
          : "Team member " + (login || "");
  };
  const reqs = list("Requirement"),
    r = reqs.find((x) => x.id === id);
  if (page === "New requirement" && !admin) {
    const chair = list("Chair").find((c) => c.id === id);
    if (
      id &&
      !chair &&
      !types.includes(id) &&
      !briefFor(id) &&
      r?.status !== "Draft"
    )
      return (
        <section className="card">
          <p>This requirement is no longer available as a draft.</p>
          {r ? (
            <Link to="Requirement" id={id}>
              View requirement
            </Link>
          ) : (
            <Link to="Requirements" />
          )}
        </section>
      );
    return (
      <section className="card">
        <h3>{company.name}</h3>
        <p>
          Separate skills and qualifications with commas. Use the chair list for
          a saved role or enter a custom title.
        </p>
        <Form
          sections={{
            name: "Role and headcount",
            Skills: "Skills and experience",
            Location: "Working arrangements",
            Description: "Deliverables and handover",
          }}
          fields="*name:Role or chair|*Department|*Quantity:Professionals required|*Type:Engagement type|*Skills:Essential skills|Preferred:Preferred skills|Qualifications|Years:Minimum years of experience|*Location:Work location|Employment:Employment preference|Mode:Work preference|Hours:Working hours|Start:Expected start|Duration|Budget:Budget including currency|Priority|Description:Job description|Responsibilities|Outputs:Expected outputs|Notes:Additional requirements"
          initial={
            r?.status === "Draft"
              ? r
              : {
                  Quantity: "1",
                  Priority: "Normal",
                  Type: types.includes(id)
                    ? id
                    : chair
                      ? "Chair-based"
                      : types[0],
                  name: chair?.name || "",
                  Department: chair?.Department || "",
                  Skills: chair?.Skills || "",
                  Outputs: chair?.Outputs || "",
                  Backup: chair?.Backup || "",
                  Location: chair?.Location || "",
                  Qualifications: chair?.Qualifications || "",
                  Years: chair?.Years || "",
                  Description: chair?.Description || "",
                  Duration: chair?.Duration || "",
                  Responsibilities: chair?.Responsibilities || "",
                  ...briefFor(id),
                }
          }
          options={{
            ...preferences,
            name: ["+", ...list("Chair").map((c) => c.name)],
            Department: [
              "+",
              ...new Set(
                [...list("Department"), ...list("Function")].map((c) => c.name),
              ),
            ],
          }}
          extra={(v) =>
            v.Type === "Seasonal"
              ? "|*Peak:Peak months"
              : v.Type === "Chair-based"
                ? "|Backup:Backup expectations"
                : ["Freelance", "Project"].includes(v.Type)
                  ? "|Milestones"
                  : "|Schedule:Shift details"
          }
          draft
          submit="Submit requirement"
          onSave={(v, d) => {
            const data: Row = {
              ...v,
              id: v.id || uid("BS"),
              kind: "Requirement",
              status: stages[d ? 0 : 1],
            };
            if (v.Type !== "Seasonal") delete data.Peak;
            if (v.Type !== "Chair-based") delete data.Backup;
            if (!["Freelance", "Project"].includes(v.Type))
              delete data.Milestones;
            if (
              ["Seasonal", "Chair-based", "Freelance", "Project"].includes(
                v.Type,
              )
            )
              delete data.Schedule;
            data.Chair =
              list("Chair").find(
                (c) => c.name === v.name && c.Department === v.Department,
              )?.id || "";
            save(
              [data],
              d ? "Draft saved" : "Requirement submitted",
              "Requirement",
              data.id,
            );
          }}
        />
      </section>
    );
  }
  if (!r && page === "Requirement")
    return (
      <section className="card">
        <p>This requirement isn’t available in this workspace.</p>
        <Link to="Requirements">View all requirements</Link>
      </section>
    );
  if (!r || page === "Requirements" || (page === "Matching" && !id))
    return (
      <>
        {!admin && (
          <Link primary to="New requirement">
            + New requirement
          </Link>
        )}
        <List
          empty={
            admin
              ? page === "Matching"
                ? "Nothing to match yet. Open a requirement and move it to Matching."
                : "No requirements yet. They appear here when a client submits one."
              : "No requirements yet. Choose New requirement to describe the first role you need."
          }
          rows={reqs.filter(
            (x) =>
              page !== "Matching" ||
              [3, 4, 5].includes(stages.indexOf(x.status)),
          )}
        >
          {(x) => (
            <>
              <Title row={x} />
              <p>
                {[
                  x.Quantity && x.Type ? x.Quantity + " × " + x.Type : x.Type,
                  x.Location,
                  x.Skills,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Continue filling in this draft."}
              </p>
              <Link
                to={x.status === "Draft" ? "New requirement" : "Requirement"}
                id={x.id}
              >
                {x.status === "Draft" ? "Resume draft" : "View requirement"}
              </Link>
            </>
          )}
        </List>
      </>
    );
  const stage = stages.indexOf(r.status);
  const recs = list("Recommendation").filter((x) => x.link === id),
    refs = list("Referral").filter((x) => x.link === id);
  const change = (status: string) =>
    save([{ ...r, status }], r.name + " · " + status);
  return (
    <>
      <Link to="Requirements">← Requirements</Link>
      <article className="card">
        <Title row={r} />
        <Facts row={r} />
        <div className="row">
          {stage === 0 && !admin && (
            <Link primary to="New requirement" id={id}>
              Resume draft
            </Link>
          )}
          {admin && [1, 2, 8].includes(stage) && (
            <button
              className="primary"
              onClick={() => change(stages[stage + 1])}
            >
              Move to {stages[stage + 1]}
            </button>
          )}
          {active(r) && (
            <button
              onClick={() => {
                if (confirm("End this request and any open assignments?")) {
                  const status = admin ? "Cancelled" : "Withdrawn";
                  save(
                    [
                      { ...r, status },
                      ...[
                        ...refs,
                        ...recs,
                        ...list("Engagement").filter((x) => x.link === id),
                      ]
                        .filter(active)
                        .map((x) => ({ ...x, status })),
                    ],
                    r.name + " · " + status,
                  );
                }
              }}
            >
              {admin ? "Cancel" : "Withdraw"} requirement
            </button>
          )}
          {!!refs.length && <Link to="START referrals" id={id} />}
        </div>
      </article>
      {recs.length > 0 && <Recommendations request={r} />}
      {admin &&
        active(r) &&
        stage >= 3 &&
        stage < 6 &&
        !refs.some((x) => active(x) && x.status !== "Engaged") && (
          <details className="card">
            <summary>Refer unfilled demand to START</summary>
            <p>
              After reviewing the matches, explain why the available candidates
              cannot fill the remaining positions. This referral stays in the
              workspace. Training requires selection and consent and cannot
              guarantee placement.
            </p>
            <Form
              fields="*Gaps:Competency gaps|Training:Training needs"
              submit="Save referral"
              onSave={(v) =>
                save(
                  [
                    {
                      ...v,
                      kind: "Referral",
                      name: r.name,
                      link: id,
                      org: r.org,
                      status: training[0],
                    },
                  ],
                  "START referral created",
                  "START referrals",
                  id,
                )
              }
            />
          </details>
        )}
      {admin && stage >= 3 && stage < 6 && <Matching r={r} recs={recs} />}
      <section className="card">
        <h3>Requirement history</h3>
        {list("Activity")
          .filter((x) => x.link === id)
          .map((x) => (
            <p key={x.id}>
              {showDate(x.When)} · {actor(x.Actor)} · {x.name}
            </p>
          ))}
        <small>Initial record · {r.id}</small>
      </section>
    </>
  );
}
function Matching({ r, recs }: { r: Row; recs: Row[] }) {
  const { list, save } = useStore();
  const [q, set] = useState("");
  return (
    <section>
      <h2>Candidate matching</h2>
      <p>
        Profiles are ordered by matching criteria. Check availability,
        qualifications and skill gaps before recommending anyone.
      </p>
      <input
        placeholder="Search skills or candidates"
        aria-label="Search candidates"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {demo
        .search(r, list("Candidate"))
        .filter(({ candidate }) =>
          Object.values(candidate)
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
        )
        .map(({ candidate: c, details }) => {
          const existing = recs.find((x) => x.candidate === c.id);
          return (
            <article className="card" key={c.id}>
              <Title row={c} />
              <Facts row={details} />
              {existing && existing.status !== "Unavailable" ? (
                <span className="pill">{existing.status}</span>
              ) : c.Consent === "Yes" && c.Availability === "Available" ? (
                <Form
                  fields="*Notes:Notes for the client, including what to check"
                  submit="Approve & recommend"
                  onSave={(v) =>
                    save(
                      [
                        {
                          ...r,
                          status:
                            r.status === stages[5] ? stages[5] : stages[4],
                        },
                        {
                          ...existing,
                          ...v,
                          kind: "Recommendation",
                          candidate: c.id,
                          name: c.name,
                          org: r.org,
                          link: r.id,
                          status: "Recommended",
                          Skills: c.Skills,
                          Years: c.Years,
                          Qualifications: c.Qualifications,
                          ...Object.fromEntries(
                            Object.entries(details).map(([k, val]) => [
                              "Check " + k,
                              val,
                            ]),
                          ),
                        },
                      ],
                      "Recommended " + c.name,
                    )
                  }
                />
              ) : (
                <p>Requires availability and sharing consent.</p>
              )}
            </article>
          );
        })}
    </section>
  );
}
export function Recommendations({ request }: { request?: Row }) {
  const { list, save, admin } = useStore();
  return (
    <>
      <h3>Candidate recommendations</h3>
      <p>
        {admin
          ? "The client sees these profiles and your notes, and chooses whom to shortlist and select."
          : "Swetark reviewed these profiles against your requirement. Shortlisting and selecting records your choice here. No offer is sent, so confirm availability first."}
      </p>
      <List
        empty="No recommendations yet. After you submit a requirement, Swetark reviews it and adds suitable candidates here."
        rows={list("Recommendation").filter(
          (x) => !request || x.link === request.id,
        )}
      >
        {(x) => {
          const r = list("Requirement").find((v) => v.id === x.link)!;

          const count = list("Engagement").filter(
            (e) => e.link === r.id && e.status !== "Cancelled",
          ).length;
          return (
            <>
              <Title row={x} />
              <p>{r.name}</p>
              <Facts row={x} />
              <div className="row">
                {!request && (
                  <Link to="Requirement" id={r.id}>
                    Requirement
                  </Link>
                )}
                {!admin &&
                  active(r) &&
                  count < +r.Quantity &&
                  ["Recommended", "Shortlisted"].includes(x.status) && (
                    <>
                      {x.status === "Recommended" ? (
                        <button
                          className="primary"
                          onClick={() =>
                            save(
                              [
                                { ...x, status: "Shortlisted" },
                                { ...r, status: stages[5] },
                              ],
                              "Shortlisted " + x.name,
                            )
                          }
                        >
                          Shortlist
                        </button>
                      ) : (
                        <button
                          className="primary"
                          onClick={() => {
                            if (
                              confirm(
                                "Record this selection? No offer will be sent.",
                              )
                            )
                              save(
                                [
                                  { ...x, status: "Selected" },
                                  {
                                    ...r,
                                    status:
                                      count + 1 >= +r.Quantity
                                        ? "Approved"
                                        : "Organisation selection",
                                  },
                                  {
                                    kind: "Engagement",
                                    name: r.name,
                                    Chair: r.Chair || "",
                                    Professional: x.name,
                                    link: r.id,
                                    org: r.org,
                                    status: "Approved",
                                  },
                                ],
                                "Selected " + x.name,
                                "Engagements",
                              );
                          }}
                        >
                          Confirm selection
                        </button>
                      )}
                      <button
                        onClick={() =>
                          save(
                            [{ ...x, status: "Rejected" }],
                            "Rejected " + x.name,
                          )
                        }
                      >
                        Reject
                      </button>
                    </>
                  )}
              </div>
            </>
          );
        }}
      </List>
    </>
  );
}
export function Referrals() {
  const { list, save, admin, id } = useStore();
  return (
    <>
      <p>
        Swetark may refer a requirement to START training when available
        candidates cannot fill it. Swetark enters each update by hand.
        Participants must be interested, provisionally selected and give
        consent. Selection is never guaranteed.
      </p>
      <List
        empty={
          admin
            ? "No referrals yet. Start one from a requirement in Matching."
            : "No referrals yet. You don't need to do anything here unless Swetark refers one of your requirements."
        }
        rows={list("Referral").filter((x) => !id || x.link === id)}
      >
        {(x) => {
          const n = training.indexOf(x.status),
            r = list("Requirement").find((a) => a.id === x.link)!;
          return (
            <>
              <Title row={x} />
              <Link to="Requirement" id={x.link}>
                {r.name}
              </Link>
              <Facts row={x} />
              <progress max={training.length - 1} value={Math.max(n, 0)} />
              <p>{training.slice(0, n + 1).join(" → ")}</p>
              {active(r) &&
                stages.indexOf(r.status) < 6 &&
                n >= 0 &&
                n < 13 &&
                (admin ? n !== 11 : n === 11) && (
                  <>
                    <Form
                      fields={
                        (n === 2
                          ? "*Participant:Interested participant alias|"
                          : "") +
                        (n === 5 ? "*Consent:Participant consent|" : "") +
                        (n === 7 ? "*Completion:Training progress|" : "") +
                        (n === 9
                          ? "*Assessment:Passed assessment and practical review|"
                          : "") +
                        "Notes:Progress notes"
                      }
                      initial={x}
                      options={{
                        Consent: ["Confirmed"],
                        Completion: ["Complete"],
                        Assessment: ["Passed"],
                      }}
                      submit={"Confirm · " + training[n + 1]}
                      onSave={(v) => {
                        const changes: Row[] = [
                          { ...v, status: training[n + 1] },
                        ];
                        if (n === 12) {
                          const filled =
                            list("Engagement").filter(
                              (a) =>
                                a.link === r.id && a.status !== "Cancelled",
                            ).length + 1;
                          if (filled > +r.Quantity)
                            return "All positions are filled.";
                          changes.push(
                            {
                              ...r,
                              status:
                                filled === +r.Quantity
                                  ? "Approved"
                                  : "Organisation selection",
                            },
                            {
                              kind: "Engagement",
                              org: r.org,
                              name: r.name,
                              link: r.id,
                              Chair: r.Chair || "",
                              Professional: x.Participant,
                              status: "Approved",
                            },
                          );
                        }
                        save(changes, "START · " + training[n + 1]);
                      }}
                    />
                    <button
                      onClick={() =>
                        save(
                          [{ ...x, status: "Closed" }],
                          "Referral closed without placement",
                        )
                      }
                    >
                      Close without placement
                    </button>
                  </>
                )}
              {n >= 0 && n < 13 && stages.indexOf(r.status) >= 6 && (
                <p>Demand filled. Referral paused.</p>
              )}
              {n === 11 &&
                admin &&
                active(r) &&
                stages.indexOf(r.status) < 6 && (
                  <p>Awaiting organisation selection.</p>
                )}
            </>
          );
        }}
      </List>
    </>
  );
}
export function Engagements() {
  const { list, save, admin } = useStore();
  return (
    <List
      empty={
        admin
          ? "No engagements yet. One appears here when a client confirms a candidate."
          : "No engagements yet. One appears here when you confirm a candidate."
      }
      rows={list("Engagement")}
    >
      {(e) => {
        const r = list("Requirement").find((x) => x.id === e.link)!;
        return (
          <>
            <Title row={e} />
            <Facts row={e} />
            <Link to="Requirement" id={r.id}>
              View requirement
            </Link>
            {admin && active(e) && (
              <Form
                fields="Start:Start date|Notes:Notes and outcomes, shown to the client"
                initial={e}
                submit={
                  e.status === "Approved"
                    ? "Start engagement"
                    : "Complete engagement"
                }
                onSave={(v) => {
                  const status =
                    e.status === "Approved" ? "In progress" : "Completed";
                  const others = list("Engagement").filter(
                    (x) => x.link === r.id && x.id !== e.id,
                  );
                  const rows: Row[] = [{ ...v, status }];
                  if (others.length + 1 >= +r.Quantity)
                    rows.push({
                      ...r,
                      status: others.every((x) => x.status === "Completed")
                        ? status
                        : "In progress",
                    });
                  save(rows, e.Professional + " · " + status);
                }}
              />
            )}
          </>
        );
      }}
    </List>
  );
}
