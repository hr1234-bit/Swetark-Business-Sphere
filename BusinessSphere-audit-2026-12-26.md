# Swetark BusinessSphere website review

26 December 2026 · Local Next.js project · Compared with the supplied 28-section master brief

## Follow-up after implementation

The findings below describe the **original build**. The following changes have since been implemented and tested on the local installation.

| Area | Follow-up |
| --- | --- |
| Accounts | Client, Organisation and Admin login links, self-registration for new workspaces, team logins and a separate super administrator are available. Existing IDs open their saved dashboard. Use Settings for password changes and one-time recovery codes. |
| Shared records | Two isolated browser profiles connected to one local server saw the same authorised organisation and service request. An unrelated client did not see them. Previously saved browser-only data remains in the original browser. |
| Hiring | Rejection and consent withdrawal returned the last outstanding recommendation to Matching. Staff can open a START referral only after review, in the matching or selection stages with an outstanding vacancy and a recorded gap. The fictional example includes consent. |
| Membership and forms | Suspended and expired organisations cannot write business changes. A suspended membership was tested. The phone field rejects plus signs alone. Membership plan descriptions are informational. No commercial entitlement rules have been assumed. |
| Catalogue and dashboards | The 23 challenges have individual mappings, including seasonal cover. Matching services are associated with catalogue IDs. Chair tasks support owners, outputs, measures and results. Admin summaries filter by organisation. Selected placements and upcoming review dates are visible. |
| Retest | Build, lint, TypeScript, PGlite tests, browser lifecycle tests and the additional organisation tests passed. Page-width checks covered 17 public and access screens, 19 Client and 18 Admin menu screens at 320, 768, 1024 and 1440 pixels. |
| Still local | One server and persistent local disk are required. No live Supabase, email recovery, START, PartnerSphere, payments or public deployment. No independent security, accessibility, concurrency or disaster recovery certification. Test credentials must be changed before sharing. |

See [current operating notes](README.md) and [organisation regression tests](tests/organisation.mjs).

## Original review before fixes

**Suitable for a guided walkthrough with fictional records in one browser profile. Hold public registration and confidential business use.** The sign-in server recognises a returning client on another browser, but the business records and admin queue do not follow that client. Even a successful build and policy test cannot verify a connection the app does not use.

## Findings in priority order

| Priority | What happened during the review | Recommended outcome |
| --- | --- | --- |
| Before real use | **Business records do not follow the login.** I created an ID, organisation and request in browser profile A. In profile B the same ID opened registration again. Admin in B could not find the organisation. Admin in A could see both records. | Store organisation membership, requests, reports and activity on the server. Verify that authorised clients and staff can see the same records across devices, while other organisations cannot. |
| Before real use | **Business data is shared within a browser profile.** The server authenticates IDs, but the app reads and writes a single browser-local record set. Ordinary client views filter by organisation. The activity log and admin edits live in the same store. Team entries grant no access. | Enforce permissions on each server read and change, including exports and administrative decisions. Add authenticated organisation users, role assignment and an independent audit trail. |
| Before real use | **The example environment still accepts real-looking signups.** No general sample-data notice appears, and the original passwords follow the predictable ID pattern chosen for local use. The account setup has no recovery flow. | Separate local walkthroughs from public accounts. Explain local data limits before input, label fictional records, replace local credentials for any public launch and add verified recovery. |
| High | **Returning clients can be sent into duplicate registration.** Open Create Client ID, select “Already have an ID? Sign in”, then enter a client with a saved profile. A blank organisation form appears. Opening Dashboard directly still shows the saved organisation. Reproduced with the original and a newly created account. | Open the saved dashboard or pending brief when an organisation exists. Make creating another organisation an explicit action. |
| High | **The requirement can advertise a candidate who is no longer available.** Reject the only recommendation for BS-1001. It still reads “Recommendations available”. Shortlist first and then reject, and it remains at “Organisation selection”. Withdrawing candidate sharing consent hides the recommendation but also leaves the old status. | Recalculate the requirement after rejection, loss of consent or unavailability. Respect any remaining candidates and filled positions. Return outstanding vacancies to matching when necessary. |
| High | **START can start before review.** Submit a new vacancy, choose “Refer unfilled demand to START” and save the gap. The referral reaches “Vacancy identified” without review or matching. | Allow a client to request a referral, but require a reviewed vacancy, outstanding headcount and a recorded reason before advancing to recruitment or training. |
| High | **Suspension has no effect on new requests.** Admin marked a membership Suspended. The client saw Suspended and still submitted a new requirement. | Define what each status permits. If suspension should stop new work, enforce that rule at save time and explain it on screen. The brief does not define every entitlement. |
| Medium | **Forgot Password is missing.** There is no recovery link. Opening the Forgot password hash shows the ordinary login. | Provide an honest local recovery contact or instructions, then a verified reset flow when live authentication is connected. |
| Medium | **Mobile-number validation accepts seven plus signs.** The registration input reports this value as valid. | Require digits and allow a single leading international prefix. Apply the same checks to registration and profile edits. |
| Medium | **Suggested solutions can miss the stated need.** “Seasonal capacity shortages” suggested full-time, part-time and freelance recruitment, omitting the existing Seasonal capacity service. Most defaults reuse the first three services of a category. | Curate each mapping and reference stable service IDs so catalogue edits keep the suggestions accurate. |

## Coverage against the brief

“Working locally” means the interface and the indicated flow function with local records. “Partial” means at least one requested outcome remains open.

