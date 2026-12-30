import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useStore, Link } from "./ui";
import { briefFor } from "./briefs";
import { emailError, emailPattern } from "./email";
import { recoveryRequest } from "./session";
import ResetByEmail from "./reset";
import team from "../public/swetark-team.png";
import s from "./sign-in.module.css";

export default function SignIn() {
  const {
    access: {
      mode,
      session,
      authenticate,
      signOut,
      verifiedEmail,
      linkError,
      resetProof,
      emailReset,
      reset,
    },
    requested,
    list,
    id,
    go,
  } = useStore();
  const heading = useRef<HTMLHeadingElement>(null);
  function revealForm() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    });
  }
  const registration = requested === "Register";
  const admin = requested === "Login" && id === "admin";
  const service =
    requested === "Service requests" &&
    list("Offering").find((item) => item.id === id);
  const recovery = requested === "Forgot password";
  // Admins keep a one-time code. Hosted clients use their email instead.
  const byEmail = recovery && id !== "admin" && emailReset !== false;
  const account = admin ? "Admin" : "Client";
  // Administrators, and accounts on an offline test server, use an ID.
  const byId = admin || recovery || emailReset === false;
  const brief =
    requested === "Login" || registration ? briefFor(id) : undefined;
  const [creating, setCreating] = useState(registration);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const sendLink = creating && mode === "verified" && !verifiedEmail;
  const [visible, show] = useState(false);
  const [confirmationVisible, showConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const restricted =
    session &&
    (!!brief || registration
      ? session.account === "Admin"
      : requested !== "Login" && !recovery);
  const title = restricted
    ? "Account access"
    : recovery
      ? "Forgot password"
      : !session && creating
        ? "Create your account"
        : admin
          ? "Admin login"
          : brief
            ? "Continue with your brief"
            : "Welcome back";
  if (byEmail && (!session || reset))
    return (
      <section className="card narrow">
        <div className="login-photo" aria-hidden="true">
          <Image
            src={team}
            alt=""
            fill
            sizes="(max-width: 880px) 1px, (max-width: 1214px) 41vw, 498px"
          />
        </div>
        <ResetByEmail />
        <div className={s.routes}>
          <a className={s.accountLink} href="#Login">
            <ArrowLeft size={14} />
            Back to client login
          </a>
        </div>
      </section>
    );
  if (session === undefined) return <p>Checking your session…</p>;
  return (
    <section className="card narrow">
      <div className="login-photo" aria-hidden="true">
        <Image
          src={team}
          alt=""
          fill
          sizes="(max-width: 880px) 1px, (max-width: 1214px) 41vw, 498px"
        />
      </div>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {service && (
        <p>
          Preparing a request for <strong>{service.name}</strong>
        </p>
      )}
      {brief && (
        <p>
          <strong>
            {brief.name || brief.Quantity + " additional seasonal staff"}
          </strong>
        </p>
      )}
      {session ? (
        <>
          <p>
            Signed in as <strong>{session.account}</strong>.{" "}
            {restricted && "This page is unavailable for your account."}
          </p>
          <div className={s.actions}>
            {brief && !restricted ? (
              <Link primary to="New requirement" id={id}>
                Edit requirement
              </Link>
            ) : (
              <Link primary to="Dashboard">
                Open dashboard
              </Link>
            )}
            <button onClick={signOut}>Sign out</button>
          </div>
        </>
      ) : creating &&
        (mode === "closed" || mode === "unavailable" || mode === "loading") ? (
        <>
          <p role="status">
            {mode === "loading"
              ? "Checking registration availability..."
              : mode === "closed"
                ? "New registrations are currently closed. Existing clients can still sign in."
                : "We couldn't check registration availability. Please reload the page."}
          </p>
          {registration ? (
            <Link primary to="Login">
              Sign in
            </Link>
          ) : (
            <button
              type="button"
              className="primary"
              onClick={() => setCreating(false)}
            >
              Sign in
            </button>
          )}
        </>
      ) : done ? (
        <>
          <p aria-live="polite">
            Password updated. Sign in and generate a fresh recovery code in
            Settings.
          </p>
          <Link primary to="Login" id={done === "Admin" ? "admin" : ""}>
            Sign in
          </Link>
        </>
      ) : (
        <>
          <p>
            {recovery
              ? "Enter your ID and the one-time code saved during registration or in Settings. If you lost the code, contact your administrator. Choose a new password without your ID."
              : creating
                ? mode === "verified"
                  ? sendLink
                    ? "Enter your personal or work email. Open the link we send you to continue."
                    : "Email verified. Choose a password to create your account."
                  : "Use a personal or work email. Save your ID and recovery code on the next screen."
                : admin
                  ? "Enter your Admin ID and password to open the admin dashboard."
                  : brief
                    ? "Sign in to edit this requirement."
                    : byId
                      ? "Enter your Client ID and password to open your workspace."
                      : "Enter your email and password to open your workspace."}
          </p>
          <form
            className={s.form}
            key={account + (creating ? "create" : "login") + verifiedEmail}
            onInput={() => setError("")}
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const loginId = String(form.get("loginId") || "").trim(),
                password = String(form.get("password") || "");
              if (sendLink) {
                setBusy(true);
                try {
                  const r = await fetch("/api/session", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "sendVerification", email }),
                  });
                  if (r.ok) {
                    setSentTo(email);
                    resetProof();
                  } else
                    setError(
                      r.status === 429
                        ? "Please wait before requesting another link."
                        : "Email verification is unavailable. Please try again later.",
                    );
                } catch {
                  setError("Unable to reach the server. Try again.");
                } finally {
                  setBusy(false);
                }
                return;
              }
              if (creating || recovery) {
                if (password.trim().length < 10) {
                  setError("Use at least 10 characters for your password.");
                  return;
                }
                if (form.get("confirmPassword") !== password) {
                  setError("Passwords do not match. Please try again.");
                  e.currentTarget
                    .querySelector<HTMLInputElement>("[name=confirmPassword]")
                    ?.focus();
                  return;
                }
              }
              setBusy(true);
              try {
                if (recovery) {
                  const result = await recoveryRequest({
                    action: "recover",
                    loginId,
                    password,
                    code: String(form.get("code")),
                  });
                  setDone(result.account || "Client");
                  return;
                }
                const grant = await authenticate(
                  creating
                    ? {
                        action: "createClient",
                        email: verifiedEmail || email,
                        password,
                      }
                    : { loginId, password, expectedAccount: account },
                );
                if (grant.account !== "Admin" && !grant.db.org) {
                  // Signup and organisation setup can share the same hash.
                  window.scrollTo(0, 0);
                  go("Register", brief || service ? id : "");
                  return;
                }
                if (brief) go("New requirement", id);
                else if (
                  !grant.nav.flat().includes(requested) &&
                  requested !== "Requirement"
                )
                  go("Dashboard");
              } catch (err) {
                setError(
                  err instanceof TypeError
                    ? "Unable to reach the server. Try again."
                    : err instanceof Error
                      ? err.message
                      : "Sign-in failed.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {creating && (
              <div>
                <label htmlFor="signup-email">Email address *</label>
                <input
                  id="signup-email"
                  enterKeyHint="next"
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
                  readOnly={!!verifiedEmail}
                  value={verifiedEmail || email}
                  onChange={(event) => {
                    setSentTo("");
                    resetProof();
                    setEmail(event.target.value);
                  }}
                />
              </div>
            )}
            {!creating && (
              <div>
                <label htmlFor="workspace-id">
                  {recovery
                    ? "Account ID"
                    : byId
                      ? account + " ID"
                      : "Email address"}
                </label>
                <input
                  id="workspace-id"
                  type={byId ? "text" : "email"}
                  enterKeyHint="next"
                  name="loginId"
                  autoComplete="username"
                  required
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  disabled={busy}
                  aria-invalid={!!error}
                />
              </div>
            )}
            {recovery && (
              <label>
                Recovery code
                <input
                  name="code"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  autoComplete="one-time-code"
                  required
                  maxLength={128}
                />
              </label>
            )}
            {sendLink && sentTo && (
              <p className={s.sent} role="status">
                Check your inbox at <strong>{sentTo}</strong>. Open the
                verification link, then choose your password in the tab that
                opens. Check your spam folder if the email is missing.
              </p>
            )}
            {sendLink && linkError && (
              <p role="alert" className={s.error}>
                {linkError}
              </p>
            )}
            {creating && verifiedEmail && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  resetProof();
                  setEmail("");
                  setSentTo("");
                  setError("");
                }}
              >
                Use another email
              </button>
            )}
            {!sendLink && (
              <div>
                <label htmlFor="workspace-password">
                  {creating
                    ? "Create password"
                    : recovery
                      ? "New password"
                      : "Password"}
                </label>
                <div className={s.password}>
                  <input
                    id="workspace-password"
                    aria-describedby={error ? "sign-in-error" : undefined}
                    enterKeyHint={creating || recovery ? "next" : "go"}
                    name="password"
                    required
                    maxLength={256}
                    disabled={busy}
                    type={visible ? "text" : "password"}
                    autoComplete={
                      creating || recovery ? "new-password" : "current-password"
                    }
                    placeholder={
                      creating || recovery
                        ? "At least 10 characters"
                        : undefined
                    }
                    aria-invalid={!!error}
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
            )}
            {!sendLink && (creating || recovery) && (
              <div>
                <label htmlFor="confirm-password">Confirm password</label>
                <div className={s.password}>
                  <input
                    id="confirm-password"
                    name="confirmPassword"
                    enterKeyHint="go"
                    type={confirmationVisible ? "text" : "password"}
                    autoComplete="new-password"
                    maxLength={256}
                    required
                    disabled={busy}
                  />
                  <button
                    type="button"
                    aria-label={
                      confirmationVisible
                        ? "Hide confirmed password"
                        : "Show confirmed password"
                    }
                    onClick={() => showConfirmation(!confirmationVisible)}
                  >
                    {confirmationVisible ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>
            )}
            {error && (
              <p id="sign-in-error" role="alert" className={s.error}>
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Please wait…"
                : recovery
                  ? "Reset password"
                  : creating
                    ? sendLink
                      ? sentTo
                        ? "Resend verification link"
                        : "Send verification link"
                      : "Create account"
                    : "Sign in"}
              <ArrowRight size={17} />
            </button>
          </form>
          {!creating && !recovery && (
            <a
              className={s.forgot}
              href={"#Forgot%20password" + (admin ? "/admin" : "")}
            >
              Forgot password?
            </a>
          )}
          {!admin &&
            !recovery &&
            (creating || mode === "local" || mode === "verified") && (
              <div className={s.switchMode}>
                {creating ? "Already have an ID?" : "New to BusinessSphere?"}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    show(false);
                    showConfirmation(false);
                    setCreating(!creating);
                    setEmail("");
                    revealForm();
                  }}
                >
                  {creating ? "Sign in" : "Create account"}
                </button>
              </div>
            )}
          <div className={s.routes}>
            {admin || recovery ? (
              <a className={s.accountLink} href="#Login">
                <ArrowLeft size={14} />
                Back to client login
              </a>
            ) : (
              <a className={s.accountLink} href="#Login/admin">
                <ShieldCheck size={15} />
                Admin login
              </a>
            )}
          </div>
          <small className={s.note}>
            {emailReset && !admin && !recovery
              ? "Keep your password private."
              : "Keep your password and recovery code private."}
          </small>
        </>
      )}
    </section>
  );
}
