"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Header, companyPages } from "./header";
import { BackHome, useStore } from "./ui";
import Company from "./company";
import s from "./home-sections.module.css";

const sections = ["Home", ...companyPages];

function hashSection() {
  let name = location.hash.slice(1);
  try {
    name = decodeURIComponent(name);
  } catch {}
  return name === "" || name === "top" ? "Home" : name;
}

export default function HomeSections({
  children,
}: {
  children: React.ReactNode;
}) {
  const { page } = useStore();
  const stage = useRef<HTMLElement>(null);
  const arrived = useRef(false);
  const [index, setIndex] = useState(Math.max(0, sections.indexOf(page)));
  const current = sections[index];

  // The browser scrolls to section links itself. Help it only on arrival from
  // another page, or when an older link uses a different name.
  useEffect(() => {
    const named = document.getElementById(hashSection());
    if (!named || !arrived.current)
      (named ?? document.getElementById(page))?.scrollIntoView({
        behavior: "instant",
      });
    arrived.current = true;
  }, [page]);

  useEffect(() => {
    let frame = 0;
    let timer = 0;
    // Name the section in view, then put it in the address once scrolling stops.
    function measure() {
      frame = 0;
      if (!stage.current) return;
      const panels = [
        ...stage.current.querySelectorAll<HTMLElement>("[data-section]"),
      ];
      const middle = window.innerHeight / 2;
      const seen = Math.max(
        0,
        panels.findLastIndex((el) => el.getBoundingClientRect().top <= middle),
      );
      setIndex(seen);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const named = hashSection();
        if (sections.includes(named) && named !== sections[seen])
          history.replaceState(
            history.state,
            "",
            "#" + encodeURIComponent(sections[seen]),
          );
      }, 180);
    }
    function queue() {
      frame ||= requestAnimationFrame(measure);
    }
    // Glide to links only after the first click or key, so that the browser's
    // jump to a shared link is not still moving while the page loads.
    function glide() {
      stage.current?.setAttribute("data-glide", "");
    }
    window.addEventListener("pointerdown", glide);
    window.addEventListener("keydown", glide);
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("pointerdown", glide);
      window.removeEventListener("keydown", glide);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  return (
    <>
      <Header current={current} />
      <main ref={stage} className={s.stage} aria-label="Swetark BusinessSphere">
        {/* Every section stays on the page, so its photo is ready on arrival. */}
        {sections.map((name) => (
          <div key={name} id={name} className={s.panel} data-section={name}>
            {name === "Home" ? children : <Company page={name} />}
          </div>
        ))}
        <div
          className={s.rail}
          data-home={index === 0}
          data-dark={index === 0 || current === "Vision"}
        >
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
          {current}, {index + 1} of {sections.length}
        </span>
      </main>
    </>
  );
}
