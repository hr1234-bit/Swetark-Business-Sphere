import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useStore } from "./ui";
import s from "./sign-out.module.css";

// Every sign-out button asks first, so a mistaken click changes nothing.
export function SignOut({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  const [asking, ask] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => ask(true)}>
        {children}
        Sign out
      </button>
      {asking &&
        createPortal(<Confirm close={() => ask(false)} />, document.body)}
    </>
  );
}

function Confirm({ close }: { close: () => void }) {
  const {
    access: { signOut },
  } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [unsaved] = useState(
    () => !!document.querySelector("[data-registration-dirty=true]"),
  );
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    window.addEventListener("hashchange", close);
    return () => {
      window.removeEventListener("hashchange", close);
      // Closing returns focus to the button that opened the question.
      element?.close();
    };
    // The dialog opens once. Its parent keeps the same close action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <dialog
      ref={dialog}
      className={s.confirm}
      aria-labelledby="sign-out-title"
      aria-describedby="sign-out-text"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) close();
      }}
    >
      <div className={s.body}>
        <h2 id="sign-out-title">Do you want to sign out?</h2>
        <p id="sign-out-text">
          {unsaved
            ? "Unsaved changes on this step will be lost. "
            : "Anything you have typed but not saved will be lost. "}
          You will need your password to sign in again.
        </p>
        <div className={s.actions}>
          <button type="button" autoFocus disabled={busy} onClick={close}>
            Stay signed in
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await signOut();
              close();
            }}
          >
            {busy ? "Signing out..." : "Yes, sign out"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
