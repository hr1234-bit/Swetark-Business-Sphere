import { Overview } from "./solutions";
import { publicOnly } from "./site-mode";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  Armchair,
  UsersRound,
  ChartNoAxesCombined,
  Plus,
  Linkedin,
  Instagram,
  Youtube,
} from "lucide-react";
import { Header, companyPages } from "./header";
import { Wordmark } from "./wordmark";
import { library } from "./briefs";
import s from "./home.module.css";

const paths = [
  {
    title: "Managed chairs",
    text: "Define a continuing responsibility",
    Icon: Armchair,
    link: "Chair-based solutions",
  },
  {
    title: "Hiring & staffing",
    text: "Estimate seasonal staffing needs",
    Icon: UsersRound,
    link: "capacity",
  },
  {
    title: "Business reviews",
    text: "Track performance and risks",
    Icon: ChartNoAxesCombined,
    link: "Business growth",
  },
];

function RoleLibrary({
  selected,
  choose,
}: {
  selected: number;
  choose: (index: number) => void;
}) {
  const role = library[selected];
  return (
    <section id="roles" className={s.section}>
      <div className={s.wrap}>
        <div className={s.label}>Role library</div>
        <h2>What does each role cover?</h2>
        <p className={s.intro}>
          Choose a role to see its responsibilities, deadlines and handover
          plan.
        </p>
        <div className={s.library}>
          <div className={s.options} role="group" aria-label="Choose a role">
            {library.map((item, i) => (
              <button
                key={item.slug}
                aria-pressed={selected === i}
                onClick={() => choose(i)}
              >
                <span>0{i + 1}</span>
                {item.name}
                <ArrowRight size={19} />
              </button>
            ))}
          </div>
          <article className={s.sheet} aria-live="polite">
            <div className={s.sheetHead}>
              <span>{role.Department}</span>
              <span>Role brief / 0{selected + 1}</span>
            </div>
            <h3>{role.name}</h3>
            <dl>
              {[
                ["Work", role.Responsibilities],
                ["Delivery", role.Outputs],
                ["Handover", role.Backup],
              ].map(([title, body]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{body}</dd>
                </div>
              ))}
            </dl>
            <a
              href={publicOnly ? "#capacity" : "#Login/" + role.slug}
              className={s.black}
            >
              {publicOnly ? "Plan team size" : "Use this brief"}{" "}
              <ArrowUpRight size={17} />
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}

function Capacity({ plan, update }: PlanningProps) {
  const { base, peak } = plan;
  const valid = [base, peak].every((n) => /^\d{1,4}$/.test(n));
  const extra = Math.max(0, Number(peak) - Number(base));
  const width =
    valid && +peak > 0
      ? Math.min(100, (100 * Number(base)) / Number(peak))
      : 100;
  return (
    <section id="capacity" className={s.planner}>
      <div className={s.wrap}>
        <div>
          <div className={s.label}>Capacity planner</div>
          <h2>Plan for peak demand.</h2>
          <p>
            Enter your usual team size and the total you’ll need at your
            busiest. We’ll calculate how many extra people to plan for.
          </p>
        </div>
        <div className={s.calc}>
          <div className={s.numbers}>
            <label>
              Usual team size
              <input
                type="number"
                min="0"
                max="9999"
                value={base}
                inputMode="numeric"
                onChange={(e) => update({ ...plan, base: e.target.value })}
              />
            </label>
            <label>
              Peak team size
              <input
                type="number"
                min="0"
                max="9999"
                value={peak}
                inputMode="numeric"
                onChange={(e) => update({ ...plan, peak: e.target.value })}
              />
            </label>
          </div>
          <div className={s.output}>
            {valid && extra > 0 && (
              <div aria-hidden="true" className={s.breakdown}>
                <div className={s.meter}>
                  <span style={{ width: width + "%" }} />
                </div>
                <div className={s.legend}>
                  <span>Current team · {Number(base)}</span>
                  <span>Extra cover · {extra}</span>
                </div>
              </div>
            )}
            <div role="group" aria-live="polite">
              {valid ? (
                <>
                  <div className={s.result}>
                    <b>{extra}</b>
                    {extra === 1 ? "additional person" : "additional people"}
                  </div>
                  {extra > 0 ? (
                    <a
                      className={s.black}
                      href={
                        publicOnly
                          ? "#Contact Us"
                          : "#Login/seasonal-" + base + "-" + peak
                      }
                    >
                      {publicOnly ? "Discuss staffing" : "Plan seasonal cover"}{" "}
                      <ArrowRight size={17} />
                    </a>
                  ) : (
                    <p>Your usual team already covers that headcount.</p>
                  )}
                </>
              ) : (
                <p>Enter whole numbers between 0 and 9,999 in both fields.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
const questions = [
  [
    "Can I hire directly instead of setting up a chair?",
    "Yes. For a full-time or part-time hire, describe the skills, location, start date and working arrangement you need.",
  ],
  [
    "Can several people share one responsibility?",
    "Yes. A shared chair can describe one set of outputs for multiple professionals. Record who covers which hours and where the next person picks up the work.",
  ],
  [
    "How do I know when a role needs to change?",
    "Review missed deadlines, recurring exceptions and workload each month in Business Health. Use the quarterly SWOT review to give each improvement an owner and a due date.",
  ],
  [
    "What happens when I use a brief?",
    publicOnly
      ? "Use the brief to identify responsibilities, deliverables and handover needs. Contact Swetark to discuss the role and your staffing estimate."
      : "Sign in with your Client ID. The brief opens as an editable requirement. You can save a draft before submitting it for internal review. Submitting a brief does not send hiring messages.",
  ],
];
export function usePlanning() {
  const [plan, update] = useState({
    selected: 0,
    base: "6",
    peak: "20",
    challenge: "",
  });
  return { plan, update };
}
type PlanningProps = ReturnType<typeof usePlanning>;
export function Explore({ plan, update }: PlanningProps) {
  return (
    <div className={s.home}>
      <Header />
      <main>
        <Overview
          selected={plan.challenge}
          select={(challenge) => update({ ...plan, challenge })}
        />
        <nav aria-label="Business solutions" className={s.paths}>
          <div className={s.wrap}>
            {paths.map(({ title, text, Icon, link }) => (
              <a key={title} href={"#" + link}>
                <Icon size={29} strokeWidth={1.4} />
                <span>
                  <strong>{title}</strong>
                  {text}
                </span>
                <ArrowUpRight size={18} />
              </a>
            ))}
          </div>
        </nav>
        <RoleLibrary
          selected={plan.selected}
          choose={(selected) => update({ ...plan, selected })}
        />
        <Capacity plan={plan} update={update} />
        <section className={s.faq} id="questions">
          <div className={s.wrap}>
            <div>
              <div className={s.label}>Common questions</div>
              <h2>Before you begin.</h2>
              <a className={s.textLink} href="#How it works">
                How BusinessSphere works <ArrowUpRight size={16} />
              </a>
            </div>
            <div>
              {questions.map(([q, a]) => (
                <details key={q}>
                  <summary>
                    {q}
                    <Plus size={19} />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
export function Footer({ current }: { current?: string }) {
  return (
    <footer className={s.footer} id="contact">
      <div className={s.wrap}>
        <div className={s.directory}>
          <div>
            <Wordmark compact />
            <p>Swetark Group · GIFT City, Gujarat</p>
            <div className={s.social}>
              {(
                [
                  [
                    "LinkedIn",
                    "https://www.linkedin.com/company/swetark-consultancy-services",
                    Linkedin,
                  ],
                  [
                    "Instagram",
                    "https://www.instagram.com/swetark_group",
                    Instagram,
                  ],
                  ["YouTube", "https://www.youtube.com/@teamswetark", Youtube],
                ] as const
              ).map(([label, url, Icon]) => (
                <a
                  key={label}
                  href={url}
                  aria-label={label}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon size={18} />
                </a>
              ))}
            </div>
          </div>
          <div>
            <strong>BusinessSphere</strong>
            <a href="#roles">Role library</a>
            <a href="#capacity">Capacity planner</a>
            <a href="#Professional services">Services</a>
            <a href="#Membership">Membership</a>
          </div>
          <div>
            <strong>Swetark Group</strong>
            {companyPages
              .filter((label) => label !== current)
              .map((label) => (
                <a key={label} href={"#" + label}>
                  {label}
                </a>
              ))}
          </div>
          <div>
            <strong>{publicOnly ? "Information" : "Workspace"}</strong>
            {publicOnly ? (
              <a href="#How it works">How it works</a>
            ) : (
              <a href="#Login">Open workspace</a>
            )}
            <a href="#questions">Questions</a>
          </div>
          <div>
            <strong>Talk to Swetark</strong>
            <a href="mailto:info@swetark.com">info@swetark.com</a>
            <a href="tel:+916352730431">+91 63527 30431</a>
          </div>
        </div>
        <div className={s.legal}>
          <span>© {new Date().getFullYear()} Swetark BusinessSphere</span>
          <a href="#Privacy">Privacy</a>
          <a href="#Terms">Terms</a>
          <a href={current ? "#top" : "#Explore"}>
            {current ? "Home" : "Back to top"} <ArrowUp size={14} />
          </a>
        </div>
      </div>
    </footer>
  );
}
