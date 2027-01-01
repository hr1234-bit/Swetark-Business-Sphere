"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Header, companyPages } from "./header";
import { BackHome, useStore } from "./ui";
import Company, { photos } from "./company";
import s from "./home-sections.module.css";

const sections = ["Home", ...companyPages];

function atEdge(panel: HTMLElement, direction: number) {
  return direction > 0
    ? panel.scrollHeight - panel.clientHeight - panel.scrollTop <= 2
    : panel.scrollTop <= 1;
}

export default function HomeSections({
  children,
}: {
  children: React.ReactNode;
}) {
  const { page } = useStore();
  const index = sections.indexOf(page);
  const panel = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState({ current: index, previous: -1 });
  const wheel = useRef({
    last: 0,
    distance: 0,
    consumed: false,
    reading: false,
  });
  if (slide.current !== index) {
    setSlide({ current: index, previous: slide.current });
  }
  // Load the photos of every section now, so none appears late on arrival.
  const ready = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    ready.current = photos.map((src) => {
      const photo = new window.Image();
      photo.src = src;
      photo.decode().catch(() => {});
      return photo;
    });
  }, []);
  const moving = slide.previous !== -1;
  const forward = slide.previous < index;

  useEffect(() => {
    const node = panel.current!;
    const screen = node.closest<HTMLElement>("#top")!;
    const busy = () =>
      document.querySelector("dialog[open]") ||
      screen.querySelector('header [aria-expanded="true"]');
    function change(target: number) {
      if (sections[target] && target !== index) {
        window.location.hash = encodeURIComponent(sections[target]);
      }
    }

    function onWheel(event: WheelEvent) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        busy() ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
        (event.target instanceof Element &&
          event.target.closest("textarea,select"))
      )
        return;
      const gesture = wheel.current;
      const direction = Math.sign(event.deltaY);
      // A trackpad can send a long tail of events after the finger lifts.
      if (
        event.timeStamp - gesture.last > 160 ||
        direction * gesture.distance < 0
      ) {
        gesture.consumed = false;
        gesture.reading = false;
        gesture.distance = 0;
      }
      gesture.last = event.timeStamp;
      gesture.distance += event.deltaY * (event.deltaMode === 0 ? 1 : 16);
      if (gesture.consumed || node.getAnimations().length) {
        event.preventDefault();
        gesture.consumed = true;
        return;
      }
      if (!atEdge(node, direction)) {
        // Finish reading long content before a new gesture leaves the section.
        gesture.reading = true;
        if (!node.contains(event.target as Node)) {
          event.preventDefault();
          node.scrollBy(0, event.deltaY * (event.deltaMode === 0 ? 1 : 16));
        }
        return;
      }
      event.preventDefault();
      if (gesture.reading || Math.abs(gesture.distance) < 2) return;
      gesture.consumed = true;
      change(index + direction);
    }

    let start:
      { x: number; y: number; top: boolean; bottom: boolean } | undefined;
    function touchStart(event: TouchEvent) {
      start = undefined;
      if (
        busy() ||
        event.touches.length !== 1 ||
        (event.target instanceof Element &&
          event.target.closest("input,textarea,select"))
      )
        return;
      const touch = event.touches[0];
      start = {
        x: touch.clientX,
        y: touch.clientY,
        top: atEdge(node, -1),
        bottom: atEdge(node, 1),
      };
    }
    function touchEnd(event: TouchEvent) {
      if (
        !start ||
        event.touches.length ||
        busy() ||
        node.getAnimations().length
      )
        return;
      const touch = event.changedTouches[0];
      const dy = start.y - touch.clientY;
      if (
        Math.abs(dy) > Math.max(32, Math.abs(start.x - touch.clientX) * 1.3) &&
        (dy > 0 ? start.bottom : start.top)
      )
        change(index + Math.sign(dy));
      start = undefined;
    }
    function key(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        busy() ||
        (event.target instanceof Element &&
          event.target.closest(
            "input,textarea,select,summary,button,[contenteditable]",
          ))
      )
        return;
      const delta =
        event.key === " "
          ? event.shiftKey
            ? -1
            : 1
          : ["PageDown", "ArrowDown"].includes(event.key)
            ? 1
            : ["PageUp", "ArrowUp"].includes(event.key)
              ? -1
              : 0;
      if (!delta && !["Home", "End"].includes(event.key)) return;
      event.preventDefault();
      if (event.repeat || node.getAnimations().length) return;
      if (!delta) {
        change(event.key === "Home" ? 0 : sections.length - 1);
      } else if (atEdge(node, delta)) {
        change(index + delta);
      } else {
        node.scrollBy(
          0,
          delta *
            (event.key.startsWith("Arrow") ? 60 : node.clientHeight * 0.85),
        );
      }
    }
    screen.addEventListener("wheel", onWheel, { passive: false });
    node.addEventListener("touchstart", touchStart, { passive: true });
    node.addEventListener("touchend", touchEnd);
    window.addEventListener("keydown", key);
    return () => {
      screen.removeEventListener("wheel", onWheel);
      node.removeEventListener("touchstart", touchStart);
      node.removeEventListener("touchend", touchEnd);
      window.removeEventListener("keydown", key);
    };
  }, [index]);

  return (
    <>
      <Header current={page} />
      <main className={s.stage} aria-label="Swetark BusinessSphere">
        {sections.map((name, position) => {
          const active = position === index;
          if (!active && position !== slide.previous) return null;
          const animation = !moving
            ? ""
            : active
              ? forward
                ? s.rise
                : s.reveal
              : forward
                ? s.recede
                : s.drop;
          return (
            <div
              key={name}
              ref={active ? panel : null}
              className={[s.panel, animation].join(" ")}
              data-section={name}
              inert={!active}
              onAnimationEnd={(event) => {
                if (active && event.target === event.currentTarget)
                  setSlide({ current: index, previous: -1 });
              }}
            >
              {position === 0 ? children : <Company page={name} />}
            </div>
          );
        })}
        <div className={s.rail} data-dark={index === 0 || page === "Vision"}>
          {index === 0 ? (
            <span className={s.hint}>
              Scroll <ArrowDown size={15} />
            </span>
          ) : (
            <BackHome />
          )}
          <span className={s.count} aria-hidden="true">
            0{index + 1}
            <span className={s.track}>
              <span style={{ transform: "translateX(" + index * 100 + "%)" }} />
            </span>
            0{sections.length}
          </span>
        </div>
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {page}, {index + 1} of {sections.length}
        </span>
      </main>
    </>
  );
}
