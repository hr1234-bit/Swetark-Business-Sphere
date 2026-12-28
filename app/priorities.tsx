import { ArrowUpRight, CalendarDays } from "lucide-react";
import { active, type Row } from "./model";
import { useStore } from "./ui";

export function queueId(status: string, org: string) {
  return "queue:" + status + ":" + org;
}

export function Priorities({ scope }: { scope: string }) {
  const { list, admin, company, access } = useStore();
  const rows = (kind: string) =>
    list(kind).filter((row) => !scope || row.org === scope);
  const actions: {
    title: string;
    detail: string;
    page: string;
    id?: string;
  }[] = [];
  function queue(kind: string, status: string, title: string, page: string) {
    const n = rows(kind).filter((row) => row.status === status).length;
    if (n)
      actions.push({
        title,
        detail: n + " " + status.toLowerCase(),
        page,
        id: queueId(status, scope),
      });
  }
  if (admin) {
    queue("Organisation", "Pending", "Verify organisations", "Verification");
    queue("Requirement", "Submitted", "Review requirements", "Requirements");
    queue(
      "Service",
      "Submitted",
      "Review service requests",
      "Service requests",
    );
    if (!scope) queue("Enquiry", "New", "Read enquiries", "Inbox");
  } else {
    if (
      company.status === "Needs changes" &&
      access.session?.nav.flat().includes("Profile")
    )
      actions.push({
        title: "Update organisation details",
        detail: company.Remarks || "Swetark requested changes",
        page: "Profile",
      });
    queue(
      "Recommendation",
      "Recommended",
      "Review candidates",
      "Recommendations",
    );
    queue("Requirement", "Draft", "Finish requirements", "Requirements");
    if (
      !actions.length &&
      !rows("Requirement").length &&
      !rows("Service").length &&
      !["Suspended", "Expired"].includes(company.Membership)
    ) {
      actions.push({
        title: "Find a service",
        detail: "Choose a business challenge",
        page: "Explore",
      });
    }
  }
  const deadlines: {
    date: string;
    title: string;
    page: string;
    id?: string;
  }[] = [];
  function deadline(row: Row, date: string, page: string, id?: string) {
    if (
      date &&
      /^\d{4}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date))
    )
      deadlines.push({ date, title: row.name, page, id });
  }
  if (!admin) {
    if (company.Renewal)
      deadline(
        { name: "Membership renewal" },
        company.Renewal,
        "Membership details",
      );
    for (const task of rows("Task").filter(active))
      deadline(task, task.Target, "Chairs", task.Chair);
  }
  for (const service of rows("Service").filter(active))
    deadline(service, service.Target, "Service requests");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (const item of deadlines
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 2)) {
    const due = new Date(item.date + "T00:00:00");
    const when = due.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: due.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
    actions.push({
      ...item,
      detail:
        due < today
          ? "Overdue · " + when
          : due.getTime() === today.getTime()
            ? "Due today"
            : "Due " + when,
    });
  }
  if (!actions.length) return null;
  return (
    <section className="card priorities">
      <h3>{admin ? "Review queue" : "Next actions"}</h3>
      {actions.map(({ title, detail, page, id }, i) => (
        <a
          className="priority"
          key={i}
          href={
            "#" +
            encodeURIComponent(page) +
            (id ? "/" + encodeURIComponent(id) : "")
          }
        >
          <span>{title}</span>
          <small>{detail}</small>
          {i >= actions.length - Math.min(deadlines.length, 2) ? (
            <CalendarDays size={17} />
          ) : (
            <ArrowUpRight size={17} />
          )}
        </a>
      ))}
    </section>
  );
}
