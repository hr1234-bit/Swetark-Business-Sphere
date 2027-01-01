"use client";

import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Menu,
  LockKeyhole,
  X,
  Compass,
  ListOrdered,
  Layers,
  BriefcaseBusiness,
  Armchair,
  ChartNoAxesCombined,
  BookOpen,
  Calculator,
} from "lucide-react";
import { useStore } from "./ui";
import { Wordmark } from "./wordmark";
import { ProfileMenu } from "./profile";
import { publicOnly, accountOrigin, publicSignup } from "./site-mode";
import s from "./home.module.css";

export const companyPages = ["About Us", "Vision", "CEO Message", "Contact Us"];
const navigation = [
  {
    title: "BusinessSphere",
    links: [
      ["Explore", "About BusinessSphere", Compass],
      ["How it works", "How it works", ListOrdered],
      ["Membership", "Membership", Layers],
    ],
  },
  {
    title: "Solutions",
    links: [
      ["Professional services", "Professional services", BriefcaseBusiness],
      ["Chair-based solutions", "Chair-based solutions", Armchair],
      ["Business growth", "Business growth services", ChartNoAxesCombined],
    ],
  },
  {
    title: "Planning tools",
    links: [
      ["roles", "Role library", BookOpen],
      ["capacity", "Capacity planner", Calculator],
    ],
  },
] as const;

export function Header({
  current,
  briefId,
}: {
  current?: string;
  briefId?: string;
}) {
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const {
    requested,
    access: { session, mode },
  } = useStore();
  const registering = session && session.account !== "Admin" && !session.db.org;
  const showWorkspace =
    (current !== "Account access" || !!accountOrigin) &&
    current !== "Login" &&
    current !== "Register";
  const workspace = publicOnly
    ? accountOrigin
      ? accountOrigin + "/#Login"
      : "#Account%20access"
    : registering
      ? "#Register"
      : briefId
        ? "#Login/" + briefId
        : session
          ? "#Dashboard"
          : "#Login";
  const workspaceLabel = registering
    ? "Resume setup"
    : session
      ? "Dashboard"
      : "Sign in";
  const showStart =
    (publicOnly ? publicSignup : mode === "verified" || mode === "local") &&
    !session &&
    current !== "Login" &&
    current !== "Register" &&
    current !== "Forgot password" &&
    current !== "Membership";

  const [open, setOpen] = useState(false);
  const [explore, setExplore] = useState(false);
  const close = () => {
    setExplore(false);
    setOpen(false);
  };
  useEffect(() => {
    if (!open && !explore) return;
    function outside(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) close();
    }
    if (open)
      header.current
        ?.querySelector<HTMLElement>("nav a")
        ?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, explore]);
  return (
    <header
      ref={header}
      className={s.header}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && (open || explore)) {
          (open ? toggle : trigger).current?.focus();
          close();
        }
      }}
    >
      <div className={s.wrap}>
        <a href="#top" aria-label="BusinessSphere home" onClick={close}>
          <Wordmark compact />
        </a>
        <nav
          id="public-links"
          aria-label="BusinessSphere"
          className={open ? s.expanded : ""}
        >
          {companyPages.map((label) => (
            <a
              key={label}
              href={"#" + label}
              aria-current={current === label ? "page" : undefined}
              onClick={close}
            >
              {label}
            </a>
          ))}
          {publicOnly && showStart && (
            <a
              className={s.mobileOnly}
              href={accountOrigin + "/#Register"}
              onClick={close}
            >
              Create account
            </a>
          )}
          {showWorkspace && ((!publicOnly && showStart) || !!session) && (
            <a className={s.mobileOnly} href={workspace} onClick={close}>
              {workspaceLabel}
            </a>
          )}
          <div
            className={s.explore}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setExplore(false);
            }}
          >
            <button
              ref={trigger}
              data-tour="explore"
              type="button"
              aria-expanded={explore}
              aria-controls="explore-links"
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setExplore(true);
                  requestAnimationFrame(() =>
                    header.current
                      ?.querySelector<HTMLElement>("#explore-links a")
                      ?.focus(),
                  );
                }
              }}
              onClick={() => setExplore(!explore)}
            >
              Explore <ChevronDown size={15} />
            </button>
            {/* Share one list across breakpoints so the first render is independent of viewport size. */}
            <div id="explore-links" className={s.directoryMenu}>
              {navigation.map(({ title, links }) => (
                <div key={title} className={s.linkGroup}>
                  <span>{title}</span>
                  {links.map(([target, label, Icon]) => (
                    <a
                      key={target}
                      href={"#" + target}
                      onClick={close}
                      aria-current={
                        requested === target ? "location" : undefined
                      }
                    >
                      <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                      {label}
                    </a>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </nav>
        <div className={s.actions}>
          {publicOnly && !accountOrigin && current === "Account access" && (
            <span
              className={s.locked}
              role="link"
              aria-disabled="true"
              aria-describedby="login-status"
            >
              <LockKeyhole size={15} aria-hidden="true" /> Sign in
            </span>
          )}
          {publicOnly && showStart && (
            <a
              data-tour="create"
              className={s.desktop}
              href={accountOrigin + "/#Register"}
              onClick={close}
            >
              Create account
            </a>
          )}
          {showWorkspace && (
            <a
              href={workspace}
              data-tour="workspace"
              className={
                publicOnly || (!session && !showStart) ? s.black : s.desktop
              }
              onClick={close}
            >
              {workspaceLabel}
            </a>
          )}
          {showStart && !publicOnly && (
            <a
              data-tour="create"
              className={s.black}
              href="#Register"
              onClick={close}
            >
              Create account <ArrowUpRight size={17} />
            </a>
          )}
          <ProfileMenu />
          <button
            ref={toggle}
            data-tour="menu"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="public-links"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
