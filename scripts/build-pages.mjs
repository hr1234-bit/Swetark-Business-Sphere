// Isolate the static export from the running Next server, API handlers and
// private environment files. GitHub Pages serves the project under a subpath.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";

const base = "/Swetark-Business-Sphere";
const builds = resolve(".pages-build");
mkdirSync(builds, { recursive: true });
const dir = mkdtempSync(join(builds, "site-"));
for (const file of [
  "package.json",
  "tsconfig.json",
  "postcss.config.mjs",
  "app",
  "public/boardroom.png",
  "public/swetark-team.png",
  "public/sphere-rise.svg",
]) {
  cpSync(resolve(file), join(dir, file), {
    recursive: true,
    filter: (path) => path !== resolve("app/api"),
  });
}
writeFileSync(
  join(dir, "next.config.mjs"),
  `export default {
  output: "export",
  basePath: "${base}",
  images: { unoptimized: true },
  devIndicators: false,
};`,
);
execFileSync(
  process.execPath,
  [resolve("node_modules/next/dist/bin/next"), "build"],
  {
    cwd: dir,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_PAGES_BASE: base,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
);
const out = join(dir, "out");
writeFileSync(join(out, ".nojekyll"), "");
writeFileSync(join(builds, "latest.txt"), out);
console.log("Public website export", out);
