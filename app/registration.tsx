import { useRef, useState, useEffect, type ReactNode } from "react";
import { Check, Plus, ArrowLeft, ArrowRight } from "lucide-react";
import { Form, useStore } from "./ui";
import type { Row } from "./model";
import { briefFor } from "./briefs";
import { completion, QuestionFields } from "./reports";
import {
  chairFields,
  chairModels,
  departmentFields,
  memberFields,
  memberOptions,
  profile,
  profileOptions,
  questions,
  steps,
  type Registration,
} from "./registration-data";
import s from "./registration.module.css";

type Collection = "departments" | "chairs" | "team";
const entries = {
  departments: {
    name: "department",
    fields: departmentFields,
    prompt:
      "Which departments make up your organisation? Add each one that applies, including its lead if known.",
  },
  chairs: {
    name: "chair",
    fields: chairFields,
    prompt:
      "Which roles keep each department running? A chair is an ongoing responsibility, such as payroll or financial reporting.",
  },
  team: {
    name: "team member",
    fields: memberFields,
    prompt:
      "Who will work with you? Adding a person saves their details. You can issue their login from Team after registration.",
  },
};

export default function RegistrationWizard({
  returnId,
  notices,
}: {
  returnId: string;
  notices: ReactNode;
}) {
  const { access, list, go } = useStore();
  const { session } = access;
  const [draft, setDraft] = useState<Registration>(
    () =>
      session?.registration ?? {
        step: 0,
        profile: {},
        answers: {},
        departments: [],
        chairs: [],
        team: [],
        planId: "",
        returnId,
      },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, edit] = useState<number | null>(null);
  const [saved, setSaved] = useState(!!session?.registration);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    function leave(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  const heading = useRef<HTMLHeadingElement>(null);
  const { step, answers, departments, chairs, team } = draft;
  const names = (kind: string) => list(kind).map((r) => r.name);
  const collection: Collection | undefined =
    step === 2
      ? "departments"
      : step === 3
        ? "chairs"
        : step === 4
          ? "team"
          : undefined;
  const options = {
    departments: { name: ["+", ...names("Function")] },
    chairs: {
      name: ["+", ...names("Template")],
      Department: departments.map((d) => d.name),
      Model: chairModels,
    },
    team: memberOptions,
  };

  function change(patch: Partial<Registration>) {
    setDraft((current) => ({ ...current, ...patch }));
    setSaved(false);
    setDirty(true);
    setError("");
  }
  async function store(patch: Partial<Registration>, finish = false) {
    if (busy) return;
    const registration = { ...draft, ...patch, returnId };
    setBusy(true);
    setError("");
    const origin = location.hash;
    try {
      await access.commit({ action: "registration", registration, finish });
      setDirty(false);
      if (finish) {
        if (location.hash === origin) {
          if (briefFor(returnId)) go("New requirement", returnId);
          else if (list("Offering").some((r) => r.id === returnId))
            go("Service requests", returnId);
          else go("Dashboard");
        }
        return;
      }
      setDraft(registration);
      edit(null);
      setSaved(true);
      if (registration.step !== step)
        requestAnimationFrame(() => {
          heading.current?.focus({ preventScroll: true });
          heading.current?.scrollIntoView({ block: "start" });
        });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function updateList(key: Collection, index: number, item?: Row) {
    const rows = [...draft[key]];
    const original = rows[index];
    if (item) rows[index] = item;
    else rows.splice(index, 1);
    const patch: Partial<Registration> = { [key]: rows };
    if (key === "departments" && original) {
      const linked = chairs.some((c) => c.Department === original.name);
      if (linked && !item) {
        setError("Move or remove the chairs in this department first.");
        return;
      }
      if (linked && item)
        patch.chairs = chairs.map((c) =>
          c.Department === original.name ? { ...c, Department: item.name } : c,
        );
    }
    void store(patch);
  }
  const plan = list("Plan").find((p) => p.id === draft.planId);
  const last = step === steps.length - 1;

  return (
    <section
      className={s.wizard}
      aria-label="Organisation setup"
      data-registration-dirty={dirty}
      onChangeCapture={() => setDirty(true)}
    >
      <ol
        data-tour="steps"
        className={s.steps}
        aria-label="Registration progress"
      >
        {steps.map((name, i) => (
          <li
            key={name}
            aria-current={i === step ? "step" : undefined}
            data-done={i < step}
          >
            <span>{i < step ? <Check size={15} /> : i + 1}</span>
            <span>{name}</span>
          </li>
        ))}
      </ol>
      <div data-tour="progress" className={s.progress}>
        <span>
          Step {step + 1} of {steps.length}{" "}
          {step + 1 < steps.length && (
            <span className={s.upNext}>Next up is {steps[step + 1]}</span>
          )}
        </span>
        <span role="status">
          {busy
            ? "Saving…"
            : dirty
              ? "Unsaved changes"
              : editing !== null
                ? "Editing entry"
                : saved
                  ? "Last step saved"
                  : step > 0
                    ? "Unsaved changes"
                    : ""}
        </span>
      </div>
      <h2 data-tour="form" ref={heading} tabIndex={-1}>
        {steps[step]}
      </h2>
      <fieldset disabled={busy} className={s.body}>
        {step === 0 && (
          <>
            <p>
              Start with the organisation and its primary contact. We’ll save
              each step so you can return with the same ID.
            </p>
            <Form
              agreement={notices}
              sections={{
                name: "About the organisation",
                Country: "Location",
                Contact: "Primary contact",
              }}
              fields={profile + "|*Acceptance:Terms and privacy notice"}
              initial={{
                ...draft.profile,
                Email: draft.profile.Email || session?.email || "",
              }}
              options={{
                ...profileOptions,
                Acceptance: ["I accept the terms and privacy notice"],
              }}
              submit="Save and continue"
              onSave={(r) =>
                store({
                  profile: r,
                  step: 1,
                  answers: {
                    ...answers,
                    "Team size":
                      profileOptions.Size.indexOf(r.Size) < 2 ? r.Size : "51+",
                  },
                })
              }
            />
          </>
        )}
        {step === 1 && (
          <>
            <p>
              Tell us about your goals and challenges. These answers are
              optional and self-declared. We’ve carried over your team size from
              Profile.
            </p>
            <div className={s.completion}>
              <progress value={completion(answers)} max="100" />
              <span>{completion(answers)}% answered</span>
            </div>
            {questions.map(([title, ...items], i) => (
              <details className={s.questions} key={title} open={i === 0}>
                <summary>
                  {title}
                  <small>
                    {items.filter((q) => answers[q.split("/")[0]]).length} /{" "}
                    {items.length}
                  </small>
                </summary>
                <div className={s.answers}>
                  <QuestionFields
                    i={i}
                    v={answers}
                    set={(v) => change({ answers: v })}
                    fromProfile
                  />
                </div>
              </details>
            ))}
          </>
        )}
        {collection && (
          <>
            <p>{entries[collection].prompt}</p>
            {collection === "chairs" && !departments.length ? (
              <p className={s.note}>
                Each chair belongs to a department. Go back to add a department,
                or continue without chairs.
              </p>
            ) : (
              <>
                {draft[collection].map((item, i) => (
                  <div className={s.record} key={i}>
                    <div>
                      <strong>{item.name}</strong>
                      <small>
                        {[
                          item.Lead,
                          item.Department,
                          item.Model,
                          item.Email,
                          item.Role,
                          item.status,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                    <div className="row">
                      <button
                        type="button"
                        disabled={editing !== null}
                        onClick={() => {
                          edit(i);
                          setError("");
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={editing !== null}
                        onClick={() => {
                          if (
                            confirm(
                              "Remove " + item.name + " from registration?",
                            )
                          )
                            updateList(collection, i);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
                {editing === null ? (
                  <button
                    className={s.add}
                    type="button"
                    onClick={() => {
                      edit(draft[collection].length);
                      setError("");
                    }}
                  >
                    <Plus size={17} />
                    Add {entries[collection].name}
                  </button>
                ) : (
                  <div className={s.editor}>
                    <div className="spread">
                      <h3>
                        {draft[collection][editing] ? "Edit" : "Add"}{" "}
                        {entries[collection].name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            dirty &&
                            !window.confirm("Discard changes to this entry?")
                          )
                            return;
                          setDirty(false);
                          edit(null);
                          setError("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                    <Form
                      fields={entries[collection].fields}
                      options={options[collection]}
                      initial={
                        draft[collection][editing] ??
                        (collection === "chairs" && departments.length === 1
                          ? { Department: departments[0].name }
                          : collection === "team"
                            ? { Role: "Team member", status: "Active" }
                            : {})
                      }
                      submit={"Save " + entries[collection].name}
                      onSave={(r) => updateList(collection, editing, r)}
                    />
                  </div>
                )}
              </>
            )}
          </>
        )}
        {last && (
          <>
            <p>
              Choose the plan you’d like Swetark to review. Membership stays
              pending until approved. No payment is taken.
            </p>
            <div
              className={s.plans}
              role="radiogroup"
              aria-label="Membership plan"
            >
              {list("Plan").map((p) => (
                <label key={p.id}>
                  <span>
                    <input
                      type="radio"
                      name="plan"
                      value={p.id}
                      checked={draft.planId === p.id}
                      onChange={() => change({ planId: p.id })}
                    />
                    {p.name}
                  </span>
                  {p.Features && <span>{p.Features}</span>}
                  {p.Reports && <span>Reports · {p.Reports}</span>}
                  {p.Support && <span>Support · {p.Support}</span>}
                  <small>{p.Pricing || "Pricing to be announced"}</small>
                </label>
              ))}
            </div>
            <h3>Review your registration</h3>
            <dl className={s.review}>
              {[
                draft.profile.name + " · " + draft.profile.Email,
                completion(answers) + "% answered",
                ...[departments, chairs, team].map(
                  (rows) => rows.map((r) => r.name).join(", ") || "None added",
                ),
              ].map((text, i) => (
                <div key={i}>
                  <dt>{steps[i]}</dt>
                  <dd>{text}</dd>
                  <button
                    type="button"
                    aria-label={"Edit " + steps[i]}
                    onClick={() => store({ step: i })}
                  >
                    Edit
                  </button>
                </div>
              ))}
            </dl>
          </>
        )}
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
        {step > 0 && editing === null && (
          <div className={s.controls}>
            <button type="button" onClick={() => store({ step: step - 1 })}>
              <ArrowLeft size={16} />
              Back
            </button>
            {!saved && (
              <button type="button" onClick={() => store({})}>
                Save progress
              </button>
            )}
            {last ? (
              <button
                type="button"
                className="primary"
                disabled={!plan}
                onClick={() => store({}, true)}
              >
                Finish registration <Check size={16} />
              </button>
            ) : (
              <button
                type="button"
                className="primary"
                onClick={() => store({ step: step + 1 })}
              >
                {collection && !draft[collection].length
                  ? "Continue without " +
                    (collection === "team" ? "team members" : collection)
                  : "Save and continue"}{" "}
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </fieldset>
    </section>
  );
}
