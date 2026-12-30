import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { CopyValue, Link, useStore } from "./ui";
import { emailError, emailPattern } from "./email";
import s from "./sign-in.module.css";

async function post(body: object) {
  const response = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.status;
}

// Clients receive their Client ID and a one-time link by email.
export default function ResetByEmail() {
  const {
    access: { emailReset, reset, setReset, resetError, setResetError },
  } = useStore();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [loginId, choose] = useState("");
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = loginId || reset?.logins[0] || "";
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setResetError("");
    try {
      await task();
    } catch {
      setError("Unable to reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const problem = (error || resetError) && (
    <p role="alert" className={s.error}>
      {error || resetError}
    </p>
  );

  if (emailReset === undefined)
    return (
      <>
        <h1>Forgot password or Client ID</h1>
        <p role="status">One moment…</p>
      </>
    );
  if (reset?.done)
    return (
      <>
        <h1>Password changed</h1>
        <p aria-live="polite">Sign in with your Client ID and new password.</p>
        <p>
          Client ID · <strong>{reset.done}</strong>
        </p>
        <div className={s.actions}>
          <Link primary to="Login">
            Sign in
          </Link>
          <CopyValue value={reset.done} label="ID" />
        </div>
      </>
    );
  if (reset?.logins.length)
    return (
      <>
        <h1>Choose a new password</h1>
        <p>
          Email confirmed for <strong>{reset.email}</strong>. Choose a new
          password with at least 10 characters.
        </p>
        <form
          className={s.form}
          onInput={() => setError("")}
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const password = String(form.get("password"));
            if (password.trim().length < 10)
              return setError("Use at least 10 characters for your password.");
            if (password.toUpperCase().includes(id))
              return setError("Leave your Client ID out of the password.");
            if (password !== form.get("confirmPassword"))
              return setError("Passwords do not match. Please try again.");
            void run(async () => {
              const status = await post({
                action: "resetPassword",
                loginId: id,
                password,
              });
              if (status === 200) {
                setReset({ ...reset, done: id });
              } else if (status === 401) {
                setReset(null);
                setError("This link has expired. Request a new one below.");
              } else
                setError(
                  status === 429
                    ? "Too many attempts. Try again in a minute."
                    : "Could not change the password. Try again.",
                );
            });
          }}
        >
          <div>
            <label htmlFor="reset-id">Client ID</label>
            {reset.logins.length > 1 ? (
              <select
                id="reset-id"
                name="loginId"
                value={id}
                onChange={(e) => choose(e.target.value)}
              >
                {reset.logins.map((login) => (
                  <option key={login}>{login}</option>
                ))}
              </select>
            ) : (
              <input
                id="reset-id"
                name="loginId"
                autoComplete="username"
                readOnly
                value={id}
              />
            )}
          </div>
          <div>
            <label htmlFor="reset-password">New password</label>
            <div className={s.password}>
              <input
                id="reset-password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 10 characters"
                maxLength={256}
                required
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="reset-confirm">Confirm password</label>
            <input
              id="reset-confirm"
              name="confirmPassword"
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              maxLength={256}
              required
            />
          </div>
          {problem}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : "Save new password"}
            <ArrowRight size={17} />
          </button>
        </form>
      </>
    );
  return (
    <>
      <h1>Forgot password or Client ID</h1>
      <p>
        Enter the email you registered with. We&apos;ll send your Client ID and
        a link to choose a new password.
      </p>
      <form
        className={s.form}
        onInput={() => setError("")}
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const status = await post({ action: "sendReset", email });
            if (status === 200) setSentTo(email);
            else
              setError(
                status === 429
                  ? "Please wait a minute before requesting another email."
                  : status === 422
                    ? emailError
                    : "Email is unavailable right now. Please try again later.",
              );
          });
        }}
      >
        <div>
          <label htmlFor="reset-email">Email address *</label>
          <input
            id="reset-email"
            name="Email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={254}
            pattern={emailPattern}
            title={emailError}
            disabled={busy}
            value={email}
            onChange={(e) => {
              setSentTo("");
              setEmail(e.target.value);
            }}
          />
        </div>
        {sentTo && (
          <p className={s.sent} role="status">
            If <strong>{sentTo}</strong> belongs to a client login, an email is
            on its way. Open the link in it to choose a new password. Check your
            spam folder too. Nothing after a few minutes? Try the email in your
            company profile, or contact Swetark.
          </p>
        )}
        {problem}
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : sentTo ? "Send again" : "Send email"}
          <ArrowRight size={17} />
        </button>
      </form>
    </>
  );
}
