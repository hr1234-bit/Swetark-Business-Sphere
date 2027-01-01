import { useState } from "react";
import { areas, groups, quadrants, Row, split } from "./model";
import { Facts, Form, Link, List, Title, showDate, useStore } from "./ui";
import { questions } from "./registration-data";
import { ViewOnly } from "./help";
export const completion = (r: Row = {}) =>
  Math.round(
    (100 *
      questions.flatMap((s) => s.slice(1)).filter((q) => r[q.split("/")[0]])
        .length) /
      36,
  );
export function QuestionFields({
  i,
  v,
  set,
  fromProfile = false,
}: {
  i: number;
  v: Row;
  set: (value: Row) => void;
  fromProfile?: boolean;
}) {
  const pains = useStore().list("Challenge"),
    chosen = (v.Challenges || "").split("|").filter(Boolean);
  return (
    <>
      {" "}
      {questions[i].slice(1).map((q) => {
        const [k, ...opts] = q.split("/");
        if (fromProfile && k === "Team size")
          return <p key={k}>Team size · {v[k]} (from Profile)</p>;
        if (k === "Target region" && v["New markets?"] !== "Yes")
          return v["New markets?"] === "No" ? (
            <p key={k}>Region · Not applicable</p>
          ) : null;
        return opts.length ? (
          <label key={k}>
            {k}
            <select
              name={k}
              value={v[k] || ""}
              onChange={(e) =>
                set({
                  ...v,
                  [k]: e.target.value,
                  ...(k === "New markets?"
                    ? {
                        "Target region": e.target.value === "No" ? "N/A" : "",
                      }
                    : {}),
                })
              }
            >
              <option value="">Skip</option>
              {opts.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ) : (
          <div key={k} className="grid2">
            {pains.map((r) => (
              <label key={r.id}>
                <input
                  type="checkbox"
                  checked={chosen.includes(r.name)}
                  onChange={(e) =>
                    set({
                      ...v,
                      Challenges: (e.target.checked
                        ? [...chosen, r.name]
                        : chosen.filter((x) => x !== r.name)
                      ).join("|"),
                    })
                  }
                />
                {r.name}
              </label>
            ))}
          </div>
        );
      })}
    </>
  );
}
const sections = split(
  "Organisation|Goals|Challenges|Capabilities|Support type|Systems|Growth|Working together",
);
// Offer the next quarter and the previous seven, newest first.
function quarters(saved?: string) {
  const now = new Date();
  const latest = now.getFullYear() * 4 + Math.floor(now.getMonth() / 3) + 1;
  const recent = Array.from(
    { length: 9 },
    (_, i) => Math.floor((latest - i) / 4) + "-Q" + (((latest - i) % 4) + 1),
  );
  return saved && !recent.includes(saved) ? [saved, ...recent] : recent;
}
export function Know() {
  const { access } = useStore();
  return access.session?.member ? <KnowAnswers /> : <KnowForm />;
}
function KnowAnswers() {
  const v = useStore().list("KYO")[0] || {};
  return (
    <>
      <ViewOnly />
      {questions.map(([title, ...fields], n) => (
        <section className="card" key={title}>
          <h3>
            {n + 1}. {sections[n]}
          </h3>
          <dl>
            {fields
              .map((q) => q.split("/")[0])
              .map((k) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>
                    {(v[k] || "").split("|").filter(Boolean).join(", ") ||
                      "Not answered"}
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </>
  );
}
function KnowForm() {
  const { list, save } = useStore(),
    old = list("KYO")[0] || {};
  const [v, set] = useState<Row>(old),
    [i, step] = useState(Number(old.Section || 0));
  const pains = list("Challenge"),
    chosen = (v.Challenges || "").split("|").filter(Boolean);
  const suggestions = new Set([
    ...pains.filter((r) => chosen.includes(r.name)).map((r) => r.Category),
    ...(v.Functions ? [groups[0]] : []),
    ...(v.Support ? [groups[3]] : []),
    ...(v.Systems ? [groups[2]] : []),
    ...(v.Arrangement === "Managed chair" ? [groups[1]] : []),
  ]);
  function persist(n: number) {
    save(
      [
        {
          ...v,
          id: old.id || "KYO-" + (v.id || crypto.randomUUID()),
          kind: "KYO",
          name: "Know Your Organisation",
          Section: String(n),
        },
      ],
      "Business answers saved",
    );
    step(n);
  }
  return (
    <>
      <p>Understand Your Challenges. Discover Your Growth Opportunities.</p>
      <section className="card">
        <h3>{completion(v)}% complete · Optional, self-declared answers</h3>
        <progress value={completion(v)} max={100} />
        <div className="row">
          {questions.map((s, n) => (
            <button
              className="tabChoice"
              aria-pressed={i === n}
              key={s[0]}
              onClick={() => step(n)}
            >
              {n + 1}. {sections[n]} ·{" "}
              {s.slice(1).filter((q) => v[q.split("/")[0]]).length}/
              {s.length - 1}
            </button>
          ))}
        </div>
        <h2>{questions[i][0]}</h2>
        <QuestionFields i={i} v={v} set={set} />
        <div className="row">
          <button
            className={i === questions.length - 1 ? "primary" : ""}
            onClick={() => persist(i)}
          >
            Save progress
          </button>
          {i < questions.length - 1 && (
            <button className="primary" onClick={() => persist(i + 1)}>
              Save & continue
            </button>
          )}
        </div>
      </section>
      <section className="card">
        <h3>Possible services</h3>
        <p>
          {Array.from(suggestions).join(" · ") ||
            "Choose challenges or support needs for suggestions."}
        </p>
        {pains
          .filter((p) => chosen.includes(p.name))
          .map((p) => (
            <p key={p.id}>
              {p.name} → {p.Solutions}
            </p>
          ))}
        <Link to="Growth opportunities" />
      </section>
    </>
  );
}
function Review({ r }: { r: Row }) {
  const { admin, save } = useStore();
  return admin && r.status === "Submitted" ? (
    <Form
      fields="*Review:Review findings, shown to the client"
      initial={r}
      submit="Record review"
      onSave={(v) =>
        save([{ ...v, status: "Reviewed" }], "Reviewed " + showDate(r.name))
      }
    />
  ) : null;
}
export function Health() {
  const { admin, page, list, save, id } = useStore();
  const reports = list("Health")
    .filter((x) => !admin || x.status !== "Draft")
    .sort((a, b) => b.name.localeCompare(a.name));
  const r = reports.find((x) => x.id === id);
  const ratings = split("Needs attention|Stable|Strong");
  return (
    <>
      <p>
        Self-reported monthly monitoring only. A comprehensive Swetark Business
        University Business Health Report requires a separate professional
        assessment.
      </p>
      {!admin && page === "Business health" && (
        <>
          <Link to="Monthly reports" />
          <article className="card">
            <h3>Monthly review</h3>
            <Form
              key={id}
              fields="*Month"
              initial={{
                Month:
                  r?.name ||
                  [
                    new Date().getFullYear(),
                    String(new Date().getMonth() + 1).padStart(2, "0"),
                  ].join("-"),
                ...r,
                name: r?.name || "Monthly",
              }}
              extra={() => areas.map((a) => "|*" + a).join("")}
              options={Object.fromEntries(areas.map((a) => [a, ratings]))}
              draft
              submit="Submit review"
              onSave={(v, d) => {
                if (
                  !v.Month ||
                  reports.some((a) => a.name === v.Month && a.id !== v.id)
                )
                  return "Choose a new month or edit its existing report.";
                save(
                  [
                    {
                      ...v,
                      Review: "",
                      kind: "Health",
                      name: v.Month,
                      status: d ? "Draft" : "Submitted",
                    },
                  ],
                  "Monthly review saved",
                  "Monthly reports",
                );
              }}
            />
          </article>
          <h3>Trend · areas rated strong out of {areas.length}</h3>
          {reports
            .filter((x) => x.status !== "Draft")
            .slice(0, 6)
            .map((x) => (
              <div key={x.id}>
                {showDate(x.name)} ·{" "}
                {areas.filter((a) => x[a] === "Strong").length}
                <progress
                  max={areas.length}
                  value={areas.filter((a) => x[a] === "Strong").length}
                />
              </div>
            ))}
        </>
      )}
      {!admin && page !== "Business health" && (
        <Link primary to="Business health">
          New monthly review
        </Link>
      )}
      <List
        empty={
          admin
            ? undefined
            : "No monthly reports yet. Rate each area once a month to build a trend."
        }
        rows={reports}
      >
        {(x) => (
          <>
            <Title row={x} />
            <Facts row={x} />
            {areas
              .filter((a) => x[a] === "Needs attention")
              .map((a) => (
                <p key={a}>
                  {a} ·{" "}
                  {a === "Receivables"
                    ? "Review overdue invoices and assign follow-ups."
                    : "Assign an owner and compare weekly results against this month’s baseline."}
                </p>
              ))}
            {!admin && (
              <Link
                primary={x.status === "Draft"}
                to="Business health"
                id={x.id}
              >
                {x.status === "Draft" ? "Resume" : "Edit"}
              </Link>
            )}
            <Review r={x} />
            <button
              onClick={(e) => {
                const el = e.currentTarget.closest("article")!;
                el.classList.add("print");
                window.print();
                el.classList.remove("print");
              }}
            >
              Print / Save PDF
            </button>
          </>
        )}
      </List>
    </>
  );
}
export function Swot() {
  const { admin, list, save, id } = useStore(),
    rows = list("SWOT");
  const current = rows.find((x) => x.id === id);
  const now = new Date(),
    [q, set] = useState(
      current?.Quarter ||
        rows[0]?.Quarter ||
        now.getFullYear() + "-Q" + (1 + Math.floor(now.getMonth() / 3)),
    );
  const [year, num] = q.split("-Q"),
    previous = +num === 1 ? +year - 1 + "-Q4" : year + "-Q" + (+num - 1);
  const [org, choose] = useState("");
  const scoped = rows.filter((r) => !org || r.org === org);
  return (
    <>
      <p>Quarterly self-assessment · For internal review.</p>
      {!admin && (
        <details key={q + ":" + rows.length} className="card" open={!!current}>
          <summary>{current ? "Edit finding" : "Add SWOT finding"}</summary>
          <Form
            fields="*Quarter|*Unit:Business unit|*Category|*name:Description|Priority|Impact|Action:Suggested action|Owner:Responsible person|Target:Target date|Progress"
            initial={current || { Quarter: q, Progress: "Open" }}
            options={{
              Quarter: quarters(current?.Quarter),
              Category: quadrants,
              Priority: split("High|Medium|Low"),
              Progress: split("Open|In progress|Complete"),
            }}
            onSave={(v) => {
              save(
                [{ ...v, Review: "", kind: "SWOT", status: "Submitted" }],
                "Finding saved",
                "SWOT",
              );
              set(v.Quarter);
            }}
          />
        </details>
      )}
      {admin && (
        <label>
          Organisation
          <select value={org} onChange={(e) => choose(e.target.value)}>
            <option value="">All</option>
            {list("Organisation").map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Review quarter
        <select value={q} onChange={(e) => set(e.target.value)}>
          {Array.from(new Set([q, ...rows.map((x) => x.Quarter)])).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <div className="grid2">
        {quadrants.map((cat, i) => (
          <section className={"card quadrant q" + i} key={cat}>
            <h3>{cat}</h3>
            {[q, previous].map((period) => (
              <div key={period}>
                <small>
                  {period} · entries{" "}
                  {
                    scoped.filter(
                      (x) => x.Category === cat && x.Quarter === period,
                    ).length
                  }
                </small>
                {scoped
                  .filter((x) => x.Category === cat && x.Quarter === period)
                  .map((x) => (
                    <article key={x.id}>
                      <Title row={x} />
                      <Facts row={x} />
                      {!x.Action && (
                        <p>
                          {
                            [
                              "Document and replicate",
                              "Plan a corrective action",
                              "Test with a pilot",
                              "Prepare a fallback",
                            ][i]
                          }
                        </p>
                      )}
                      {admin ? (
                        <Review r={x} />
                      ) : (
                        <Link to="SWOT" id={x.id}>
                          Edit
                        </Link>
                      )}
                    </article>
                  ))}
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
