# Swetark BusinessSphere

This repository contains the Next.js application. The public website launch is on hold until client sign-in and organisation registration work on a hosted server. GitHub Pages cannot run the session API.

## Run locally

Open [BusinessSphere](http://localhost:3000) while the local server is running. To start it again, open the project terminal and run `npm run dev`. On Windows, `npm.cmd run dev` also works if PowerShell blocks npm scripts. Dependencies are already installed in this workspace. A fresh checkout needs `npm ci`.

After the intro, scroll, swipe or use the arrow keys to move from the cover through About Us, Vision, CEO Message and Contact Us. The header links jump to each section. On smaller screens, scroll through the text first, then scroll again at the edge to change sections. The logo and Back to home return to the cover. Use [Explore](http://localhost:3000/#Explore) for role briefs and the capacity planner.

With the local site running, run `npm run test:sections` to check navigation, animation, trackpad momentum, touch and reduced motion in Edge.

## Explore

The Explore menu groups BusinessSphere information, service categories and planning tools. [About BusinessSphere](http://localhost:3000/#Explore) lets visitors choose a business challenge and review the corresponding services from the administrator-managed catalogue. [Professional services](http://localhost:3000/#Professional%20services) lists the full catalogue with category and search filters. Selecting an offering opens a request for review after Client sign-in. Visitors can browse without an account. A request is saved only when submitted in the workspace.

## Email addresses

Client signup accepts personal and work addresses, including custom domains. The address pre-fills the business email during registration and can be changed there or in Profile. The site checks address format only. It does not confirm mailbox existence or ownership. No email provider configuration is required. Sign in with your issued ID and password.

## Access on this installation

Use [Client sign-in](http://localhost:3000/#Login) or [Admin login](http://localhost:3000/#Login/admin). Use fictional data on this installation.

### Organisation registration

After creating an ID, complete Profile, Know Your Business, Departments, Chairs, Team and Membership details in order. Each saved step is private to that ID and can be resumed after signing in again. Business questions are optional. Clients can continue without departments, chairs or team members. Each chair must belong to a department. Adding teammates does not issue credentials or send invitations.

Select a plan and review the entries before clicking **Finish registration**. The organisation and its linked records are created together, with membership pending review. A saved service or role brief opens after registration. Existing organisations retain the six sidebar pages for updates.

### Registration and daily work

Use **Copy ID** and **Copy recovery code** after signup. Save the code privately before continuing. If clipboard access is unavailable, select and copy the text manually. Save the current step before navigating away. The warning for unsaved changes lets you stay on the form.

The dashboard highlights draft requirements, candidate reviews and the two earliest dated items from available chair tasks, service targets and membership renewals. Admins can select an organisation and open a filtered review queue. **Clear filters** restores the full list.

Client notifications show up to 100 recent activity entries from other accounts in the same workspace. Read status is saved separately for each login. The admin bell counts new enquiries in the shared inbox. These notifications are in-app only.

### Accounts

- Customers use a Client ID for all business functions. Registration signs in the new owner, displays a one-time recovery code and asks for the organisation profile. Returning owners open their dashboard. A newly created ID starts a separate workspace.
- To join an existing organisation, an owner or team lead adds an active person under Team, then chooses **Issue login**. Everyone signs in with a Client ID. Owners and team leads can manage Team and Profile. Other members cannot. Share the displayed password privately and change it in Settings. Suspended team members lose access.
- Administrators manage verification, membership, matching and review. The separate super administrator signs in under Admin login and manages staff access, integration settings and shared resets. A reset clears business records across all organisations and preserves login records and prior audit history. Linked staff need a corresponding active team record.
- Change passwords and generate one-time recovery codes in Settings. Keep the code privately. [Forgot password](http://localhost:3000/#Forgot%20password) consumes the code, resets the password and invalidates existing sessions. A password change invalidates earlier codes. No email is sent.

## Storage and scope

On a fresh checkout run `node scripts/accounts.mjs` once to initialise the three local IDs and random passwords. Save the output privately. It refuses to overwrite an existing .env.local file. Passwords containing an ID are for localhost testing only. Replace any predictable credentials via Settings before sharing a server.

The session route reads the initial salted scrypt hashes from .env.local and supports the previous client hash files. New logins, changed hashes, recovery-code hashes, permissions and records use `.sphere-clients/workspace.json`. Keep this directory and the environment file private on a writable local disk. A password saved through Settings supersedes the initial hash. Sessions use an HttpOnly cookie, expire after eight hours and end on server restart. One Node process handles the workspace. Do not use a multi-instance or ephemeral deployment with this storage.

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

- Before accepting real customer data, use managed authentication, durable tenant storage, backups, verified recovery, deployment-specific access testing and tamper-resistant audit retention. This local workspace has no email delivery or hosted identity provider.
- The SQL under supabase/migrations is an initial relational schema with row policies, composite tenant keys and restricted grants. It has not been applied remotely. Some related fields use JSON or arrays. Complete the schema for reviews, consent history, notifications, START placements and team administration. Add authorised server transactions for provisioning, transitions and immutable logging. Connect Supabase Auth, implement validation and permission checks, and test with separate tenants in approved staging. Review [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security) and grants before exposing any table.
- Configure approved integrations only after providers supply contracts and test access. No real verification, training, placement or service fulfilment occurs. Account preferences and global controls are stored for demonstration only. The activity log is stored on the local server. Chair history uses linked requests and engagements. Multiple placements require separate selections. The health trend counts strong responses without issuing an audited score.
- Obtain legal and privacy review, branding and membership approval, end-to-end security and accessibility reviews, backup and monitoring plans, and explicit hosting approval.
