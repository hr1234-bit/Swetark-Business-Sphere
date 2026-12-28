import { readFileSync } from "node:fs";

// Never take an account destination from browser input, a query string or a hash.
export function workspaceLinks(preview) {
  if (preview === "--preview-login" || preview === "--preview-signup")
    return {
      origin: "https://accounts.example.test",
      signup: preview === "--preview-signup",
    };
  if (preview) throw Error("Unexpected Pages build option");
  const { origin, signup } = JSON.parse(
    readFileSync(new URL("./pages-workspace.json", import.meta.url), "utf8"),
  );
  if (
    typeof origin !== "string" ||
    typeof signup !== "boolean" ||
    (signup && !origin) ||
    (origin &&
      (!origin.startsWith("https://") || new URL(origin).origin !== origin))
  )
    throw Error(
      "Set a reviewed HTTPS account origin without a path or credentials.",
    );
  return { origin, signup };
}
