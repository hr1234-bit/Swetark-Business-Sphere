import { useState } from "react";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { groups, type Row } from "./model";
import { useStore, BackHome } from "./ui";
import { publicOnly } from "./site-mode";
import h from "./home.module.css";
import s from "./solutions.module.css";

function matches(challenge: Row, offerings: Row[]) {
  const linked = new Set(
    (challenge.ServiceIds || "").split("|").filter(Boolean),
  );
  const names = (challenge.Solutions || "")
    .toLowerCase()
    .split(",")
    .map((name) => name.trim());
  return offerings.filter(
    (item) => linked.has(item.id) || names.includes(item.name.toLowerCase()),
  );
}

export function Overview({
  selected,
  select,
}: {
  selected: string;
  select: (id: string) => void;
}) {
  const { list } = useStore();
  const challenges = list("Challenge");
  const choice = challenges.find((item) => item.id === selected);
  const suggestions = choice ? matches(choice, list("Offering")) : [];
  return (
    <section id="Explore" className={s.overview}>
      <div className={h.wrap}>
        <BackHome />
        <div className={s.intro}>
          <div>
            <div className={h.label}>About BusinessSphere</div>
            <h1>
              What does your <em>business need?</em>
            </h1>
            <p>
              Swetark BusinessSphere helps organisations plan hiring, assign
              ongoing responsibilities and review business performance. Start
              with a challenge or browse the services available for review.
            </p>
            <a className={h.textLink} href="#How it works">
              How it works <ArrowUpRight size={16} />
            </a>
          </div>
          <div className={s.finder}>
            <label htmlFor="challenge">Find a service</label>
            <select
              id="challenge"
              value={selected}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose a business challenge</option>
              {challenges.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <div aria-live="polite">
              {!choice ? (
                <p>
                  Choose the issue you want to address to see related services.
                </p>
              ) : suggestions.length ? (
                <>
                  <p>Options to consider</p>
                  <ul>
                    {suggestions.map((item) => (
                      <li key={item.id}>{item.name}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>
                  No services are linked to this challenge yet. Browse the full
                  catalogue.
                </p>
              )}
            </div>
            <a
              className={h.black}
              href={
                "#Professional services" +
                (choice && suggestions.length
                  ? "/" + encodeURIComponent(choice.id)
                  : "")
              }
            >
              {choice && suggestions.length
                ? "Review these services"
                : "Browse all services"}
              <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

const process = [
  [
    "Describe your organisation",
    publicOnly
      ? "Describe your departments, current team and the business challenges you want to address."
      : "Create an ID and complete your profile. Record your departments, current team and the business challenges you want to address.",
  ],
  [
    "Define the work",
    "Start with a role brief or a seasonal headcount estimate. Set the skills, responsibilities, dates and expected results.",
  ],
  [
    "Review the options",
    "Review the requirement with Swetark. Your team can compare recommendations and agree who will cover the work.",
  ],
  [
    "Track results",
    "Review outputs and handovers in your workspace. Use the monthly business health report and quarterly SWOT review to decide what to improve.",
  ],
];
const chairs = [
  [
    "Dedicated chair",
    "Give one professional responsibility for recurring work. For an accounting chair, that could mean a reconciled ledger every Friday.",
  ],
  [
    "Shared chair",
    "Split the work between professionals. Record which tasks each person owns, when work changes hands and who reviews it.",
  ],
  [
    "Seasonal cover",
    "Plan extra help for a busy month. A team that grows from six to twenty needs fourteen additional people for that period.",
  ],
];

export function Guide({ chair }: { chair: boolean }) {
  return (
    <div className={s.guide}>
      <p>
        {chair
          ? "A chair defines the work that stays with your organisation when people change. Document the output, the deadline and the backup plan before choosing an arrangement."
          : "Follow a requirement from the first conversation to a review of the results."}
      </p>
      <ol>
        {(chair ? chairs : process).map(([name, text], i) => (
          <li key={name}>
            <span>0{i + 1}</span>
            <h2>{name}</h2>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <div className={s.next}>
        <a className="primary" href="#roles">
          Browse role briefs <ArrowRight size={16} />
        </a>
        <a className={h.textLink} href="#capacity">
          Plan seasonal cover <ArrowUpRight size={16} />
        </a>
      </div>
    </div>
  );
}

export function Catalogue() {
  const {
    page,
    id,
    list,
    admin,
    access: { session },
  } = useStore();
  const growth = page === "Business growth";
  const categories = growth ? groups.slice(2) : groups;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const challenge = !growth && list("Challenge").find((item) => item.id === id);
  const all = list("Offering");
  const offered = challenge ? matches(challenge, all) : all;
  const entries = offered.filter(
    (item) =>
      categories.includes(item.Category) &&
      (!category || item.Category === category) &&
      [item.name, item.Category, item.Description]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className={s.catalogue}>
      <p>
        {growth
          ? "Explore ways to review business health, prepare for investment or enter a new market."
          : "Browse hiring, managed roles, business reviews and expansion services."}{" "}
        {!publicOnly && "Requests are reviewed before any work is agreed."}
      </p>
      {challenge && (
        <div className={s.selection}>
          <strong>{challenge.name}</strong>
          <a href="#Professional services">Show all services</a>
        </div>
      )}
      <div className={s.filters}>
        <label>
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search services"
            placeholder="Search services"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories
            .filter(
              (group) =>
                !challenge || offered.some((item) => item.Category === group),
            )
            .map((group) => (
              <option key={group}>{group}</option>
            ))}
        </select>
      </div>
      <p role="status">
        {entries.length
          ? entries.length + " service" + (entries.length === 1 ? "" : "s")
          : "No matching services. Try a different search or category."}
      </p>
      {!entries.length && (category || query) && (
        <button
          onClick={() => {
            setQuery("");
            setCategory("");
          }}
        >
          Clear filters
        </button>
      )}
      <div className={s.lists}>
        {categories.map((group) => {
          const options = entries.filter((item) => item.Category === group);
          return options.length ? (
            <section key={group}>
              <h2>{group}</h2>
              <ul>
                {options.map((item) => (
                  <li key={item.id}>
                    {admin || publicOnly ? (
                      <span>{item.name}</span>
                    ) : (
                      <a
                        href={
                          "#Service requests/" + encodeURIComponent(item.id)
                        }
                        aria-label={"Request " + item.name}
                      >
                        <span>
                          {item.name}
                          {item.Description && (
                            <small>{item.Description}</small>
                          )}
                        </span>
                        <ArrowUpRight size={17} aria-hidden="true" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null;
        })}
      </div>
      {!publicOnly && !admin && !!entries.length && (
        <p>
          {session
            ? "Select a service to prepare a request in your workspace."
            : "Choose a service, then sign in or create an ID to prepare a request."}{" "}
          You can review it before submitting.
        </p>
      )}
    </div>
  );
}
