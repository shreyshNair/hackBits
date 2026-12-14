# hackBits: project status

_Last updated 15 Dec 2026._

## Summary

Every feature area in the spec is implemented on a real backend: Postgres through Drizzle, server actions, and a cron endpoint. The test scenarios below were run by hand in a browser, plus curl and scripts. Each result says exactly what was exercised. Anything not run is listed under **Not tested**.

## Implemented

| Area | Status |
|---|---|
| Accounts, sessions, logout, password change, profile and timezone | Done |
| Teams: create, invite by link or code (case-insensitive), capacity limit, roles, ownership transfer, remove and leave, member edit permission, activity log | Done |
| Hackathons: create, edit, delete and status with all fields; search, filter and sort; duplicate-link prevention (client warning plus server check on the normalized URL) | Done |
| Per-member registration, with ID, notes and proof upload; "fully registered" rule; nudges; status auto-set to Registered | Done |
| Reminder engine: tiers, final-hours reminder, idempotent keys, per-user preferences, timezone-aware emails, delivery log, retries with backoff | Done |
| In-app notifications: unread count, mark read | Done |
| Calendar: month, week and agenda views; filters; urgency; team meetings | Done |
| Project workspace: overview, Kanban and list tasks, drag and drop, comments, docs | Done |
| Submissions: checklist (with suggested items), submitted-by and submitted-at | Done |
| Codes and links: masked secrets, files stored in the database and served only to members | Done |
| Dashboard and analytics: countdown strip, attention flags, registration board, stats | Done |
| Smart add: link extraction (SSRF-guarded) and natural-language Quick Add, deterministic with no invented values | Done |
| Themes (light, dark, system); responsive down to 375 px | Done |
| Security: proxy redirect, per-request authorization, rate limits, audit log, upload checks, RLS lockdown, security headers | Done |
| Integrations (Slack, Discord, Google Calendar) | Table only, no UI |

## Test results

All of the following were executed against the dev server (`next dev`, embedded PGlite) unless marked **prod**. That means `next build` plus `next start` with a separate database (`pglite://.data/pglite-prod`) and `CRON_SECRET` set.

| # | Scenario | Result | What was run |
|---|---|---|---|
| 1 | Team creation and joining | **Pass** | Asha created "Null Pointers". Ben joined through the `/join/<code>` link, with signup redirecting back to it. Chloe typed the code in lower case. An invalid code was rejected. Dashboard showed 3 members. |
| 2 | Add a hackathon, visible to the team | **Pass** | Quick Add sentence filled name, organizer, registration deadline (17 Dec 18:00 IST), submission and results dates, team code ABC123, hybrid mode and team size 3–6. Ben saw it on his dashboard and revealed the code. |
| 3 | Partial registration | **Pass** | Asha and then Ben registered. Checklist and dashboard showed 1/3, then 2/3, never "fully registered". |
| 4 | Reminder engine | **Pass** | First cron run: Chloe got a 3-day registration email, and Asha and Ben got in-app teammate notices. An immediate re-run sent nothing. With `?now=` set to 16 Dec 14:00Z: Chloe got the 1-day tier, teammates got 1-day emails, all three got the 7-day submission reminder; re-run sent nothing. Recipients confirmed in the console email log. After Chloe registered, the final-tier run sent nothing to her, a "team fully registered" notification fired, and the status became Registered. |
| 5 | Timezones | **Pass** | Chloe switched to America/New_York. Agenda showed 07:30 for 18:00 IST and 13:29 for 23:59 IST. Urgency chips were correct. |
| 6 | Tasks | **Pass** | Created a high-priority past-due task for Ben (showed Overdue) and one for Chloe. Moved one to Completed. List view showed "1 of 2 done · 50% · 1 overdue". |
| 7 | Submission | **Pass** | Seeded 6 checklist items. The 1-day submission reminder went to all three, and the overdue-task reminder to Ben. Completed all 6 and set Submitted. Page showed the submitted time and hackathon status was Submitted. Later runs sent nothing. This exposed a bug: overdue-task reminders kept firing after submission. Fixed and re-verified. |
| 8 | Security and isolation | **Pass** | Signed-out requests to `/dashboard`, `/hackathons/<id>`, `/resources` and `/api/files/<id>` redirect (307) to login. A forged session cookie is rejected. ABC123 doesn't appear in `/`, `/login`, `/signup` or `/join` HTML. Security headers present. User Dev in "Other Team" gets 404 on Team 1's hackathon and an empty list. Repeated as `npm run test:e2e` against dev and **prod**. |
| 9 | Responsive layout | **Pass, after fixes** | At 375 px: dashboard, hackathons, new hackathon, detail, tasks, project, submission, calendar (month and week), tasks, resources, team, settings, projects and notifications have no horizontal overflow. Three pages overflowed and were fixed (grid min-width, `sr-only` escaping a scroll box, task filters not wrapping). Mobile drawer opens and closes on navigation. At 768 px: dashboard and detail fit. Fixed a stray scrollbar on the tab bar. |
| 10 | Production build | **Pass (prod)** | `npm run build` is clean. `typecheck` and `lint` are clean. Health reports the database up. Cron returns 401 without a token and with a wrong one, and 200 with the right one. `?now=` is ignored in production. Signup → onboarding → create team → Quick Add → create hackathon all work in prod. |

