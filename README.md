# Swetark BusinessSphere

[Open the public website](https://hr1234-bit.github.io/Swetark-Business-Sphere/)

Until the account server is connected, Sign in opens an availability notice with a contact link. The public edition provides company information, service catalogues, membership information, the role library and the capacity planner. Login, registration, workspace access and submissions remain in the separate Next.js application.

Run `npm run build:pages` and `npm run test:pages` for a local check. After syncing main, `npm run publish:pages` builds, tests and updates the dedicated `gh-pages` branch with the public export. GitHub Pages serves the root of that branch.

## Hosted setup

The repository includes a Next.js server and Supabase migrations. Keep the local and hosted environments separate. GitHub contains the source code. A website deployment needs an authorised Next.js host.

1. Install with `npm ci` on Node 24 and run `npm run build`. The production server must have `SPHERE_BACKEND=supabase`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SPHERE_GATEWAY_SECRET`. Keep the server secret out of all public environment variables. Supply fresh hosted admin IDs and hashes separately. Never deploy the local test credentials or `.sphere-clients`.
2. The initial Supabase project has the three migrations in this repository. On a new project apply them in version order. For the gateway generate a random 48-byte base64url secret, put it only in private server settings, and substitute its SHA-256 hexadecimal digest for `__GATEWAY_DIGEST__` in `scripts/sphere-gateway.ts.template`. Deploy that result as the `sphere-gateway` Edge Function with its own key check and platform JWT verification disabled. The function uses its managed server key to access only the fixed workspace RPC. Never save a service role key in the website.
3. Leave `SPHERE_SIGNUP=closed` until the project's [custom SMTP sender](https://supabase.com/docs/guides/auth/auth-smtp) is configured. In Supabase Auth, set Site URL to the HTTPS account server origin. Copy [the verification email](supabase/templates/verify-email.html) into **both** Confirm signup and Magic Link templates. Disable link tracking in the email provider to preserve URL fragments. Test `SPHERE_SIGNUP=verified` in a private deployment with a real external inbox before opening registration. The browser removes the token hash from the URL and submits it to the server. Supabase confirms the address, then a short-lived HttpOnly cookie binds password setup to that address for 15 minutes. Returning clients sign in with their email and password. Forgotten passwords use the same two templates: the server adds the Client IDs to `redirect_to` on its own origin, and the template then shows the reset content instead. A subject of `{{$r:=slice (print .RedirectTo .SiteURL) (len .SiteURL)}}{{$k:=printf "%.3s" $r}}{{if eq $k "/?e"}}{{$r = slice $r 10}}Question from {{slice $r 37 (index $r 0)}}{{else if eq $k "/?r"}}Reset your password{{else}}Verify your BusinessSphere email{{end}}` tells the emails apart (Supabase allows 255 characters).
4. Run `npm run test:db` for isolated SQL checks and `npm run test:verified` after building for registration with simulated email links. With the server configuration saved privately in `.env.hosted.local`, `npm run test:hosted` checks the closed signup gate and login sessions across separate Next.js processes. This test creates temporary session and rate-limit records. It does not send email.
5. Check the deployed URL and try an external signup, registration, repeat login, sign-out and admin access before inviting users.

### Email from hr@swetark.com

Sign in with the Supabase CLI for the BusinessSphere project. Save `SPHERE_SMTP_USER=hr@swetark.com` and `SPHERE_SMTP_APP_PASSWORD` in the ignored `.env.mail.local` file on the administrator's machine. Use a dedicated Google app password with two-step verification enabled. Keep mail credentials off the web server and out of GitHub.

To set up the HR sender before deploying the account server, run `node scripts/setup-mail.mjs validate --sender-only`, then `node scripts/setup-mail.mjs diff --sender-only`. Review `scripts/supabase-smtp.toml` and run `node scripts/setup-mail.mjs push --sender-only`. This changes project-wide SMTP delivery only. It leaves verification templates, the site URL and signup settings untouched. The offline check uses dummy credentials and sends no email.

For the complete verification flow, first check the HTTPS account origin and save it in `scripts/pages-workspace.json`.

- Run `node scripts/setup-mail.mjs validate` for an offline configuration check with dummy credentials.
- Run `node scripts/setup-mail.mjs diff` to compare the email settings against the project. Review the proposed settings in `scripts/supabase-mail.toml` and `scripts/supabase-smtp.toml`. The command hides remote values.
- Run `node scripts/setup-mail.mjs push` to apply the sender, account origin, email confirmations and both link templates. This updates project-wide Supabase Auth settings. It does not send email.
- Test with an authorised inbox before enabling public signup. Verify that the message comes from hr@swetark.com and the link opens the account server. Keep the password in a password manager and remove it from the local file when finished.

### Deploy the account server

[Open the Render setup for this repository](https://render.com/deploy?repo=https://github.com/hr1234-bit/Swetark-Business-Sphere). The blueprint uses a free Node service in Frankfurt for testing. It would sleep when idle, so `instrumentation.ts` requests a small file through the public address every 10 minutes. One always-on service uses at most 744 of the 750 free hours a month; do not add a second free service to the same workspace. Automatic deploys are disabled so a source update alone cannot publish the account server.

1. For first-time setup only, run `node scripts/prepare-hosted.mjs` with the private Supabase settings already in `.env.hosted.local`. This creates two independent starter passwords in the ignored `.local-tools/hosted-access.txt` and appends their IDs and salted hashes to the private settings. Transfer the passwords to a password manager and remove the plaintext file. Existing accounts are never overwritten.
2. Enter the requested private settings from `.env.hosted.local` in Render. Keep all passwords, hashes and private keys out of GitHub. The startup check must reach the database gateway before the server opens its port.
3. Verify the deployment belongs to the correct workspace. Test `/#Login` with a client and the administrator, and logout on its HTTPS origin. Set only that origin (without a trailing slash) in `scripts/pages-workspace.json`. Keep `signup` false until email verification has passed on the account server. The public export contains links only.
4. To check the header without deploying, run `node scripts/build-pages.mjs --preview-login` then `node tests/pages.mjs --preview-login`. Repeat with `--preview-signup`. These exports use a reserved test address and are isolated from publishing.
5. After testing, sync main and publish the approved public changes with `npm run publish:pages`. Check both mobile and desktop on the live site before sharing.

### Hosted storage model

The application stores a revisioned JSON snapshot in `sphere_workspace`, hashed session IDs in `sphere_sessions`, and throttling counters in `sphere_limits`. Only the backend can use the storage RPC. The API enforces workspace boundaries. Each update checks the previous revision so concurrent saves cannot silently overwrite each other. The initial 20 relational tables are available for future migration. They are not populated by the snapshot adapter. This design is suitable for a small pilot. Concurrent work across different organisations can lead to a refresh prompt. Move high-volume workloads to per-organisation transactions before scaling.

## Run locally

Open [BusinessSphere](http://localhost:3000) while the local server is running. To start it again, open the project terminal and run `npm run dev`. On Windows, `npm.cmd run dev` also works if PowerShell blocks npm scripts. Dependencies are already installed in this workspace. A fresh checkout needs `npm ci`.

After the intro, scroll, swipe or use the arrow keys to move from the cover through About Us, Vision, CEO Message and Contact Us. The header links jump to each section. On smaller screens, scroll through the text first, then scroll again at the edge to change sections. The logo and Back to home return to the cover. Use [Explore](http://localhost:3000/#Explore) for role briefs and the capacity planner.

With the local site running, run `npm run test:sections` to check navigation, animation, trackpad momentum, touch and reduced motion in Edge.

## Explore

The Explore menu groups BusinessSphere information, service categories and planning tools. [About BusinessSphere](http://localhost:3000/#Explore) lets visitors choose a business challenge and review the corresponding services from the administrator-managed catalogue. [Professional services](http://localhost:3000/#Professional%20services) lists the full catalogue with category and search filters. Selecting an offering opens a request for review after Client sign-in. Visitors can browse without an account. A request is saved only when submitted in the workspace.

## Email addresses

Client signup accepts personal and work addresses, including custom domains. The address pre-fills the business email during registration and can be changed there or in Profile. New client signup defaults to closed, including on localhost. Existing accounts remain usable. To test real verification locally, use a dedicated development Supabase project configured with the local Site URL, email templates, private server settings and verified signup. The isolated browser suite alone opts into offline fixture creation. Sign in with your issued ID and password.

## Access on this installation

Everyone uses the same [sign-in page](http://localhost:3000/#Login). The credentials decide which workspace opens. Use fictional data on this installation.

### Organisation registration

After creating an ID, complete Profile, Know Your Business, Departments, Chairs, Team and Membership details in order. Each saved step is private to that ID and can be resumed after signing in again. Business questions are optional. Clients can continue without departments, chairs or team members. Each chair must belong to a department. Adding teammates does not issue credentials or send invitations.

Select a plan and review the entries before clicking **Finish registration**. The organisation and its linked records are created together, with membership pending review. A saved service or role brief opens after registration. Existing organisations retain the six sidebar pages for updates.

### Registration and daily work

Use **Copy ID** after signup. The offline test server also shows a one-time recovery code; hosted clients reset by email and never receive one. If clipboard access is unavailable, select and copy the text manually. Save the current step before navigating away. The warning for unsaved changes lets you stay on the form.

The dashboard highlights draft requirements, candidate reviews and the two earliest dated items from available chair tasks, service targets and membership renewals. Admins can select an organisation and open a filtered review queue. **Clear filters** restores the full list.

Client notifications show up to 100 recent activity entries from other accounts in the same workspace. Read status is saved separately for each login. The admin bell counts new enquiries in the shared inbox. These notifications are in-app only.

### Accounts

- Questions from Contact Us and **Help** in Settings are saved in the admin Inbox and emailed to the HR mailbox (`app/api/session/enquiry.ts`). They use the same Supabase sender and templates, at most one a minute and 12 an hour, so sign-up emails keep working. The email's button opens a reply addressed to the person who asked. `SPHERE_ENQUIRY_EMAIL` changes the mailbox; change the address in both templates too.
- Team members can view Know Your Business, Departments and Chairs, and update chair tasks. Only owners and team leads can change those pages. The server enforces this.
- Every **Sign out** button asks for confirmation first (`app/sign-out.tsx`).
- A guided tour opens once for each new arrival: visitors on the home page, new clients during registration, clients on their dashboard and the administrator. Signed-in people repeat it with **Take the tour** in the profile menu at the top right, which also shows their name, role, organisation and email. Steps live in `app/tour.tsx`; `npm run test:tour` walks every step on desktop and phone sizes.
- Customers sign in with their email. The Client ID is only a reference. Registration signs in the new owner, displays the Client ID and asks for the organisation profile. Returning owners open their dashboard. A newly created ID starts a separate workspace.
- To join an existing organisation, an owner or team lead adds an active person under Team, then chooses **Issue login**. Each member signs in with the email saved in Team, and an email can belong to only one login. On the hosted server the first correct sign-in emails a confirmation link instead of opening the workspace; team leads and members get in only after opening it. Changing the saved email asks for confirmation again. The owner and team leads can set a new password for any other member from the same page; it ends that member's sessions. Owners and team leads can manage Team and Profile. Other members cannot. Share the displayed password privately and change it in Settings. Suspended team members lose access.
- Administrators manage verification, membership, matching and review. The separate super administrator uses the same sign-in page and manages staff access, integration settings and shared resets. A reset clears business records across all organisations and preserves login records and prior audit history. Linked staff need a corresponding active team record.
- Administrators can reset a client password under Organisations after confirming who is asking. The temporary password is displayed once. The reset ends open sessions and is recorded in the audit log. Admin accounts and suspended logins are excluded.
- Change passwords in Settings. On the hosted server, clients choose **Forgot password?** and enter their email. The email carries a one-time link to choose a new password; saving it ends existing sessions. Replies never reveal whether an address is registered. The first client login uses its registered business email until it issues a team login. The hosted administrator works the same way: `SPHERE_ADMIN_EMAIL_SHA256` in `render.yaml` holds the SHA-256 of that mailbox, the original Admin ID and password stop working, and the first password is set through **Forgot password?**. Logins on the offline server use a one-time recovery code from Settings instead.

## Storage and scope

On a fresh checkout run `node scripts/accounts.mjs` once to initialise the three local IDs and random passwords. Save the output privately. It refuses to overwrite an existing .env.local file. Passwords containing an ID are for localhost testing only. Replace any predictable credentials via Settings before sharing a server.

In local mode the session route reads the initial salted scrypt hashes from .env.local and supports the previous client hash files. New logins, changed hashes, recovery-code hashes, permissions and records use `.sphere-clients/workspace.json`. Keep this directory and the environment file private on a writable local disk. A password saved through Settings supersedes the initial hash. Sessions use an HttpOnly cookie, expire after eight hours and end on server restart. One Node process handles the workspace. Do not use a multi-instance or ephemeral deployment with this storage.

The server filters workspace records and checks writes against the signed-in account, assigned organisation and record status. Changes are visible from other browsers connected to the same server on sign-in, navigation, tab focus or reload. Older browser records in `swetark-demo-v2` are untouched. They have no verified server ownership, so they are never automatically uploaded or merged.

## Walkthrough

1. Review Departments and Chairs. Create a chair from a department or start a new requirement directly. Know Your Business is optional.
2. Open New requirement. Try one Accounts Executive in Ahmedabad with Tally, GST and Excel. Save a draft or submit. Reload to check persistence.
3. Sign out and sign in as Admin. Open Requirements, select the new record and advance through Under review and Matching. Review the fictional candidates, add a rationale and approve a recommendation.
4. Sign back in as Client. Under Recommendations, shortlist and confirm a candidate. The administrator starts and completes the assignment under Engagements. Once all positions are completed, close the requirement.
5. For unfilled demand, sign in as Admin, move a requirement through review and matching and expand Refer unfilled demand to START. Administrators advance the simulated stages, including consent and assessment. The organisation makes the employer selection. The administrator confirms engagement. An existing referral starts in training.
6. Try Business health, submit a month and use Print / Save PDF in Monthly reports. SWOT shows a selected quarter alongside its predecessor. Growth opportunities creates requests for the admin delivery queue.
7. Use Admin for the audit view. Integration records describe plans only.

## Technical notes

The Next.js App Router root hosts hash-addressable views. The session API supplies role-specific workspace data. app/model.ts contains fixtures, a matching provider and a disconnected programme adapter. Matching compares comma-separated terms and declared preferences. Ordering counts matching checks. Human review remains necessary. The homepage features a role library and a staffing calculator. The header, intro and browser tab use the Rise emblem in `public/sphere-rise.svg`. The boardroom and office imagery is AI-generated.

Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:browser` and `npm run test:db`. Browser tests use a temporary Edge context and local port 3147, generating screenshots under tests. The database test uses disposable PGlite with a stand-in for auth.uid(). It exercises table creation, tenant visibility, blocked cross-tenant writes, role escalation and approval restrictions. It does not test Supabase Auth or hosted infrastructure.

## Before live use

- To read saved data in Supabase, open the `live_` views in the Table Editor, such as `live_client_logins` and `live_companies`. They read `sphere_workspace` directly, are always current and exclude password hashes. Website visitors cannot read them. The unprefixed tables from the first migration are reserved and stay empty.
- Before accepting customer data, verify email delivery and recovery, plan backups, and review access controls and retention in the deployed environment.
- Configure approved integrations only after providers supply contracts and test access. No real verification, training, placement or service fulfilment occurs. Account preferences and global controls are stored for demonstration only. The activity log is part of the workspace data. Chair history uses linked requests and engagements. Multiple placements require separate selections. The health trend counts strong responses without issuing an audited score.
- Obtain legal and privacy review, branding and membership approval, end-to-end security and accessibility reviews, backup and monitoring plans, and explicit hosting approval.
