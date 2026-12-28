import type { Row } from "./model";

export const library = [
  {
    slug: "accounts",
    name: "Accounts Executive",
    Department: "Accounting and Finance",
    Skills: "Bookkeeping, reconciliation, Excel",
    Responsibilities:
      "Reconcile bank entries each week and flag missing documents before closing the month.",
    Outputs:
      "A reconciled ledger and a list of unresolved entries by the fifth working day.",
    Backup:
      "Keep the close checklist, reporting calendar and open items ready for the covering accountant.",
  },
  {
    slug: "payroll",
    name: "Payroll Coordinator",
    Department: "Human Resources",
    Skills: "Payroll processing, attendance reconciliation, Excel",
    Responsibilities:
      "Collect approved attendance changes, check deductions and prepare the monthly payroll run.",
    Outputs:
      "A payroll summary and a variance report for sign-off two days before payday.",
    Backup:
      "Document cut-off dates and the approval route. Keep employee data in authorised systems.",
  },
  {
    slug: "operations",
    name: "Operations Lead",
    Department: "Operations",
    Skills: "Scheduling, process design, vendor management",
    Responsibilities:
      "Assign incoming orders, confirm supplier dates and escalate anything likely to miss dispatch.",
    Outputs:
      "A daily dispatch list and a Friday review of delayed orders with a named owner for each.",
    Backup:
      "Maintain shift instructions, supplier contacts and a log of open escalations.",
  },
  {
    slug: "sales",
    name: "Sales Coordinator",
    Department: "Sales",
    Skills: "CRM, sales reporting, customer communication",
    Responsibilities:
      "Route new enquiries, follow up on quotations and update the sales pipeline.",
    Outputs:
      "A weekly pipeline report with the next action and follow-up date for every open deal.",
    Backup:
      "Record customer commitments and the next conversation in the shared CRM.",
  },
];

export function briefFor(id: string): Row | undefined {
  const example = library.find((item) => item.slug === id);
  if (example) {
    const { name, Department, Skills, Responsibilities, Outputs, Backup } =
      example;
    return {
      name,
      Department,
      Skills,
      Responsibilities,
      Outputs,
      Backup,
      Type: "Chair-based",
    };
  }
  const match = /^seasonal-(\d{1,4})-(\d{1,4})$/.exec(id);
  if (!match) return;
  const base = Number(match[1]),
    peak = Number(match[2]);
  if (peak <= base) return;
  return {
    Type: "Seasonal",
    Quantity: String(peak - base),
    Notes:
      "Current team of " +
      base +
      ". Peak workload requires " +
      peak +
      " people in total.",
  };
}
