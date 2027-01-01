import { useState } from "react";
import { Form, useStore } from "./ui";

export function ViewOnly() {
  return (
    <p>
      You can view these details. Only the owner or a team lead can change them.
    </p>
  );
}

// The server saves each question in the admin Inbox and emails it to HR. For a
// signed-in person it uses the name and email of that login.
function Question({
  email,
  guest = false,
}: {
  email: string;
  guest?: boolean;
}) {
  const { access } = useStore();
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  if (sentTo)
    return (
      <>
        <p role="status">
          Question sent. We will reply to <strong>{sentTo}</strong>.
        </p>
        <button type="button" onClick={() => setSentTo("")}>
          Ask another question
        </button>
      </>
    );
  return (
    <>
      <p>
        {email ? (
          <>
            Have a question? Type it here and we will reply to{" "}
            <strong>{email}</strong>.
          </>
        ) : (
          "Have a question? Type it here and we will reply to your email."
        )}
      </p>
      {error && (
        <p role="alert" className="formError">
          {error}
        </p>
      )}
      <Form
        fields={
          (guest ? "*name:Your name|*Email:Your email|" : "") +
          "*Notes:Your question"
        }
        submit="Send question"
        onSave={async (r) => {
          setError("");
          try {
            await access.commit({
              rows: [{ ...r, kind: "Enquiry", org: "", status: "New" }],
            });
            setSentTo(r.Email || email || "your email");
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
  );
}
export function Help() {
  const email = useStore().access.session?.profile.email ?? "";
  return (
    <div className="card">
      <h3>Help</h3>
      <Question email={email} />
    </div>
  );
}
export function ContactQuestion() {
  const { session } = useStore().access;
  const client = session?.account === "Client";
  return (
    <Question
      key={session?.loginId ?? ""}
      email={client ? session.profile.email : ""}
      guest={!client}
    />
  );
}
