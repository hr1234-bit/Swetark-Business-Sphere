// Local administrator utility only. No password is written to the CLI workdir.
// Always target the dedicated Swetark Business Sphere Supabase project.
import { existsSync, mkdirSync, readFileSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { workspaceLinks } from "./workspace-links.mjs";

const command = process.argv[2] || "validate";
if (!["validate", "diff", "push"].includes(command))
  throw Error("Use validate, diff or push");
const preview = command === "validate";
const project = "lkjdjsqmbgikfpbeolmt";
const { origin } = workspaceLinks(preview ? "--preview-login" : undefined);
if (!origin || new URL(origin).hostname.endsWith(".github.io"))
  throw Error(
    "Connect and verify the HTTPS account server in scripts/pages-workspace.json first.",
  );

const sender = "hr@swetark.com";
const settings = preview
  ? { SPHERE_SMTP_APP_PASSWORD: "validationonlyxx", SPHERE_SMTP_USER: sender }
  : parseEnv(readFileSync(".env.mail.local", "utf8"));
if (
  !preview &&
  !(await fetch(origin + "/api/session?signup", {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  })
    .then(
      async (res) =>
        res.ok && ["verified", "closed"].includes((await res.json()).mode),
    )
    .catch(() => false))
)
  throw Error("The account server did not confirm a hosted signup mode.");
const appPassword = (settings.SPHERE_SMTP_APP_PASSWORD || "").replace(/ /g, "");
if (
  settings.SPHERE_SMTP_USER !== sender ||
  !/^[a-zA-Z0-9]{16}$/.test(appPassword)
)
  throw Error(
    "Set the HR mailbox and its Google app password in .env.mail.local.",
  );
const dir = resolve(".local-tools/mail-setup");
mkdirSync(resolve(dir, "supabase/templates"), { recursive: true });
copyFileSync(
  "scripts/supabase-mail.toml",
  resolve(dir, "supabase/config.toml"),
);
copyFileSync(
  "supabase/templates/verify-email.html",
  resolve(dir, "supabase/templates/verify-email.html"),
);

const localCli = resolve(
  ".local-tools/supacli/node_modules/supabase/dist/supabase.js",
);
const useLocal = existsSync(localCli);
const args = [
  ...(useLocal ? [localCli] : []),
  "config",
  command,
  "--workdir",
  dir,
  ...(preview ? ["--resolve-env"] : ["--remote=" + project]),
  ...(command === "push" ? ["--yes"] : []),
];
const result = spawnSync(useLocal ? process.execPath : "supabase", args, {
  windowsHide: true,
  encoding: "utf8",
  env: {
    ...process.env,
    SUPABASE_TELEMETRY_DISABLED: "1",
    SPHERE_SMTP_USER: sender,
    SPHERE_SMTP_APP_PASSWORD: appPassword,
    SPHERE_ACCOUNT_ORIGIN: origin,
  },
});
if (result.error) throw Error("Unable to launch the Supabase CLI.");
// CLI output can include both previous and new values. Never print raw secrets.
const output = (result.stdout + "\n" + result.stderr).replaceAll(
  appPassword,
  "[redacted]",
);
if (preview) console.log(output.trim());
else if (result.status !== 0) {
  console.error(
    /login|access token|account|unauthorized/i.test(output)
      ? "Sign in with the Supabase CLI using the BusinessSphere project administrator account."
      : "Supabase configuration failed. Check project access and settings.",
  );
} else if (command === "diff") {
  // Only report field names, never prior or proposed values.
  const fields = output.match(
    /\b(?:site_url|smtp_[a-z_]+|mailer_[a-z_]+|auth\.[a-z_.]+|enable_confirmations|external_email_enabled)\b/gi,
  );
  console.log(
    "Mail configuration comparison completed.",
    [...new Set(fields || [])].join(", "),
  );
} else
  console.log(
    "Supabase email configuration applied. Test delivery before enabling public registration.",
  );
process.exitCode = result.status ?? 1;
