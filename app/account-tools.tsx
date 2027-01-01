import type { Row } from "./model";
import { useState } from "react";
import { useStore, CopyValue } from "./ui";
import { recoveryRequest } from "./session";

export function IssueAccess({
  member,
  existing,
}: {
  member: string;
  existing?: boolean;
}) {
  const { access } = useStore();
  const [issued, set] = useState<{
    loginId: string;
    password: string;
    account: string;
    email?: string;
  }>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  if (existing && !issued) return null;
  return (
    <div>
      {!issued ? (
        <button
          disabled={busy}
          onClick={async () => {
            wait(true);
            try {
              set(await access.commit({ action: "provision", member }));
            } catch (err) {
              const reason = err instanceof Error ? err.message : "";
              warn(
                reason.includes("email")
                  ? reason
                  : "Could not issue access. Check that this member is active and refresh the page.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          {member === "staff" ? "Create staff login" : "Issue login"}
        </button>
      ) : (
        <div className="clientIdentity">
          <strong>
            {issued.email
              ? "Login email · " + issued.email
              : issued.account + " ID · " + issued.loginId}
          </strong>
          <p>
            Initial password · <code>{issued.password}</code>
          </p>
          <small>
            Save these now and share them privately. The password is displayed
            only here.
            {issued.email &&
              " At the first sign-in, we email them a link to confirm their address."}
          </small>
        </div>
      )}
      {error && <p aria-live="polite">{error}</p>}
    </div>
  );
}

// Shown to the owner and team leads. Members never see the Team page.
export function MemberPassword({ member }: { member: Row }) {
  const { access } = useStore();
  const [visible, show] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [done, setDone] = useState("");
  if (access.session?.account !== "Client") return null;
  if (member.Login === access.session.loginId)
    return (
      <p>
        This is your own login. Change your password in{" "}
        <a href="#Settings">Settings</a>.
      </p>
    );
  const field = "member-password-" + member.id;
  return (
    <details>
      <summary>Change password</summary>
      <p>
        Choose a new password for {member.name}. Their old password stops
        working and they are signed out.
      </p>
      <form
        className="memberPassword"
        onInput={() => {
          warn("");
          setDone("");
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const password = String(data.get("password"));
          if (password.trim().length < 10)
            return warn("Use at least 10 characters for the password.");
          if (password !== data.get("confirmPassword"))
            return warn("Passwords do not match. Please try again.");
          wait(true);
          warn("");
          try {
            await access.commit({
              action: "memberPassword",
              member: member.id,
              password,
            });
            form.reset();
            show(false);
            setDone(
              "Password changed. Give it to " +
                member.name +
                " privately. They sign in with " +
                member.Email +
                ".",
            );
          } catch (err) {
            warn(
              err instanceof Error
                ? err.message
                : "Could not change the password. Try again.",
            );
          } finally {
            wait(false);
          }
        }}
      >
        <div className="grid">
          <div>
            <label htmlFor={field}>New password *</label>
            <input
              id={field}
              name="password"
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 10 characters"
              maxLength={256}
              required
            />
          </div>
          <div>
            <label htmlFor={field + "-confirm"}>Confirm password *</label>
            <input
              id={field + "-confirm"}
              name="confirmPassword"
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              maxLength={256}
              required
            />
          </div>
        </div>
        {error && (
          <p role="alert" className="formError">
            {error}
          </p>
        )}
        <div className="row">
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : "Save password"}
          </button>
          <button type="button" onClick={() => show(!visible)}>
            {visible ? "Hide password" : "Show password"}
          </button>
        </div>
      </form>
      {done && <p role="status">{done}</p>}
    </details>
  );
}

export function ClientLogins({ org }: { org: string }) {
  const { access } = useStore();
  const [issued, set] = useState<{
    loginId: string;
    password: string;
    email?: string;
  }>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const logins = access.session?.clients?.filter((c) => c.org === org) ?? [];
  if (!logins.length) return null;
  return (
    <div>
      <h4>Client logins</h4>
      {logins.map((login) => (
        <div className="record spread" key={login.id}>
          <div>
            <div>
              <strong>{login.id}</strong>
            </div>
            <small>
              {[login.name, login.email].filter(Boolean).join(" · ")}
            </small>
          </div>
          {login.active ? (
            <button
              type="button"
              disabled={busy}
              aria-label={"Reset password for " + login.id}
              onClick={async () => {
                if (
                  !confirm(
                    "Reset the password for " +
                      login.id +
                      "? Only continue if you have confirmed who is asking. They will be signed out, and their old password will stop working.",
                  )
                )
                  return;
                wait(true);
                warn("");
                set(undefined);
                try {
                  set(
                    await access.commit({
                      action: "resetClient",
                      target: login.id,
                    }),
                  );
                } catch (err) {
                  warn(
                    err instanceof Error
                      ? err.message
                      : "Could not reset the password. Try again.",
                  );
                } finally {
                  wait(false);
                }
              }}
            >
              Reset password
            </button>
          ) : (
            <span className="pill">Suspended</span>
          )}
        </div>
      ))}
      {issued && (
        <div className="clientIdentity" role="status">
          <strong>
            {issued.email
              ? "Login email · " + issued.email
              : "Client ID · " + issued.loginId}
          </strong>
          <p>
            Temporary password · <code>{issued.password}</code>
          </p>
          <CopyValue label="temporary password" value={issued.password} />
          <p>
            Give it to the client by phone or in person. It is displayed only
            here. Ask them to change it in Settings after signing in.
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="formError">
          {error}
        </p>
      )}
    </div>
  );
}

export function AccountTools() {
  const { access } = useStore();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("");
  const [busy, wait] = useState(false);
  const session = access.session;
  if (!session) return null;
  // Hosted clients reset by email. Admins and local test servers use a code.
  const byEmail = session.resetEmail !== undefined;
  return (
    <>
      <div className="card">
        <h3>Change password</h3>
        <p>
          Use at least 10 characters and leave your ID out. Changing a password
          signs out other sessions
          {byEmail ? "." : " and clears the previous recovery code."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const el = e.currentTarget;
            const form = new FormData(el);
            const next = String(form.get("next"));
            setStatus("");
            if (next !== form.get("repeat")) {
              setStatus("Passwords do not match.");
              return;
            }
            wait(true);
            try {
              await recoveryRequest({
                action: "changePassword",
                loginId: session.loginId,
                password: String(form.get("old")),
                next,
              });
              el.reset();
              setCode("");
              await access.refresh();
              setStatus(
                byEmail
                  ? "Password updated."
                  : "Password updated. Generate a new recovery code below.",
              );
            } catch {
              setStatus(
                "Check your current password and choose a different password without your ID.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          <div className="grid3">
            <label>
              Existing password
              <input
                name="old"
                type="password"
                required
                autoComplete="current-password"
                maxLength={256}
              />
            </label>
            <label>
              New password
              <input
                name="next"
                type="password"
                required
                autoComplete="new-password"
                minLength={10}
                maxLength={256}
              />
            </label>
            <label>
              Confirm password
              <input
                type="password"
                name="repeat"
                autoComplete="new-password"
                required
                maxLength={256}
              />
            </label>
          </div>
          <button disabled={busy}>Change password</button>
        </form>
        <p aria-live="polite">{status}</p>
      </div>
      {byEmail && (
        <div className="card">
          <h3>Sign-in email</h3>
          {session.resetEmail ? (
            <p>
              You sign in with <strong>{session.resetEmail}</strong>. If you
              forget your password, choose <strong>Forgot password?</strong> on
              the sign-in page and we&apos;ll send a reset link to this email.
            </p>
          ) : (
            <p>No email is saved for this login. Contact Swetark to add one.</p>
          )}
        </div>
      )}
      <div className="card" hidden={byEmail}>
        <h3>Password recovery</h3>
        <p>
          Save a one-time code privately. Use it with Forgot password to choose
          a new password. Generating another code invalidates the previous one.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            wait(true);
            setCode("");
            setStatus("");
            try {
              const result = await recoveryRequest({
                action: "recoveryCode",
                loginId: session.loginId,
                password: String(new FormData(form).get("current")),
              });
              setCode(result.code || "");
              await access.refresh();
              form.reset();
            } catch {
              setStatus(
                "Could not create the code. Check your current password and try again.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            Current password
            <input
              type="password"
              name="current"
              autoComplete="current-password"
              required
              maxLength={256}
            />
          </label>
          <button disabled={busy}>Generate recovery code</button>
        </form>
        {code && (
          <p>
            Save this code now ·{" "}
            <strong className="recoveryCode">{code}</strong>
            <CopyValue label="recovery code" value={code} />
          </p>
        )}
        {status.includes("code.") && <p aria-live="polite">{status}</p>}
      </div>
      {session.superAdmin && (
        <div className="card">
          <h3>Administrator access</h3>
          <p>
            Staff can manage operations. Only the super administrator can issue
            staff access, reset records and manage platform settings.
          </p>
          <IssueAccess member="staff" />
          {session.staff?.map((user) => (
            <div key={user.id} className="record spread">
              {user.id}
              <button
                onClick={async () => {
                  try {
                    await access.commit({
                      action: "toggleStaff",
                      target: user.id,
                    });
                  } catch {
                    setStatus("Could not update access.");
                  }
                }}
              >
                {user.disabled ? "Enable" : "Disable"}
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
