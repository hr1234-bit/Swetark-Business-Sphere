export type Row = Record<string, string>;
export type DB = {
  rows: Row[];
  org: string;
  clientOrgs?: Record<string, string>;
};
export const split = (s: string) => s.split("|");
export const departments = split(
  "Accounting and Finance|Taxation|Human Resources|Administration|Sales|Marketing|Business Development|Operations|Procurement|Supply Chain|Information Technology|Legal and Compliance|Governance|Research and Business Intelligence|Customer Service|Management and Leadership",
);
export const chairs = split(
  "Accounting Executive|Accounts Receivable Executive|Accounts Payable Executive|Taxation Associate|Payroll Executive|Financial Reporting Associate|MIS Executive|Finance Manager|Virtual CFO",
);
export const types = split(
  "Full-time|Part-time|Freelance|Project|Temporary|Seasonal|Shared|Chair-based|Professional team|Managed business process|Virtual department|Specialised advisory",
);
export const stages = split(
  "Draft|Submitted|Under review|Matching|Recommendations available|Organisation selection|Approved|In progress|Completed|Closed",
);
export const training = split(
  "Vacancy identified|Competencies mapped|Interested participants identified|Expressions of interest invited|Shortlisted|Preliminary selection|Training consent recorded|Custom training|Assessment|Practical training|Capability confirmed|Employer review|Selected|Engaged",
);
export const areas = split(
  "Sales|Revenue|Cash flow|Receivables|Staff availability|Retention|Skills coverage|Efficiency|Work completion|Customer satisfaction|Compliance|Technology|Growth prospects|Risk controls",
);
export const quadrants = split("Strengths|Weaknesses|Opportunities|Threats");
export const groups = [
  "Human capital",
  "Chairs & departments",
  "Business strengthening",
  "Growth & strategy",
];
const catalogue = [
  "Full-time recruitment|Part-time recruitment|Freelance resources|Seasonal capacity|Temporary replacement|Shared professionals|Employee training",
  "Dedicated chairs|Shared chairs|Fractional executives|Managed teams|Outsourced processes|Virtual departments|Next Gen GCC",
  "Business DNA Assessment|SWOT Analysis|Business Health Reports|Business Risk Analysis|Leadership and Team Architecture|Product and Service Positioning|Digital Business Identity|Business Valuation|Three-Year Growth Blueprint|Investor Readiness|Growth Recommendation Reports",
  "Research|Market intelligence|Business development|Marketing support|Domestic expansion|International expansion|Strategic partnerships|Business mentoring|Funding exploration",
];
const pain = [
  "Employee turnover|Recruitment difficulty|Excessive manpower costs|Seasonal capacity shortages|Lack of qualified professionals",
  "Dependence on individual employees|Delayed accounting|Inadequate reporting|Poor operational efficiency|Missing SOPs|Lack of management dashboards",
  "Compliance challenges|Weak internal controls|Business stagnation|Technology gaps|Leadership limitations|Business continuity risks",
  "Lack of business intelligence|Poor marketing|Weak sales|Funding challenges|Lack of business development resources|International expansion challenges",
];
const solutions: Record<string, string> = {
  "Employee turnover":
    "Employee training, Temporary replacement, Managed teams",
  "Recruitment difficulty":
    "Full-time recruitment, Part-time recruitment, Shared professionals",
  "Excessive manpower costs":
    "Shared chairs, Fractional executives, Outsourced processes",
  "Seasonal capacity shortages":
    "Seasonal capacity, Temporary replacement, Shared professionals",
  "Lack of qualified professionals":
    "Full-time recruitment, Employee training, Fractional executives",
  "Dependence on individual employees":
    "Shared chairs, Employee training, Managed teams",
  "Delayed accounting": "Dedicated chairs, Outsourced processes",
  "Inadequate reporting": "Business Health Reports, Business DNA Assessment",
  "Poor operational efficiency": "Business DNA Assessment, Managed teams",
  "Missing SOPs": "Business Risk Analysis, Business DNA Assessment",
  "Lack of management dashboards":
    "Business Health Reports, Market intelligence",
  "Compliance challenges": "Business Risk Analysis, Fractional executives",
  "Weak internal controls":
    "Business Risk Analysis, Leadership and Team Architecture",
  "Business stagnation": "SWOT Analysis, Three-Year Growth Blueprint",
  "Technology gaps": "Business DNA Assessment, Digital Business Identity",
  "Leadership limitations":
    "Business mentoring, Leadership and Team Architecture",
  "Business continuity risks":
    "Business Risk Analysis, Temporary replacement, Managed teams",
  "Lack of business intelligence": "Research, Market intelligence",
  "Poor marketing": "Marketing support, Digital Business Identity",
  "Weak sales": "Business development, Marketing support",
  "Funding challenges":
    "Funding exploration, Investor Readiness, Business Valuation",
  "Lack of business development resources":
    "Business development, Shared professionals",
  "International expansion challenges":
    "International expansion, Market intelligence, Strategic partnerships",
};
export const networks = split(
  "START|PartnerSphere|Business University|Growth Support Services|Business Integration Systems|Next Gen GCC|Market Miner|Global Growth Partners|Fund Management and Wealth Creation",
);
export function seed(): DB {
  const org = "ORG-101";
  const rows: Row[] = [];
  function add(kind: string, name: string, data: Row = {}, scope = org) {
    rows.push({
      kind,
      name,
      org: scope,
      id: kind + "-" + (100 + rows.length),
      ...data,
    });
  }
  add("Organisation", "Aarav Precision Works", {
    id: org,
    Industry: "Manufacturing",
    City: "Ahmedabad",
    Country: "India",
    State: "Gujarat",
    Contact: "Meera Shah",
    Designation: "Director",
    Email: "meera@example.test",
    Mobile: "0000000000",
    Size: "51–200",
    Activity: "Precision components",
    Type: "MSME",
    status: "Verified",
    Plan: "Professional",
    Membership: "Active",
  });
  add(
    "Organisation",
    "Riverstone Advisory",
    {
      id: "ORG-102",
      Industry: "Consulting",
      status: "Pending",
      Plan: "Foundation",
      Membership: "Pending",
    },
    "ORG-102",
  );
  add("Department", departments[0]);
  add("Department", "Marketing");
  add("Chair", chairs[0], {
    Department: departments[0],
    Model: "Managed",
    Responsibilities: "Reconcile ledgers and prepare monthly accounts",
    Outputs: "Month-end close pack",
    Capacity: "2",
  });
  add("Requirement", "Accounts Executive", {
    id: "BS-1001",
    Department: departments[0],
    Skills: "Tally, GST, Excel",
    Location: "Ahmedabad",
    Quantity: "3",
    Type: "Full-time",
    Years: "2",
    Qualifications: "BCom",
    Mode: "On-site",
    status: stages[4],
  });
  add("Requirement", "Marketing Associate", {
    id: "BS-1002",
    Department: "Marketing",
    Skills: "Digital marketing, CRM",
    Mode: "Remote",
    Location: "Remote",
    Quantity: "1",
    Type: "Freelance",
    status: stages[3],
  });
  add(
    "Requirement",
    "Taxation Associate",
    {
      id: "BS-1003",
      Skills: "GST, TDS",
      Type: "Seasonal",
      Quantity: "4",
      status: "Submitted",
    },
    "ORG-102",
  );
  ["Diya Patel", "Ishan Rao", "Neha Sen"].forEach((n, i) =>
    add(
      "Candidate",
      n,
      {
        id: "C-" + i,
        Skills: ["Tally, Excel, GST", "Excel, GST, SAP", "CRM, SEO"][i],
        Qualifications: i === 2 ? "MBA" : "BCom",
        Years: String(i + 2),
        Location: i ? "Mumbai" : "Ahmedabad",
        Mode: i ? "Hybrid" : "On-site",
        Type: i === 2 ? "Freelance" : "Full-time",
        Availability: i === 2 ? "Unavailable" : "Available",
        Consent: "Yes",
      },
      "",
    ),
  );
  add("Recommendation", "Diya Patel", {
    link: "BS-1001",
    candidate: "C-0",
    status: "Recommended",
    Skills: "Tally, Excel, GST",
    Years: "2",
    Qualifications: "BCom",
    Notes: "Ledger experience aligns. Confirm start date.",
  });
  add("Referral", "Marketing Associate", {
    link: "BS-1002",
    Gaps: "Campaign reporting and CRM",
    Participant: "Participant D04",
    Consent: "Confirmed",
    Training: "CRM practicum",
    status: training[7],
  });
  add("Health", "2026-10", {
    ...Object.fromEntries(
      areas.map((a, i) => [a, i % 3 ? "Stable" : "Needs attention"]),
    ),
    status: "Reviewed",
  });
  add("Health", "2026-11", {
    ...Object.fromEntries(
      areas.map((a, i) => [
        a,
        i === 3 ? "Needs attention" : i % 2 ? "Strong" : "Stable",
      ]),
    ),
    status: "Submitted",
  });
  quadrants.forEach((Category, i) =>
    add(
      "SWOT",
      [
        "Repeat customers",
        "Slow collections",
        "Regional distribution",
        "Material cost volatility",
      ][i],
      {
        Quarter: "2026-Q4",
        Unit: "Operations",
        Category,
        Owner: "Meera",
        Priority: "High",
        Progress: "Open",
        Action: [
          "Launch loyalty interviews",
          "Schedule weekly reminders",
          "Interview distributors",
          "Compare alternative suppliers",
        ][i],
        status: "Submitted",
      },
    ),
  );
  add("Service", "Business DNA Assessment", {
    status: "Under review",
    Notes: "Review operations before expansion",
  });
  add("Activity", "Recommendation available for Accounts Executive", {
    When: "Initial recommendation",
    Actor: "Admin",
  });
  groups.forEach((Category, i) => {
    split(catalogue[i]).forEach((n) => add("Offering", n, { Category }, ""));
    split(pain[i]).forEach((n) =>
      add(
        "Challenge",
        n,
        {
          Category,
          Solutions: solutions[n],
        },
        "",
      ),
    );
  });
  split("Foundation|Essential|Professional|Enterprise").forEach((n, i) =>
    add(
      "Plan",
      n,
      {
        Features: [
          "Organisation profile",
          "Profile and requirements",
          "Chairs and requirements",
          "Multi-team planning",
        ][i],
        Reports: [
          "Self-review",
          "Monthly tracking",
          "Health and SWOT",
          "Consolidated reviews",
        ][i],
        Support: [
          "Self-service",
          "Enquiry",
          "Review request",
          "Coordination request",
        ][i],
        Pricing: "Pricing to be announced",
      },
      "",
    ),
  );
  departments.forEach((n) => add("Function", n, {}, ""));
  chairs.forEach((n) => add("Template", n, { Department: departments[0] }, ""));
  networks.forEach((n) =>
    add("Integration", n, { status: "Disconnected" }, ""),
  );
  for (const problem of rows.filter((r) => r.kind === "Challenge"))
    problem.ServiceIds = problem.Solutions.split(", ")
      .map(
        (name) =>
          rows.find((r) => r.kind === "Offering" && r.name === name)?.id || "",
      )
      .join("|");
  return { org, rows };
}
export const foundationId = seed().rows.find(
  (r) => r.kind === "Plan" && r.name === "Foundation",
)!.id;
export const active = (r: Row) =>
  !["Closed", "Completed", "Cancelled", "Withdrawn", "Draft"].includes(
    r.status,
  );
