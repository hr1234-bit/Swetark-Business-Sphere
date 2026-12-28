import { useLayoutEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { orbit } from "./orbit";
import { sitePath } from "./site-mode";
import s from "./intro.module.css";

export default function Intro() {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const modal = dialog.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Only run at the document entry point. Internal hash navigation does not remount this component.
    if (
      motion.matches ||
      !["", "#Home", "#top"].includes(location.hash) ||
      !modal.showModal
    ) {
      modal.parentElement?.setAttribute("data-done", "");
      return;
    }
    const root = document.documentElement;
    const surface = canvas.current!;
    let frame = 0;
    let timer = 0;
    function finish() {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      surface.width = surface.height = 1;
      modal.parentElement?.setAttribute("data-done", "");
      modal.close();
      root.style.removeProperty("--intro-gutter");
      window.removeEventListener("hashchange", finish);
      window.removeEventListener("pagehide", finish);
      motion.removeEventListener("change", finish);
      modal.removeEventListener("cancel", finish);
      modal.removeEventListener("click", skip);
      modal.removeEventListener("animationend", complete);
    }
    function skip(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest("button"))
        finish();
    }
    function complete(event: AnimationEvent) {
      if (event.target === modal) finish();
    }
    modal.parentElement?.removeAttribute("data-done");
    root.style.setProperty(
      "--intro-gutter",
      innerWidth - root.clientWidth + "px",
    );
    modal.showModal();
    const draw = orbit(surface);
    const start = performance.now();
    function paint(now: number) {
      draw(Math.max(0, now - start));
      if (now - start < 3000) frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    window.addEventListener("hashchange", finish);
    window.addEventListener("pagehide", finish);
    motion.addEventListener("change", finish);
    modal.addEventListener("cancel", finish);
    modal.addEventListener("click", skip);
    modal.addEventListener("animationend", complete);
    // Release the modal even if the browser suppresses animation events.
    timer = window.setTimeout(finish, 3700);
    return finish;
  }, []);
  return (
    <div className={s.entry}>
      <dialog
        ref={dialog}
        className={s.intro}
        aria-label="Swetark BusinessSphere introduction"
      >
        <div className={s.motion} aria-hidden="true">
          <div className={s.globe}>
            <canvas ref={canvas} />
            <div
              className={s.symbol}
              style={{ maskImage: "url(" + sitePath + "/sphere-rise.svg)" }}
            />
          </div>
          <div className={s.title}>
            <div className={s.company}>Swetark</div>
            <div className={s.product}>
              <span>Business</span>
              <span>Sphere</span>
            </div>
          </div>
        </div>
        <button type="button" className={s.skip}>
          Skip intro <ArrowRight size={17} />
        </button>
      </dialog>
    </div>
  );
}
