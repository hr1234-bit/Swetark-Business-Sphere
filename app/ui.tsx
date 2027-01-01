import type { Access } from "./session";
import { Wordmark } from "./wordmark";
import { LocationFields } from "./location-fields";
import { emailError, emailPattern } from "./email";
import {
  createContext,
  useContext,
  useState,
  useId,
  Fragment,
  ReactNode,
} from "react";
import { Row, DB, split } from "./model";
import { ArrowLeft, Search, ChevronRight, Copy, Check } from "lucide-react";
export type Store = {
  db: DB;
  company: Row;
  admin: boolean;
  access: Access;
  requested: string;
  page: string;
  id: string;
  list: (kind: string) => Row[];
  go: (page: string, id?: string) => void;
  save: (data: Row[], message: string, to?: string, id?: string) => void;
  reset: () => void;
  startTour: () => void;
};
export const Context = createContext<Store | null>(null);
export function useStore() {
  return useContext(Context)!;
}
export function uid(prefix: string) {
  return prefix + "-" + crypto.randomUUID().slice(0, 8).toUpperCase();
}
// Show stored dates the way people read them. Other text is returned as is.
export function showDate(value: string) {
  const style: Intl.DateTimeFormatOptions | undefined = /^\d{4}-\d\d$/.test(
    value,
  )
    ? { month: "long", year: "numeric" }
    : /^\d{4}-\d\d-\d\d$/.test(value)
      ? { day: "numeric", month: "short", year: "numeric" }
      : /^\d{4}-\d\d-\d\dT/.test(value)
        ? { dateStyle: "medium", timeStyle: "short" }
        : undefined;
  if (!style) return value;
  const date = new Date(
    value.length === 7
      ? value + "-01T00:00:00"
      : value.length === 10
        ? value + "T00:00:00"
        : value,
  );
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", style);
}
const factLabels: Row = {
  Years: "Experience in years",
  Mode: "Work preference",
  Quantity: "Professionals required",
  Preferred: "Preferred skills",
  Employment: "Employment preference",
  Hours: "Working hours",
  Start: "Start date",
  Target: "Target date",
  Outputs: "Expected outputs",
  Capacity: "Existing capacity",
  Additional: "Additional capacity",
  Workload: "Monthly workload",
  Peak: "Peak workload",
  Backup: "Replacement and backup",
  Schedule: "Shift details",
  Unit: "Business unit",
  Owner: "Responsible person",
  Action: "Suggested action",
  Measure: "Quality measure",
  Result: "Actual result",
  Login: "Client ID",
  Review: "Review findings",
  Update: "Latest update",
  Consent: "Sharing consent",
  Solutions: "Suggested services",
  When: "Date and time",
  Actor: "Done by",
  Gaps: "Competency gaps",
  Training: "Training needs",
  Size: "Organisation size",
  Activity: "Business activity",
  Contact: "Contact person",
  Mobile: "Mobile number",
  "Check Availability": "Availability",
};
function factLabel(key: string) {
  return (
    factLabels[key] ||
    (key.startsWith("Check ") ? key.slice(6) + " match" : key)
  );
}
export function CopyValue({ value, label }: { value: string; label: string }) {
  const [feedback, setFeedback] = useState("");
  return (
    <span className="copyValue">
      <button
        type="button"
        aria-label={"Copy " + label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setFeedback("Copied");
          } catch {
            setFeedback("Select and copy the text manually.");
          }
        }}
      >
        {feedback === "Copied" ? <Check size={15} /> : <Copy size={15} />} Copy{" "}
        {label}
      </button>
      <small aria-live="polite">{feedback}</small>
    </span>
  );
}
export function BackHome() {
  return (
    <a className="backHome" href="#Home">
      <ArrowLeft size={15} aria-hidden="true" />
      Back to home
    </a>
  );
}
export function Brand() {
  return (
    <a className="brand" href="#Home" aria-label="Swetark BusinessSphere home">
      <Wordmark compact />
    </a>
  );
}
export function Link({
  to,
  id = "",
  children,
  primary = false,
}: {
  to: string;
  id?: string;
  children?: ReactNode;
  primary?: boolean;
}) {
  return (
    <a
      className={primary ? "primary" : "btn"}
      href={
        "#" + encodeURIComponent(to) + (id ? "/" + encodeURIComponent(id) : "")
      }
    >
      {children || to}
    </a>
  );
}
export function Facts({ row }: { row: Row }) {
  const facts = Object.entries(row).filter(
    ([k, v]) =>
      v &&
      !split(
        "org|id|kind|name|status|candidate|link|Acceptance|ServiceIds|Section",
      ).includes(k),
  );
  if (!facts.length) return null;
  return (
    <dl>
      {facts.map(([k, v]) => (
        <div key={k} data-long={/.{27}|\S{15}/.test(String(v)) || undefined}>
          <dt>{factLabel(k)}</dt>
          <dd>{showDate(v)}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Title({ row }: { row: Row }) {
  const { admin, list } = useStore();
  return (
    <div className="spread">
      <div>
        <small>
          {[
            row.kind !== "Activity" && row.id,
            admin &&
              row.org &&
              list("Organisation").find((o) => o.id === row.org)?.name,
            admin && row.link,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
        <h3>{showDate(row.name)}</h3>
      </div>
      {row.status && <span className="pill">{row.status}</span>}
    </div>
  );
}
export function List({
  rows,
  empty = "No records yet.",
  children,
}: {
  rows: Row[];
  empty?: string;
  children: (r: Row) => ReactNode;
}) {
  const { id, admin, list } = useStore();
  const [, initialStatus = "", initialOrg = ""] = id.startsWith("queue:")
    ? id.split(":")
    : [];
  const [org, chooseOrg] = useState(initialOrg);
  const organisations = admin ? list("Organisation") : [];
  const orgNames = new Map(organisations.map((o) => [o.id, o.name]));
  const [q, set] = useState(""),
    [page, next] = useState(0),
    [status, filter] = useState(initialStatus);
  const statuses = Array.from(
    new Set(rows.map((r) => r.status).filter(Boolean)),
  );
  if (status && !statuses.includes(status)) statuses.push(status);
  const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered = rows.filter((r) => {
    if ((org && r.org !== org) || (status && r.status !== status)) return false;
    if (!terms.length) return true;
    const haystack = [...Object.values(r), orgNames.get(r.org)]
      .join(" ")
      .toLowerCase();
    return terms.every((word) => haystack.includes(word));
  });
  const index = Math.min(page, Math.max(0, Math.ceil(filtered.length / 8) - 1));
  return (
    <>
      <div className="row tools">
        <Search size={18} />
        <input
          aria-label="Search records"
          type="search"
          placeholder="Search records"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            next(0);
          }}
        />
        {statuses.length > 0 && (
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              filter(e.target.value);
              next(0);
            }}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        {org && (
          <button
            onClick={() => {
              chooseOrg("");
              next(0);
            }}
          >
            {" "}
            {orgNames.get(org) || "Organisation"} &times;
          </button>
        )}
        {(q || status || org) && (
          <button
            onClick={() => {
              set("");
              filter("");
              chooseOrg("");
              next(0);
            }}
          >
            Clear filters
          </button>
        )}
        <small aria-live="polite">
          {filtered.length} {filtered.length === 1 ? "result" : "results"}
        </small>
      </div>
      {!filtered.length && (
        <div className="card">
          <p>
            {q || status || org
              ? "No records match these filters. Try a different name or clear the filters."
              : empty}
          </p>
        </div>
      )}
      {filtered.slice(index * 8, index * 8 + 8).map((r) => (
        <article key={r.id} className="card listItem">
          {children(r)}
        </article>
      ))}
      {filtered.length > 8 && (
        <div className="row">
          <button disabled={!index} onClick={() => next(index - 1)}>
            Previous
          </button>
          {index + 1} / {Math.ceil(filtered.length / 8)}
          <button
            disabled={(index + 1) * 8 >= filtered.length}
            onClick={() => next(index + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </>
  );
}

export type Options = Record<string, string[]>;
export function Form({
  fields,
  initial = {},
  options = {},
  sections = {},
  submit = "Save changes",
  onSave,
  draft = false,
  agreement,
  extra,
}: {
  fields: string;
  initial?: Row;
  options?: Options;
  sections?: Record<string, string>;
  submit?: string;
  onSave: (r: Row, draft: boolean) => unknown;
  draft?: boolean;
  agreement?: ReactNode;
  extra?: (r: Row) => string;
}) {
  const formId = useId();
  const [error, report] = useState("");
  const [values, set] = useState(initial);
  const keys = split(fields + (extra?.(values) || "")).filter(Boolean);
  const hasLocation =
    keys.includes("*Country") &&
    keys.includes("*State") &&
    keys.includes("*City");
  return (
    <form
      className="fields"
      onInput={() => report("")}
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        const partial =
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
          "draft";
        const data = { ...values };
        for (const key in data) data[key] = data[key].trim();
        if (partial && !data.name) {
          report("Add a title to save your draft.");
          return;
        }
        if (
          !partial &&
          keys.some((k) => k.startsWith("*") && !data[k.slice(1).split(":")[0]])
        ) {
          report("Complete all required fields with non-blank values.");
          return;
        }
        if (
          partial &&
          Array.from(e.currentTarget.elements).some(
            (el) =>
              el instanceof HTMLInputElement &&
              (el.validity.badInput || (el.value && !el.validity.valid)) &&
              !el.reportValidity(),
          )
        )
          return;
        const issue = onSave(data, partial);
        if (typeof issue === "string") report(issue);
      }}
    >
      {keys.map((f) => {
        const required = f.startsWith("*"),
          [key, label = key] = f.replace(/^\*/, "").split(":"),
          choices = options[key];
        if (key === "Acceptance" && agreement) {
          const consent = choices[0];
          return (
            <div className="full" key={key}>
              {agreement}
              <label className="consent">
                <input
                  name={key}
                  type="checkbox"
                  value={consent}
                  checked={values[key] === consent}
                  required={required}
                  onChange={(e) =>
                    set({ ...values, [key]: e.target.checked ? consent : "" })
                  }
                />
                {consent} *
              </label>
            </div>
          );
        }
        if (hasLocation && (key === "State" || key === "City")) return null;
        if (hasLocation && key === "Country") {
          return (
            <Fragment key={key}>
              {sections[key] && <h4 className="full">{sections[key]}</h4>}
              <LocationFields
                values={values}
                change={(fields) =>
                  set((previous) => ({ ...previous, ...fields }))
                }
              />
            </Fragment>
          );
        }
        const type =
          (
            {
              Email: "email",
              Website: "url",
              Mobile: "tel",
              Quantity: "number",
              Years: "number",
              Start: "date",
              Target: "date",
              Renewal: "date",
              Month: "month",
              Capacity: "number",
              Additional: "number",
            } as Row
          )[key] || "text";
        const props = {
          name: key,
          required,
          value: values[key] || "",
          onChange: (
            e: React.ChangeEvent<
              HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
            >,
          ) => set({ ...values, [key]: e.target.value }),
        };
        return (
          <Fragment key={key}>
            {sections[key] && <h4 className="full">{sections[key]}</h4>}
            <label>
              {label}
              {required ? " *" : ""}
              {choices && choices[0] !== "+" ? (
                <select {...props}>
                  <option value="">Select…</option>
                  {choices.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : [
                  "Notes",
                  "Description",
                  "Responsibilities",
                  "Outputs",
                  "Action",
                  "Solutions",
                  "Review",
                  "Remarks",
                  "Update",
                ].includes(key) ? (
                <textarea {...props} maxLength={1800} />
              ) : (
                <>
                  <input
                    {...props}
                    type={type}
                    min={key === "Quantity" ? 1 : 0}
                    max={type === "number" ? 10000 : undefined}
                    title={
                      key === "Email"
                        ? emailError
                        : key === "Mobile"
                          ? "Enter 7 to 15 digits with an optional leading +"
                          : undefined
                    }
                    maxLength={key === "Email" ? 254 : 200}
                    list={choices ? formId + key : undefined}
                    pattern={
                      key === "Email"
                        ? emailPattern
                        : key === "Mobile"
                          ? "[+]?[0-9](?: *[0-9]){6,14}"
                          : key === "Quarter"
                            ? "[0-9]{4}-Q[1-4]"
                            : undefined
                    }
                  />
                  {choices && (
                    <datalist id={formId + key}>
                      {choices.slice(1).map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </datalist>
                  )}
                </>
              )}
            </label>
          </Fragment>
        );
      })}
      {error && (
        <p role="alert" className="formError full">
          {error}
        </p>
      )}
      <div className="row full">
        <button className="primary">{submit}</button>
        {draft && (
          <button formNoValidate value="draft">
            Save draft
          </button>
        )}
        {keys.some((f) => f.startsWith("*")) && <small>* Required</small>}
      </div>
    </form>
  );
}
export { profile, profileOptions } from "./registration-data";
