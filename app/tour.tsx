"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Route, X } from "lucide-react";
import { useStore } from "./ui";
import { publicOnly, publicSignup } from "./site-mode";
import s from "./tour.module.css";

export type TourName = "visitor" | "setup" | "client" | "admin";
type Step = {
  title: string;
  text: string;
  // The first visible match is highlighted. Without one, the card is centred.
  target?: string;
  // A menu page. On small screens the workspace menu opens for this step.
  menu?: string;
};

export const tourPage = {
  visitor: "Home",
  setup: "Register",
  client: "Dashboard",
  admin: "Dashboard",
} as const;

const again = "[data-tour=start]";
const tours: Record<TourName, Step[]> = {
  visitor: [
    {
      title: "New to BusinessSphere?",
      text: "Here is how to get started. It takes less than a minute, and you can leave at any time.",
    },
    {
      title: "See what we offer",
      text: "Explore opens our services, membership plans, role library and team size calculator.",
      target: "[data-tour=explore], [data-tour=menu]",
    },
    {
      title: "Create your account",
      text: "Click here and enter your email. Open the link we send you, then choose a password.",
      target: "[data-tour=create]",
    },
    {
      title: "What happens next",
      text: "Register your organisation, then tell us who you need. Swetark reviews each request and recommends people.",
    },
    {
      title: "Already registered?",
      text: "Sign in with your email and password. On a phone, the link is in this menu.",
      target: "[data-tour=workspace], [data-tour=menu]",
    },
    {
      title: "You are ready to start",
      text: "Click this button whenever you want to see the tour again.",
      target: again,
    },
  ],
  setup: [
    {
      title: "Your account is ready",
      text: "Now register your organisation. This short tour shows how it works.",
    },
    {
      title: "Follow the steps",
      text: "Only Profile and the plan are required. You can skip the other steps and add the details later.",
      target: "[data-tour=steps]",
    },
    {
      title: "Your work is saved",
      text: "Click Save and continue on each step. You can sign out and finish another day with the same email.",
      target: "[data-tour=progress]",
    },
    {
      title: "Start with your profile",
      text: "Fill in the fields marked with a star. Click Take the tour above if you want to see this again.",
      target: "[data-tour=form]",
    },
  ],
  client: [
    {
      title: "Welcome to your workspace",
      text: "This short tour shows what to do first and where to find things. You can leave at any time.",
    },
    {
      title: "Start with Next actions",
      text: "This list shows what is waiting for you, with due dates. Click a line to open it.",
      target: ".priorities",
    },
    {
      title: "Ask for the people you need",
      text: "Describe the role, skills and start date. Save a draft, or submit it for Swetark to review.",
      menu: "New requirement",
    },
    {
      title: "Choose your candidates",
      text: "People recommended by Swetark appear here. Shortlist or reject each one, then confirm your selection.",
      menu: "Recommendations",
    },
    {
      title: "Tell us about your business",
      text: "Answer these questions in your own time. They help Swetark understand what you need.",
      menu: "Know Your Business",
    },
    {
      title: "Give colleagues a login",
      text: "Add a colleague, then issue their login. They sign in with their own email.",
      menu: "Team",
    },
    {
      title: "Track your progress",
      text: "Record your monthly figures to see what is improving and what needs attention.",
      menu: "Business health",
    },
    {
      title: "Watch for updates",
      text: "The bell shows a number when something changes on your requests.",
      target: ".notificationBell",
    },
    {
      title: "That is the tour",
      text: "Click this button whenever you want to see it again. A good first step is to create a requirement.",
      target: again,
    },
  ],
  admin: [
    {
      title: "Welcome to administration",
      text: "This short tour shows where each part of the daily work is. You can leave at any time.",
    },
    {
      title: "Start with the review queue",
      text: "New registrations, requests and enquiries are listed here. Click a line to open them.",
      target: ".priorities",
    },
    {
      title: "Check new organisations",
      text: "Review each new company and approve it, or ask for changes.",
      menu: "Verification",
    },
    {
      title: "Review requirements",
      text: "Read what each client has asked for and move the request to its next status.",
      menu: "Requirements",
    },
    {
      title: "Recommend people",
      text: "Compare candidates with a requirement, then recommend the right ones to the client.",
      menu: "Matching",
    },
    {
      title: "Manage plans",
      text: "Activate a membership, change its plan or set its renewal date.",
      menu: "Memberships",
    },
    {
      title: "Help clients sign in",
      text: "Open a client here to see their login email or reset their password.",
      menu: "Organisations",
    },
    {
      title: "Answer enquiries",
      text: "The bell shows how many new messages have arrived from the website.",
      target: ".notificationBell",
    },
    {
      title: "That is the tour",
      text: "Click this button whenever you want to see it again.",
      target: again,
    },
  ],
};

const storage = "sphere-tours";
function seen(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(storage) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    // Without storage, offer the tour only through its button.
    return ["all"];
  }
}
function remember(key: string) {
  try {
    localStorage.setItem(
      storage,
      JSON.stringify([...new Set(seen()).add(key)]),
    );
  } catch {}
}

export function TourButton({ className }: { className?: string }) {
  const { startTour } = useStore();
  return (
    <button
      type="button"
      data-tour="start"
      className={[s.start, className].join(" ")}
      onClick={startTour}
    >
      <Route size={17} aria-hidden="true" />
      <span>Take the tour</span>
    </button>
  );
}

// Open each tour once for a new arrival, after the intro has finished.
export function useFirstTour(
  name: TourName | null,
  owner: string,
  start: (name: TourName) => void,
) {
  useEffect(() => {
    if (!name) return;
    const list = seen();
    if (list.includes("all") || list.includes(name + ":" + owner)) return;
    const timer = window.setInterval(() => {
      if (document.querySelector("dialog[open]")) return;
      window.clearInterval(timer);
      start(name);
    }, 700);
    return () => window.clearInterval(timer);
  }, [name, owner, start]);
}

