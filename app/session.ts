import { emailError } from "./email";
import { publicOnly } from "./site-mode";
import { useCallback, useEffect, useRef, useState } from "react";

import type { DB, Row } from "./model";
import type { Registration } from "./registration-data";
export type Account = "Client" | "Admin";
type Issued = {
  loginId: string;
  password: string;
  account: Account;
  email?: string;
};
export async function recoveryRequest(payload: Record<string, string>) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Try again in a minute."
        : "Check your ID, code or password and try again.",
    );
  return (await res.json()) as { code?: string; account?: Account };
}
type Grant = {
  registration?: Registration;
  email?: string;
  readActivity?: string[];
  account: Account;
  loginId: string;
  superAdmin: boolean;
  canReset: boolean;
  member: boolean;
  db: DB;
  rev: number;
  staff?: { id: string; disabled: boolean }[];
  clients?: {
    id: string;
    org: string;
    name: string;
    email: string;
    active: boolean;
  }[];
  profile: { name: string; role: string; company: string; email: string };
  unconfirmed?: string[];
  temporary?: boolean;
  resetEmail?: string;
  expires: number;
  nav: string[][];
};
// Right password, but the team member has not opened their email link yet.
export class ConfirmEmail extends Error {
  constructor(
    public email: string,
    public sent: "sent" | "recent" | "failed",
  ) {
    super("Confirm your email to sign in.");
  }
}
// A tab opened before a deployment still runs the previous version.
function outdated(response: Response) {
  const build = response.headers.get("X-Build");
  return !!build && build !== process.env.NEXT_PUBLIC_BUILD && build;
}
// Load the new version when someone returns to the tab, unless they have typed
// something. Each version is tried once, so a cached page cannot loop.
async function updatePage() {
  try {
    const build = outdated(await fetch("/api/session?signup"));
    if (!build || sessionStorage.getItem("sphere-build") === build) return;
    const typed = [
      ...document.querySelectorAll<HTMLInputElement>(
        "input:not([type=checkbox], [type=radio]), textarea",
      ),
    ].some((field) => field.value);
    if (typed) return;
    sessionStorage.setItem("sphere-build", build);
    location.reload();
  } catch {}
}
const endpoint = "/api/session";
const channel = "businesssphere-access";
const offline = "Unable to reach the server. Check your connection and reload.";

