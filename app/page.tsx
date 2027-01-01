import Image from "next/image";
import Application from "./application";
import HomeSections from "./home-sections";
import boardroom from "../public/boardroom.webp";
import s from "./home.module.css";
import cover from "./cover.module.css";

// Keep the initial cover in the server payload across client-side hash changes.
export default function Page() {
  return (
    <Application>
      <div id="top" className={cover.screen}>
        <HomeSections>
          <div className={cover.page}>
            <div className={cover.photo}>
              <Image
                src={boardroom}
                alt=""
                fill
                sizes="100vw"
                loading="eager"
                fetchPriority="high"
                unoptimized
                decoding="sync"
                draggable={false}
              />
            </div>
            <div className={cover.copy}>
              <div className={s.label}>Workforce planning</div>
              <h1>
                People change.
                <br />
                <em>The role stays.</em>
              </h1>
              <p>
                Swetark BusinessSphere helps organisations define roles, plan
                for busy seasons and keep work moving when people change.
              </p>
            </div>
          </div>
        </HomeSections>
      </div>
    </Application>
  );
}