Additional checks:

- **Duplicate prevention:**
  - Fetching a link the team already tracks shows "Your team already tracks Smart India Hackathon", with a link to it.
  - Submitting the same URL in a different form (`https://sih.example.org/2026` against the stored `https://www.sih.example.org/2026/`) is rejected by the server.
- **Email retry (prod database):**
  - Reminders for `prod+bounce@hackbits.test` were logged as `failed` with their error and shown under Settings → Recent emails.
  - `retryFailedEmails` with the clock moved forward retried at +15m, +45m, +130m and +300m (attempts 2→5), then stopped at 5 attempts.
  - Successful emails to other users were never resent.
- **Quick Add fix:** "Prod Smoke Hack by Test Org" used to keep the organizer in the name. It now splits into name and organizer. Covered by `npm run test:e2e`.

### Not tested

- Link extraction against a live third-party hackathon page (only the duplicate-check path ran, against a non-resolving domain).
- Drag and drop on the Kanban board in a real browser (moves were made through the per-card "Move to" select, which calls the same action).
- Task comments, docs editing, file upload and download through the UI. The code paths are written and typechecked, but weren't clicked through.
- Tampering with server actions by sending crafted payloads directly. Authorization is enforced in every action through `requireTeamMember` and `requireHackathonAccess`, but that was checked by code review, not by attack.
- Real email delivery through Resend or Brevo (no API keys); a hosted Postgres or Supabase connection; deployment to Vercel and the `vercel.json` schedule; the GitHub Actions workflow.
- Light theme at every page (spot-checked only), and Safari or Firefox.

Test accounts are listed in `scripts/test-accounts.example.json`.

## Known limitations

- **Rate limiting is in memory, per instance.** It works on a single server but resets on restart and isn't shared across serverless instances. Swap in Redis or Upstash for multi-instance production.
- **SSRF guard on link fetching** checks DNS before connecting and blocks private ranges and redirects to them. A DNS-rebinding race between the check and the connect is theoretically possible. For stricter isolation, pin the resolved IP or run the fetch through an egress proxy.
- **Link extraction is deterministic** (JSON-LD, meta tags, dates near keywords). Pages rendered with JavaScript expose little. There's no AI extraction.
- The calendar week view shows 3 events per day and then "+N more", a fixed cap.
- PGlite is single-process. Use a real Postgres for anything beyond local dev or a one-instance demo.
- Files are stored in Postgres (`bytea`, 5 MB cap). Fine for proofs and small assets; move to object storage for larger files.
- Integrations (Slack, Discord, Google Calendar sync) exist only as a table.

## Deployment readiness

Ready for a single-region deployment with these steps:

1. Set `DATABASE_URL`, `APP_URL`, `CRON_SECRET`, `EMAIL_FROM` and an email provider key.
2. Run `npm run db:migrate`.
3. Deploy.
4. Enable the 15-minute reminder schedule (`vercel.json` or `.github/workflows/reminders.yml`).

Before serious traffic, move rate limiting to a shared store.

## Next steps

1. Shared rate limiter (Upstash Redis).
2. Playwright end-to-end suite that automates scenarios 1–10 (today they're manual plus the `test:e2e` smoke script).
3. Slack and Discord webhooks for reminders; Google Calendar export (ICS feed).
4. Optional AI-assisted extraction for JavaScript-rendered pages, with every value marked by source and confirmed by the user.
5. Object storage for attachments.
