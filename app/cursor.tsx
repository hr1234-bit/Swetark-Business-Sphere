"use client";

import Image from "next/image";
import { Check, MousePointer2 } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import styles from "./cursor.module.css";

const options = [
  "Halo",
  "Sphere",
  "Focus",
  "Network",
  "Rise",
  "Standard",
] as const;
type Style = (typeof options)[number];
const key = "swetark.cursor";
const initial = (): Style => "Rise";
let temporary: Style | undefined;

function readStyle(): Style {
  if (temporary) return temporary;
  try {
    const value = localStorage.getItem(key);
    return options.find((option) => option === value) ?? initial();
  } catch {
    return initial();
  }
}

function choose(style: Style) {
  try {
    localStorage.setItem(key, style);
    temporary = undefined;
  } catch {
    temporary = style;
  }
  window.dispatchEvent(new Event(key));
}

function subscribe(update: () => void) {
  window.addEventListener(key, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(key, update);
    window.removeEventListener("storage", update);
  };
}

export function CursorPicker() {
  const selected = useSyncExternalStore(subscribe, readStyle, initial);
  const group = useId();
  return (
    <fieldset className={styles.picker}>
      <legend>Cursor style</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={group}
              value={option}
              checked={selected === option}
              onChange={() => choose(option)}
            />
            <span className={styles.icon} aria-hidden="true">
              <Mark style={option} />
            </span>
            {option}
            {selected === option && (
              <Check
                className={styles.check}
                size={12}
                strokeWidth={3}
                aria-hidden="true"
              />
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function Cursor() {
  const selected = useSyncExternalStore(subscribe, readStyle, initial);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = ref.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function hide() {
      cursor.removeAttribute("data-visible");
    }

    function onMotionChange() {
      if (motion.matches) hide();
    }

    function onPointerDown(event: PointerEvent) {
      if (event.pointerType !== "mouse") hide();
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse" || motion.matches) {
        hide();
        return;
      }
      cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0) translate(-50%, -50%)`;
      cursor.toggleAttribute("data-visible", true);
    }

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    window.addEventListener("keydown", hide);
    motion.addEventListener("change", onMotionChange);
    return () => {
      hide();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
      window.removeEventListener("keydown", hide);
      motion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={styles.cursor}
      data-cursor={selected}
    >
      {selected !== "Standard" && <Mark style={selected} />}
    </div>
  );
}

function Mark({ style }: { style: Style }) {
  const gradient = useId();
  if (style === "Standard")
    return <MousePointer2 size={21} fill="#161616" color="#161616" />;
  if (style === "Rise")
    return (
      <Image
        src="/sphere-rise.svg"
        alt=""
        width={24}
        height={24}
        className={styles.logo}
      />
    );
  if (style === "Halo")
    return (
      <svg viewBox="0 0 32 32" fill="none" focusable="false">
        <circle
          cx="16"
          cy="16"
          r="13.5"
          stroke="white"
          strokeWidth="3.5"
          fill="#888"
          fillOpacity=".08"
        />
        <circle cx="16" cy="16" r="13.5" stroke="#151515" strokeWidth="1.6" />
      </svg>
    );
  if (style === "Focus")
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
      >
        {["white", "#161616"].map((color, i) => (
          <path
            key={color}
            stroke={color}
            strokeWidth={i ? 2 : 4}
            d="M4 11V6Q4 4 6 4H11 M21 4H26Q28 4 28 6V11 M28 21V26Q28 28 26 28H21 M11 28H6Q4 28 4 26V21"
          />
        ))}
      </svg>
    );
  if (style === "Network")
    return (
      <svg
        viewBox="0 0 32 32"
        fill="#111"
        stroke="white"
        strokeWidth="1.6"
        focusable="false"
      >
        <path d="M5 19 15 5 27 14 17 27Z" fill="none" strokeWidth="4" />
        <path
          d="M5 19 15 5 27 14 17 27Z"
          fill="none"
          stroke="#111"
          strokeWidth="1.8"
        />
        <circle cx="5" cy="19" r="4" />
        <circle cx="15" cy="5" r="4" />
        <circle cx="27" cy="14" r="4" />
        <circle cx="17" cy="27" r="4" />
      </svg>
    );
  return (
    <svg viewBox="0 0 32 32" focusable="false" fill="none">
      <defs>
        <radialGradient id={gradient} cx="30%" cy="24%" r="76%">
          <stop stopColor="#888" />
          <stop offset="0.48" stopColor="#303030" />
          <stop offset="1" stopColor="#080808" />
        </radialGradient>
      </defs>
      <g transform="rotate(-32 16 16)" stroke="white" strokeWidth="1.5">
        <ellipse cx="16" cy="16" rx="15" ry="5.5" strokeWidth="4" />
        <ellipse
          cx="16"
          cy="16"
          rx="15"
          ry="5.5"
          stroke="#111"
          strokeWidth="2"
        />
        <circle cx="16" cy="16" r="10.5" fill={`url(#${gradient})`} />
        <path d="M1 16a15 5.5 0 0 0 30 0" strokeWidth="4" />
        <path d="M1 16a15 5.5 0 0 0 30 0" stroke="#111" strokeWidth="2" />
        <circle cx="29" cy="13.25" r="2.6" fill="#111" />
      </g>
    </svg>
  );
}
