import { randomBytes, scryptSync } from "node:crypto";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function generateAccounts() {
  const ids = {
    Client: "SBS-1001",
    Admin: "SBS-9001",
    Super: "SBS-9901",
  };
  const passwords = {},
    config = {};
  for (const account of Object.keys(ids)) {
    const salt = randomBytes(16);
    const password = randomBytes(15).toString("base64url");
    const hash = scryptSync(password, salt, 64, {
      N: 32768,
      r: 8,
      p: 3,
      maxmem: 64 * 1024 * 1024,
    });
    passwords[account] = password;
    config["SPHERE_" + account.toUpperCase() + "_ID"] = ids[account];
    config["SPHERE_" + account.toUpperCase() + "_HASH"] =
      salt.toString("hex") + ":" + hash.toString("hex");
  }
  return { passwords, ids, config };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { passwords, ids, config } = generateAccounts();
  writeFileSync(
    ".env.local",
    Object.entries(config)
      .map(([key, value]) => key + "=" + value + "\n")
      .join(""),
    { flag: "wx", mode: 0o600 },
  );
  console.log(JSON.stringify({ ids, passwords }));
}