| Brief sections | Assessment | Evidence and remaining work |
| --- | --- | --- |
| 1–3 · Identity and purpose | Working locally with deliberate differences | Managed chairs, ordinary hiring, seasonal planning and growth services are represented. The black-and-white identity and original copy follow the owner's later preferences. The green/gold palette and proposed tagline were suggestions. |
| 4–5 · Project and stack | Partial | Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3 in strict mode, Tailwind 4.3.5 and Lucide are installed. One page uses hash navigation. The running app has a session API, no business-data API or connected Supabase Auth client. Adding environment values alone will not connect it. |
| 6–7 · Access and pages | Partial | Visitor, Client and Admin experiences work. Organisation administrator and super administrator are not separate operating roles. Team is a planning list. Core member and admin views are present. Delivery tracking sits inside Service requests. About Us focuses on Swetark Group. Recovery is missing. Terms and Privacy are drafts. |
| 8 · Registration | Partial | Local signup, password confirmation, generated ID, organisation profile, acceptance and dependent location menus work. All 250 country entries have readable region files. Manual city input is available, including for 91 regions with empty city lists. No shared organisation provisioning. |
| 9 · Know Your Business | Working locally | 36 questions in eight sections, multi-select challenges, a conditional market question, optional answers, progress, resume and service suggestions. Saving one answer showed 3% on the dashboard. |
| 10 · Departments and chairs | Partial | 16 department templates, nine chair templates and six arrangements. Users can create departments and chairs, review linked work and request capacity. A dedicated task, performance and multi-professional allocation dashboard remains incomplete. |
| 11–12 · Requirements and matching | Partial | 12 engagement types, conditional fields, draft and resume, ID, status history, withdrawal, review, rules-based matching, rationale, consent and selection. Matching uses local candidates. The stale status cases above affect the review queue. |
| 13 · START | Partial | Local referral stages include interest, consent, training, assessment, employer review, selection and engagement. Tests covered referral creation and the later training-to-engagement path separately. The seeded training example lacks a recorded prior consent field. There is no live participant invitation or training delivery. |
| 14–15 · Services | Working locally with mapping gaps | 23 editable challenges and 34 offerings in four groups. Clients can request support and staff can update owner, target, status and notes. External providers receive nothing. |
| 16–17 · Health and SWOT | Working locally | 14 self-reported areas, drafts, history, a strong-response count, print/save-PDF control and admin feedback. Four SWOT quadrants, previous-quarter comparison, actions and review are present. A client received the saved monthly review in the same profile. PDF output quality was not verified. |
| 18 · Membership | Partial | Four configurable tiers, features, reports, support, renewal and status. Pricing is unannounced. No payment collection. Tier benefits and suspension do not control access. |
| 19–20 · Dashboards | Partial | Client shortcuts, summary cards, recent activity, admin queues, search, filters and analytics work locally. Notifications reuse activity entries. Selected-candidate totals, dated assessment reminders, dashboard-wide filtering and a reliable staff audit trail remain incomplete. |
| 21–22 · Data and local operation | Partial | One 20-table SQL migration with policies and indexes, plus disposable database tests. The UI uses local storage independently of that schema. Admin reset restores browser records only. Newly issued login IDs persist separately. Visible demo labels and password-free demo access conflict with earlier owner preferences. |
| 23 · Usability | Generally functional | All four Explore destinations worked on desktop and mobile. They are Role library, Capacity planner, Services and Membership. How it works, chair solutions and growth have other homepage links. The intro, home return, mobile menus and conditional location fields passed. No full accessibility certification was performed. |
| 24–25 · Integrations and governance | Partial | Nine programmes are listed as disconnected. A local matching provider and preparation stub exist. START, PartnerSphere and other programme connectors do not exchange data. Market Miner is described as full-time and part-time only. The local enquiry form reaches only the same browser's admin inbox. Sharing consent filters client recommendations. |
| 26–28 · Delivery | Local walkthrough passes | Main paths work with the limitations above. No live provider calls, payment processing, remote database changes, repository push or deployment were performed. |

## Checks performed

- Dependency inspection, lint, TypeScript, production build, isolated PGlite policy tests and the existing Edge browser suite passed. The database tests use a stand-in for the signed-in user.
- The browser suite exercised login, signup, registration, role restrictions, planning, requirement submission, matching, selection, engagement, referral stages, reports, SWOT, services, persistence, reset and mobile navigation.
- Additional checks used temporary credentials and clean browser contexts. All 15 public and authentication views, 19 Client menu views and 18 Admin menu views passed a page-width overflow check at 320, 768, 1024 and 1440 pixels. This counts menu views across roles, including shared screens. It does not test every field combination or device.
- The current browser suite explicitly rejects visible demo wording. The brief requires a visibly labelled demonstration. Resolve that conflict before using the brief as a release checklist. No branding, accounts, application behaviour or test expectations were changed for this review.

## Code locations

- [Routing, browser storage, organisation filtering and dashboards](app/page.tsx) · [Session API](app/api/session/route.ts) · [Sign-in and registration routing](app/sign-in.tsx)
- [Requirements, recommendations and referrals](app/work.tsx) · [Service and membership controls](app/manage.tsx) · [Validation](app/ui.tsx) · [Catalogue and matching rules](app/model.ts)
- [Reports](app/reports.tsx) · [Public pages](app/public.tsx) · [Explore navigation](app/header.tsx) · [SQL migration](supabase/migrations/20261228092142_businesssphere.sql) · [Browser suite](tests/browser.mjs) · [Policy tests](tests/policies.mjs)
