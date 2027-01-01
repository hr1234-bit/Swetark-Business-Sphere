import { useEffect, useRef, useState } from "react";
import { ChevronDown, Settings } from "lucide-react";
import { useStore } from "./ui";
import { TourButton } from "./tour";
import s from "./profile.module.css";

function initials(name: string) {
  const words = name.split(/[\s@._-]+/).filter(Boolean);
  const pick = name.includes("@") ? words.slice(0, 1) : words;
  return (
    (pick[0]?.[0] ?? "") + (pick.length > 1 ? pick[pick.length - 1][0] : "")
  ).toUpperCase();
}

// Who is signed in, their role, and the only place that repeats the tour.
export function ProfileMenu() {
  const {
    access: { session },
  } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("hashchange", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("hashchange", close);
    };
  }, [open]);
  if (!session) return null;
  const { name, role, company, email } = session.profile;
  return (
    <div
      ref={box}
      className={s.profile}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        data-tour="profile"
        className={s.trigger}
        aria-label={"Profile, " + name + ", " + role}
        aria-expanded={open}
        aria-controls="profile-panel"
        onClick={() => setOpen(!open)}
      >
        <span className={s.avatar} aria-hidden="true">
          {initials(name)}
        </span>
        <span className={s.who}>
          <strong>{name}</strong>
          <small>{role}</small>
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id="profile-panel" className={s.panel}>
          <div className={s.card}>
            <span className={s.avatar} aria-hidden="true">
              {initials(name)}
            </span>
            <div>
              <strong>{name}</strong>
              {name !== email && email && <span>{email}</span>}
            </div>
          </div>
          <dl>
            <div>
              <dt>Role</dt>
              <dd>{role}</dd>
            </div>
            <div>
              <dt>Organisation</dt>
              <dd>{company}</dd>
            </div>
          </dl>
          <div className={s.links} onClick={() => setOpen(false)}>
            <TourButton />
            {(session.account === "Admin" || session.db.org) && (
              <a href="#Settings">
                <Settings size={17} aria-hidden="true" />
                Settings
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
