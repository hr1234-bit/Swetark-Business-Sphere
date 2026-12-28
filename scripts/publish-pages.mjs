import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, sep } from "node:path";

const out = readFileSync(".pages-build/latest.txt", "utf8").trim();
const root = resolve(".pages-build") + sep;
if (
  !out.startsWith(root) ||
  !/^site-[a-z0-9]+[\\/]out$/i.test(out.slice(root.length)) ||
  !existsSync(join(out, ".nojekyll"))
)
  throw Error("Build a fresh public export first.");
const files = readdirSync(out, { recursive: true, withFileTypes: true });
for (const file of files) {
  if (
    file.isSymbolicLink() ||
    (file.isFile() &&
      !/^(?:\.nojekyll|[^.][^/\\]*\.(?:js|woff2|png|svg|txt|html|css))$/.test(
        file.name,
      ))
  )
    throw Error("Unexpected export file: " + file.name);
}
function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    windowsHide: true,
  }).trim();
}
const remote =
  "https://github.com/swetark-automation/Swetark-Business-Sphere.git";
if (git("remote", "get-url", "--push", "origin") !== remote)
  throw Error("Unexpected publication target.");
const head = git("rev-parse", "HEAD");
if (
  git("status", "--porcelain") ||
  !git("ls-remote", "origin", "refs/heads/main").startsWith(head)
)
  throw Error("Test and sync main before publishing.");
const branch = "refs/heads/gh-pages";
const previous = git("ls-remote", "origin", branch).split(/\s/)[0];
if (previous) git("fetch", "origin", branch);
// Temporary index and separate history keep all source, secrets and server files off Pages.
const stage = (...args) =>
  execFileSync(
    "git",
    [
      "-c",
      "core.autocrlf=false",
      "--git-dir=" + resolve(".git"),
      "--work-tree=" + out,
      ...args,
    ],
    {
      cwd: out,
      env: { ...process.env, GIT_INDEX_FILE: join(out, "..", "pages.index") },
      encoding: "utf8",
      windowsHide: true,
    },
  ).trim();
stage("read-tree", "--empty");
stage("add", "-f", "--", ".");
const tree = stage("write-tree");
const list = git("ls-tree", "-r", "--name-only", tree).split("\n");
if (
  !list.includes("index.html") ||
  !list.includes(".nojekyll") ||
  list.length !== files.filter((f) => f.isFile()).length
)
  throw Error("Public tree mismatch");
const commit = git(
  "commit-tree",
  tree,
  ...(previous ? ["-p", previous] : []),
  "-m",
  "Publish public website from " + head.slice(0, 8),
);
git("push", "origin", commit + ":" + branch);
if (!git("ls-remote", "origin", branch).startsWith(commit))
  throw Error("Publication did not reach GitHub.");
console.log("Verified gh-pages", commit, list.length, "files");
