import { useState } from "react";
import { Form, useStore } from "./ui";

export function ViewOnly() {
  return (
    <p>
      You can view these details. Only the owner or a team lead can change them.
    </p>
  );
}

// A question from Settings. The server adds the name and email of the login.
export function Help() {
  const { access } = useStore();
  const email = access.session?.profile.email;
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="card">
      <h3>Help</h3>
      {sent ? (
        <>
          <p role="status">
            Question sent. We will reply to <strong>{email}</strong>.
          </p>
          <button type="button" onClick={() => setSent(false)}>
            Ask another question
          </button>
        </>
      ) : (
        <>
          <p>
            Have a question? Type it here and we will reply to{" "}
            <strong>{email || "your email"}</strong>.
          </p>
          {error && (
            <p role="alert" className="formError">
              {error}
            </p>
          )}
          <Form
            fields="*Notes:Your question"
            submit="Send question"
            onSave={async (r) => {
              setError("");
              try {
                await access.commit({
                  rows: [{ kind: "Enquiry", org: "", status: "New", ...r }],
                });
                setSent(true);
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Could not send. Please try again.",
                );
              }
            }}
          />
        </>
      )}
    </div>
  );
}