function visible(selector?: string) {
  if (!selector) return;
  return [...document.querySelectorAll<HTMLElement>(selector)].find(
    (el) => el.getClientRects().length && el.offsetWidth,
  );
}

export function Tour({
  name,
  owner,
  openMenu,
  close,
}: {
  name: TourName;
  owner: string;
  openMenu: (open: boolean) => void;
  close: () => void;
}) {
  const {
    go,
    access: { session, mode },
  } = useStore();
  const [index, move] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const canCreate = publicOnly
    ? publicSignup
    : mode === "verified" || mode === "local";
  const pages = session?.nav.flat() ?? [];
  const steps = tours[name].filter(
    (step) =>
      (!step.menu || pages.includes(step.menu)) &&
      (name !== "visitor" ||
        canCreate ||
        !["Create your account", "What happens next"].includes(step.title)),
  );
  const step = steps[index];
  const last = index === steps.length - 1;
  const selector = step.menu
    ? `#workspace-navigation a[href="#${step.menu}"]`
    : step.target;
  const inMenu = !!step.menu;

  function finish(to?: string) {
    remember(name + ":" + owner);
    openMenu(false);
    close();
    if (to) go(to);
  }

  useEffect(() => {
    const modal = dialog.current!;
    if (!modal.open) modal.showModal();
    return () => modal.close();
  }, []);

  useEffect(() => {
    openMenu(inMenu && window.matchMedia("(max-width: 1050px)").matches);
    heading.current?.focus({ preventScroll: true });
    let frame = 0;
    let shown: HTMLElement | undefined;
    // Follow the target while the page scrolls, resizes or opens its menu.
    function place() {
      frame = requestAnimationFrame(place);
      const spot = light.current!;
      const box = card.current!;
      const target = visible(selector);
      if (target && target !== shown) {
        shown = target;
        target.scrollIntoView({ block: "center", behavior: "instant" });
        // On a short screen, move the target up so the card fits below it.
        const at = target.getBoundingClientRect();
        const room = box.offsetHeight + 44;
        if (
          !inMenu &&
          at.bottom + room > window.innerHeight &&
          at.top - room < 0
        )
          window.scrollBy({ top: at.top - 86, behavior: "instant" });
      }
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const gap = 16;
      const limit = (value: number, max: number) =>
        Math.max(gap, Math.min(value, max - gap));
      let left = (width - w) / 2;
      let top = (height - h) / 2;
      spot.toggleAttribute("data-on", !!target);
      if (target) {
        const pad = 6;
        const r = target.getBoundingClientRect();
        const x = Math.max(4, r.left - pad);
        const y = Math.max(4, r.top - pad);
        const right = Math.min(width - 4, r.right + pad);
        const bottom = Math.min(height - 4, r.bottom + pad);
        spot.style.left = x + "px";
        spot.style.top = y + "px";
        spot.style.width = Math.max(0, right - x) + "px";
        spot.style.height = Math.max(0, bottom - y) + "px";
        left = limit((x + right - w) / 2, width - w);
        if (right + gap + w + gap <= width) {
          left = right + gap;
          top = limit((y + bottom - h) / 2, height - h);
        } else if (bottom + gap + h + gap <= height) top = bottom + gap;
        else if (y - gap - h >= gap) top = y - gap - h;
        else top = height - h - gap;
      } else {
        spot.style.left = width / 2 + "px";
        spot.style.top = height / 2 + "px";
        spot.style.width = spot.style.height = "0px";
      }
      box.style.left = Math.round(left) + "px";
      box.style.top = Math.round(top) + "px";
    }
    place();
    return () => cancelAnimationFrame(frame);
  }, [selector, inMenu, index, openMenu]);

  const action =
    name === "client"
      ? pages.includes("New requirement")
        ? ["Create a requirement", "New requirement"]
        : undefined
      : name === "visitor" && canCreate && !publicOnly
        ? ["Create account", "Register"]
        : undefined;
  return (
    <dialog
      ref={dialog}
      className={s.tour}
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      onCancel={(event) => {
        event.preventDefault();
        finish();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" && !last) move(index + 1);
        if (event.key === "ArrowLeft" && index) move(index - 1);
      }}
    >
      <div ref={light} className={s.light} aria-hidden="true" />
      <div ref={card} className={s.card}>
        <div className={s.top}>
          <span>
            Step {index + 1} of {steps.length}
          </span>
          <button
            type="button"
            aria-label="Close tour"
            onClick={() => finish()}
          >
            <X size={18} />
          </button>
        </div>
        <div className={s.bar} aria-hidden="true">
          <span style={{ width: (100 * (index + 1)) / steps.length + "%" }} />
        </div>
        <h2 id="tour-title" ref={heading} tabIndex={-1}>
          {step.title}
        </h2>
        <p id="tour-text">{step.text}</p>
        <div className={s.controls}>
          {last && action ? null : index > 0 ? (
            <button type="button" onClick={() => move(index - 1)}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <button type="button" onClick={() => finish()}>
              Skip tour
            </button>
          )}
          {!last ? (
            <button
              type="button"
              className="primary"
              onClick={() => move(index + 1)}
            >
              {index ? "Next" : "Start tour"} <ArrowRight size={16} />
            </button>
          ) : action ? (
            <>
              <button type="button" onClick={() => finish()}>
                Finish
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => finish(action[1])}
              >
                {action[0]}
              </button>
            </>
          ) : (
            <button type="button" className="primary" onClick={() => finish()}>
              Finish
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