export function useSession() {
  const [session, setSession] = useState<Grant | null | undefined>(
    publicOnly ? null : undefined,
  );
  const [mode, setMode] = useState<
    "local" | "verified" | "closed" | "loading" | "unavailable"
  >("loading");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [linkError, setLinkError] = useState("");
  const [confirmed, setConfirmed] = useState("");
  // Clients reset by email on the hosted server. Local test servers use codes.
  const [emailReset, setEmailReset] = useState<boolean>();
  const [reset, setReset] = useState<{
    email: string;
    logins: string[];
    done?: string;
  } | null>(null);
  const [resetError, setResetError] = useState("");
  const signupRequest = useRef(0);
  useEffect(() => {
    if (publicOnly) return;
    // Fragments are never sent in the initial HTTP request. Strip the secret
    // before routing, and exchange it just once even under React Strict Mode.
    const prefix = "#verify-email=";
    const resetPrefix = "#reset-password=";
    async function openReset(): Promise<void> {
      const version = ++signupRequest.current;
      const tokenHash = location.hash.slice(resetPrefix.length);
      history.replaceState(history.state, "", "#Forgot%20password");
      setEmailReset(undefined);
      setReset(null);
      setResetError("");
      try {
        const result = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "verifyEmail",
            purpose: "reset",
            tokenHash,
          }),
        });
        const info = result.ok ? await result.json() : null;
        if (version !== signupRequest.current) return;
        if (info?.logins.length) setReset(info);
        else if (info)
          setResetError("No active client login uses this email address.");
        else
          setResetError(
            result.status === 401
              ? "This link has expired or was already used. Request a new one below."
              : "We couldn't check this link. Try again in a minute.",
          );
      } catch {
        if (version === signupRequest.current)
          setResetError("Unable to reach the server. Try again.");
      }
      if (version !== signupRequest.current) return;
      setEmailReset(true);
      // Load the registration state that a normal visit reads first.
      signupRequest.current = 0;
      return initialise();
    }
    async function initialise() {
      if (location.hash.startsWith(resetPrefix)) return openReset();
      setReset((prev) => (prev?.done ? null : prev));
      const verifying = location.hash.startsWith(prefix);
      if (!verifying && signupRequest.current) return;
      const version = ++signupRequest.current;
      const tokenHash = verifying ? location.hash.slice(prefix.length) : "";
      if (verifying) {
        history.replaceState(history.state, "", "#Register");
        setMode("loading");
        setVerifiedEmail("");
        setLinkError("");
      }
      try {
        if (verifying) {
          const result = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "verifyEmail", tokenHash }),
          });
          const info = result.ok ? await result.json() : null;
          if (version !== signupRequest.current) return;
          if (info?.member) {
            // A team member confirmed their mailbox. They can sign in now.
            setConfirmed(info.email);
            signupRequest.current = 0;
            location.hash = "Login";
            return;
          }
          if (result.status === 403) return setMode("closed");
          if (result.ok) setVerifiedEmail(info.email);
          else
            setLinkError(
              result.status === 401
                ? "This link has expired or was already used. Request a new link below."
                : "We couldn't verify this link. Try again in a minute.",
            );
          setMode("verified");
          return;
        }
        const response = await fetch(endpoint + "?signup", {
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (version !== signupRequest.current) return;
        setVerifiedEmail(data.email || "");
        setMode(data.mode);
        setEmailReset(!!data.emailReset);
        if (data.reset?.logins.length) setReset(data.reset);
      } catch {
        if (version === signupRequest.current) {
          setMode("unavailable");
          setEmailReset(true);
        }
      }
    }
    void initialise();
    window.addEventListener("hashchange", initialise);
    return () => window.removeEventListener("hashchange", initialise);
  }, []);
  function resetProof() {
    setVerifiedEmail("");
    setLinkError("");
  }
  const [recovery, setRecovery] = useState("");
  const [notice, setNotice] = useState("");
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++version.current;
    // A signed-out visitor gets a valid empty reply. A failed request says
    // nothing about the session, so retry and keep the open workspace.
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(endpoint, { cache: "no-store" });
        if (!response.ok) throw Error();
        const data: Grant | null = await response.json();
        if (current !== version.current) return;
        setSession(data);
        setNotice((prev) => (prev === offline ? "" : prev));
        setRecovery((prev) =>
          prev.startsWith(data?.loginId + " ") ? prev : "",
        );
        return;
      } catch {
        if (current !== version.current) return;
        if (attempt === 3) {
          setSession((prev) => prev ?? null);
          setNotice(offline);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 800));
        if (current !== version.current) return;
      }
    }
  }, []);
  useEffect(() => {
    if (publicOnly) return;
    void Promise.resolve().then(refresh);
    const sync = (event: Event) => {
      if (document.hidden) return;
      void refresh();
      if (event.type === "visibilitychange") void updatePage();
    };
    const messages =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel(channel);
    if (messages) messages.onmessage = refresh;
    window.addEventListener("pageshow", sync);
    window.addEventListener("hashchange", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      messages?.close();
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("hashchange", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [refresh]);
  useEffect(() => {
    if (!session) return;
    const timeout = window.setTimeout(
      () => {
        setSession(null);
        setNotice("Your session expired. Sign in again.");
      },
      Math.max(0, session.expires - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [session]);

  function update(data: Grant | null) {
    ++version.current;
    setSession(data);
    setRecovery("");
    setNotice("");
    if (typeof BroadcastChannel !== "undefined") {
      const messages = new BroadcastChannel(channel);
      messages.postMessage("refresh");
      messages.close();
    }
  }
  async function authenticate(
    credentials:
      | { loginId: string; password: string }
      | {
          action: "createClient";
          password: string;
          email: string;
        },
  ) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    if (!response.ok) {
      if (response.status === 403 && !("action" in credentials)) {
        const wait = await response.json().catch(() => null);
        if (wait?.confirm) throw new ConfirmEmail(wait.confirm, wait.sent);
      }
      if (response.status === 429)
        throw Error("Too many attempts. Try again in a minute.");
      if ("action" in credentials && response.status === 401) {
        resetProof();
        throw Error("Your email verification expired. Request a new link.");
      }
      if ("action" in credentials && response.status === 409)
        throw Error("This email already has an account. Please sign in.");
      if ("action" in credentials && response.status === 403)
        throw Error("New registrations are currently closed.");
      if ("action" in credentials && response.status === 422)
        throw Error(emailError);
      if ("action" in credentials)
        throw Error(
          response.status === 400
            ? "Use at least 10 characters for your password."
            : "Could not create your account. Please try again.",
        );
      if (response.status === 401 || response.status === 400)
        throw Error(
          "loginId" in credentials && !credentials.loginId.includes("@")
            ? "Incorrect ID or password."
            : "Incorrect email or password.",
        );
      throw Error(
        outdated(response)
          ? "This page was updated. Reload it, then sign in again."
          : "Sign-in is unavailable. Please try again.",
      );
    }
    const { recovery, ...data } = (await response.json()) as Grant & {
      recovery?: string;
    };
    resetProof();
    update(data);
    if (recovery) setRecovery(data.loginId + " " + recovery);
    return data;
  }
  async function commit(
    change:
      | { rows: Row[] }
      | { action: "markRead"; ids: string[] }
      | {
          action: string;
          member?: string;
          target?: string;
          password?: string;
        }
      | { action: "registration"; registration: Registration; finish: boolean },
  ) {
    if (busy.current) throw Error("A change is being saved. Please try again.");
    busy.current = true;
    setSaving(true);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...change,
          loginId: session?.loginId,
          rev: session?.rev,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        await refresh();
        throw Error(
          result?.error || "Unable to save. Check your access and try again.",
        );
      }
      update(result.grant);
      return result.issued as Issued | undefined;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  async function signOut() {
    try {
      const response = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw Error();
      update(null);
      window.location.hash = "Login";
    } catch {
      setNotice("Sign-out failed. Check your connection and try again.");
    }
  }
  return {
    mode,
    verifiedEmail,
    linkError,
    resetProof,
    confirmed,
    emailReset,
    reset,
    setReset,
    resetError,
    setResetError,
    session,
    authenticate,
    refresh,
    signOut,
    notice,
    saving,
    commit,
    recovery: recovery.startsWith(session?.loginId + " ")
      ? recovery.split(" ")[1]
      : "",
  };
}
export type Access = ReturnType<typeof useSession>;
