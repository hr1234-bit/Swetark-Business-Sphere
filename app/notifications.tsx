import { useState } from "react";
import { Bell, CheckCheck, MailOpen } from "lucide-react";
import { Link, List, useStore } from "./ui";
import type { Row } from "./model";
import type { Access } from "./session";

export function updates(access: Access, list: (kind: string) => Row[]) {
  const actor = access.session?.account + " · " + access.session?.loginId;
  const read = new Set(access.session?.readActivity);
  return list("Activity")
    .filter((row) => row.Actor !== actor)
    .slice(0, 100)
    .map(
      (row) =>
        ({ ...row, status: read.has(row.id) ? "Read" : "Unread" }) as Row,
    );
}

export function Notifications() {
  const { access, list, db } = useStore();
  const feed = updates(access, list);
  const unread = feed.filter((row) => row.status === "Unread");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function mark(ids: string[]) {
    setSaving(true);
    setError("");
    try {
      await access.commit({ action: "markRead", ids });
    } catch {
      setError("Could not update notifications. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  const records = new Map(db.rows.map((row) => [row.id, row]));
  const destinations: Record<string, string> = {
    Service: "Service requests",
    Recommendation: "Recommendations",
    Engagement: "Engagements",
    Organisation: "Membership details",
    Health: "Monthly reports",
    Task: "Chairs",
    Referral: "START referrals",
    Chair: "Chairs",
    Department: "Departments",
  };
  return (
    <>
      <section className="card spread">
        <div>
          <h2>
            {unread.length ? unread.length + " unread" : "You're up to date"}
          </h2>
          <p>Recent updates from Swetark and your organisation.</p>
        </div>
        {!!unread.length && (
          <button
            disabled={saving}
            onClick={() => mark(unread.map((row) => row.id))}
          >
            <CheckCheck size={17} />
            Mark all as read
          </button>
        )}
      </section>
      {error && (
        <p role="alert" className="formError">
          {error}
        </p>
      )}
      {!!feed.length && (
        <List rows={feed}>
          {(row) => {
            const linked = records.get(row.link);
            const requirement = linked?.kind === "Requirement";
            const destination =
              linked &&
              (requirement
                ? linked.status === "Draft"
                  ? "New requirement"
                  : "Requirement"
                : destinations[linked.kind]);
            const when = Date.parse(row.When);
            return (
              <>
                <div className="spread">
                  <div className="row">
                    {row.status === "Unread" ? (
                      <Bell size={16} />
                    ) : (
                      <MailOpen size={16} />
                    )}
                    <h3>{row.name}</h3>
                  </div>
                  <span className="pill" data-unread={row.status === "Unread"}>
                    {row.status}
                  </span>
                </div>
                {linked && (
                  <p>
                    {linked.name} {linked.status && " · " + linked.status}
                  </p>
                )}
                <small>
                  {Number.isNaN(when)
                    ? row.When
                    : new Date(when).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                </small>
                <div className="row">
                  {destination && (
                    <Link
                      to={destination}
                      id={requirement ? linked.id : undefined}
                    >
                      View {destination.toLowerCase()}
                    </Link>
                  )}
                  {row.status === "Unread" && (
                    <button disabled={saving} onClick={() => mark([row.id])}>
                      Mark as read
                    </button>
                  )}
                </div>
              </>
            );
          }}
        </List>
      )}
    </>
  );
}
