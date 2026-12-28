// Add independent client and admin credentials once. Never copy local demo passwords.
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { parseEnv } from "node:util";
import { generateAccounts } from "./accounts.mjs";
const file = ".env.hosted.local";
const settings = parseEnv(readFileSync(file, "utf8"));
if (
  settings.SPHERE_BACKEND !== "supabase" ||
  settings.SPHERE_SIGNUP !== "closed"
)
  throw Error(
    "Start with the private Supabase configuration and closed registration",
  );
if (
  Object.keys(settings).some((key) => /^SPHERE_(CLIENT|ADMIN|SUPER)_/.test(key))
)
  throw Error(
    "Hosted accounts already configured. Existing credentials were left unchanged.",
  );

const { ids, passwords, config } = generateAccounts();
const roles = ["Admin", "Client"];
mkdirSync(".local-tools", { recursive: true });
writeFileSync(
  ".local-tools/hosted-access.txt",
  roles
    .map((role) => role + " " + ids[role] + " " + passwords[role])
    .join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
appendFileSync(
  file,
  "\n" +
    Object.entries(config)
      .filter(([key]) => !key.startsWith("SPHERE_SUPER_"))
      .map(([key, value]) => key + "=" + value + "\n")
      .join(""),
);
console.log(
  "Private credentials saved to .local-tools/hosted-access.txt. Move them to your password manager.",
);
