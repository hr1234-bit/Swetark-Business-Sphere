import { TourButton } from "./tour";
import { Explore, type usePlanning } from "./home";
import { Header, companyPages } from "./header";
import { briefFor } from "./briefs";
import { BackHome, Link, useStore, CopyValue } from "./ui";
import RegistrationWizard from "./registration";
import { Catalogue, Guide } from "./solutions";
import SignIn from "./sign-in";
import { publicOnly, sitePath, accountOrigin, publicSignup } from "./site-mode";
const info: Record<string, string[]> = {
  "Account access": accountOrigin
    ? ["Open your workspace", "Use your email and password to sign in."]
    : [
        "Sign-in is currently unavailable",
        "Sign-in and new registrations are currently closed. For help with an existing account, contact Swetark.",
      ],
  Privacy: [
    "Your information",
    publicOnly
      ? "The capacity planner and service filters run in your browser. This site does not collect sign-in details or save enquiries. Links to other websites open services with their own privacy policies."
      : "BusinessSphere stores account details and business records for your organisation and authorised staff. Contact Swetark if you need help accessing or correcting your records.",
  ],
  Terms: [
    "Using BusinessSphere",
    "Workspace entries do not create contracts, placements or service commitments. Membership benefits and pricing are subject to approval.",
  ],
};
export const publicPages = [
  "Home",
  "Explore",
  ...(publicOnly ? ["Account access"] : []),
  ...(publicOnly ? [] : ["Login", "Forgot password", "Register"]),
  "Membership",
  "Contact",
  "About",
  ...companyPages,
  "Professional services",
  "How it works",
  "Chair-based solutions",
  "Business growth",
  ...Object.keys(info),
];
export function Plans() {
  const { list, company } = useStore();
  const plans = list("Plan");
  const features = ["Features", "Reports", "Support", "Pricing"];
  if (!plans.length) return <p>No membership plans are currently available.</p>;
  return (
    <div className="planGrid">
      {plans.map((plan) => (
        <article
          key={plan.id}
          className="planTier"
          data-current={company.Plan === plan.name}
        >
          <h3>
            {plan.name}
            {company.Plan === plan.name && <small>Current plan</small>}
          </h3>
          <dl>
            {features.map((field) => (
              <div key={field}>
                <dt>{field}</dt>
                <dd>{plan[field] || "To be confirmed"}</dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
    </div>
  );
}
export default function Public({
  planning,
}: {
  planning: ReturnType<typeof usePlanning>;
}) {
  const {
    page,
    list,
    id: briefId,
    access: { mode, session, signOut, recovery },
  } = useStore();
  const destination = session?.registration?.returnId || briefId;
  const brief = briefFor(destination);
  const service = list("Offering").find((item) => item.id === destination);
  const briefTitle =
    brief?.name || brief?.Quantity + " additional seasonal staff";
  const signingIn = page === "Login" || page === "Forgot password";
  if (page === "Explore") return <Explore {...planning} />;

  return (
    <>
      <Header current={page} briefId={brief ? briefId : undefined} />
      <div className="public">
        <main
          className={
            "wrap blocky " +
            (signingIn ? "signin" : page === "Register" ? "setup" : "")
          }
        >
          <BackHome />
          {!signingIn && (
            <>
              {page !== "Register" && <small>Swetark BusinessSphere</small>}
              <h1>
                {page === "Register"
                  ? "Register your organisation"
                  : page === "Business growth"
                    ? "Business growth services"
                    : page}
              </h1>
            </>
          )}
          {info[page] && (
            <article className="card prose">
              <h2 id={page === "Account access" ? "login-status" : undefined}>
                {info[page][0]}
              </h2>
              <p>{info[page][1]}</p>
              {page === "Account access" && accountOrigin && (
                <div className="row">
                  <a className="primary" href={accountOrigin + "/#Login"}>
                    Client login
                  </a>
                  {publicSignup && (
                    <a href={accountOrigin + "/#Register"}>Create account</a>
                  )}
                </div>
              )}
              {page === "Account access" && !accountOrigin && (
                <Link primary to="Contact Us">
                  Contact Swetark
                </Link>
              )}
              {!publicOnly && page === "Privacy" && (
                <small>
                  Location lists use{" "}
                  <a href={sitePath + "/locations/credits.txt"}>
                    GeoNames data (CC BY 4.0)
                  </a>
                  . Your location is selected manually.
                </small>
              )}
            </article>
          )}
          {(page === "How it works" || page === "Chair-based solutions") && (
            <Guide chair={page === "Chair-based solutions"} />
          )}
          {signingIn && <SignIn />}
          {page === "Register" && (
            <section className="card">
              <div className="spread clientIdentity">
                <div>
                  <small>Your {session?.account} ID</small>
                  <div className="identityLine">
                    <h3>{session?.loginId}</h3>
                    {session && (
                      <CopyValue label="ID" value={session.loginId} />
                    )}
                  </div>
                  {recovery ? (
                    <p>
                      One-time recovery code
                      <strong className="recoveryCode">{recovery}</strong>
                      <CopyValue value={recovery} label="recovery code" />
                      <br />
                      Save your ID and code privately. This code is shown only
                      once.
                    </p>
                  ) : (
                    <p>
                      {session?.resetEmail ? (
                        <>
                          Sign in with <strong>{session.resetEmail}</strong> and
                          your password. Your ID is only a reference for
                          support.
                        </>
                      ) : (
                        "Use this ID and your password to resume setup."
                      )}
                    </p>
                  )}
                </div>
                <div className="row">
                  <TourButton />
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        !document.querySelector(
                          "[data-registration-dirty=true]",
                        ) ||
                        window.confirm(
                          "Sign out and discard unsaved changes on this step?",
                        )
                      )
                        void signOut();
                    }}
                  >
                    Sign out
                  </button>
                </div>
              </div>
              <p>
                {brief && (
                  <strong>
                    {briefTitle} · Your brief will open after registration.{" "}
                  </strong>
                )}
                {service && (
                  <strong>
                    {service.name} · Your service request will open after
                    registration.{" "}
                  </strong>
                )}
                You can save your progress and sign in again to continue.
              </p>
              <RegistrationWizard
                notices={
                  <details className="notices">
                    <summary>Terms and privacy notice</summary>
                    <p>{info.Terms[1]}</p>
                    <p>{info.Privacy[1]}</p>
                  </details>
                }
                key={session?.loginId}
                returnId={brief || service ? destination : ""}
              />
            </section>
          )}
          {page === "Membership" && (
            <>
              <p>
                Compare membership levels. Benefits and pricing are being
                finalised.
              </p>
              <Plans />
              {publicOnly ||
              (!session && mode !== "local" && mode !== "verified") ? (
                <Link primary to="Contact Us">
                  Ask about membership
                </Link>
              ) : session ? (
                <Link
                  primary
                  to={
                    session.account === "Admin"
                      ? "Dashboard"
                      : "Membership details"
                  }
                />
              ) : (
                <Link primary to="Register">
                  Create an ID
                </Link>
              )}
            </>
          )}
          {["Professional services", "Business growth"].includes(page) && (
            <Catalogue />
          )}
        </main>
        <footer className="wrap spread">
          <small>© {new Date().getFullYear()} Swetark BusinessSphere</small>
          <div className="row">
            {["Privacy", "Terms", "Contact Us"]
              .filter(
                (n) =>
                  n !== page && (page !== "Register" || n === "Contact Us"),
              )
              .map((n) => (
                <a key={n} href={"#" + n}>
                  {n}
                </a>
              ))}
          </div>
        </footer>
      </div>
    </>
  );
}