const tokens = (s = "") =>
  s
    .toLowerCase()
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
export function compare(r: Row, c: Row) {
  const skills = tokens(c.Skills);
  const result: Row = {};
  for (const key of ["Skills", "Preferred", "Qualifications"]) {
    const wanted = tokens(r[key]),
      available = key === "Qualifications" ? tokens(c[key]) : skills;
    if (wanted.length)
      result[key] = wanted
        .map((x) => x + (available.includes(x) ? " ✓" : " (check)"))
        .join(", ");
  }
  for (const key of ["Location", "Mode", "Type", "Employment"])
    if (r[key])
      result[key] =
        (c[key] || "Unknown") +
        (r[key].toLowerCase() === c[key]?.toLowerCase()
          ? " ✓"
          : " · check against " + r[key]);
  if (r.Years)
    result.Experience =
      c.Years + " years " + (+c.Years >= +r.Years ? "✓" : "· below " + r.Years);
  result.Availability = c.Availability;
  return result;
}
export interface Provider {
  search: (requirement: Row, pool: Row[]) => { candidate: Row; details: Row }[];
  prepare: (
    programme: string,
    record: Row,
  ) => { programme: string; id: string; live: false };
}
export const demo: Provider = {
  search: (r, pool) =>
    pool
      .map((candidate) => ({ candidate, details: compare(r, candidate) }))
      .sort(
        (a, b) =>
          Object.values(b.details).join("").split("✓").length -
          Object.values(a.details).join("").split("✓").length,
      ),
  prepare: (programme, r) => ({ programme, id: r.id, live: false }),
};
