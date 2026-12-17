# Handoff

_Updated 17 December 2026 · branch `fix/audit-round` · base commit `544798a`._

A full audit of this codebase (read-through, production build, browser walkthrough,
two new test harnesses) produced a defect list. This file tracks how much of it is
done. `PROJECT_STATUS.md` describes what the product does; this file describes where
the work stands.

## Where it stands

| Gate | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run lint` | pass |
| `next build` | pass |
| `scripts/audit-logic.ts` | 26/26 |
| `scripts/audit-reminders.ts` | 12/12 |
| `npm run test:e2e` smoke suite | pass |
| Browser walkthrough (production build) | pass |

## Completed

### Correctness

- [x] **Team could be left with no owner.** `changeRole` demoted the caller before
      promoting the target and never checked membership. Logic now lives in
      `src/lib/roles.ts` (framework-free): verify target, promote, then demote.
      Regression-tested in `scripts/audit-logic.ts`.
- [x] **Task drawer showed the previous task's values** and could save them onto the
      wrong task. Drawer is now keyed on the task id.
- [x] **Project docs and submission requirements** now require the creator or a manager
      to delete, matching tasks and resources.
- [x] **Duplicate-link override.** Two rounds of an annual event can share a registration
      URL via "Add it anyway". Unique index relaxed to a plain index in
      `drizzle/0002_legal_banshee.sql`; the app-level check remains the default guard.
- [x] **Team events accept an end time** (`team_events.ends_at` written and displayed).
- [x] **Nudges respect `registrationReminders`.**
- [x] **Forms no longer lose input on a validation error.** React resets an uncontrolled
      `<form action>` after it resolves. `ActionForm` restores submitted values; the
      hackathon form echoes them as `data.values`.

### Boundaries

- [x] Workspace 404 (`app/(app)/not-found.tsx`) explaining team privacy and offering a
      way back; global 404; `error.tsx`; `global-error.tsx`.
- [x] Loading skeletons for dashboard, calendar and tasks — deliberately **not** at the
      `(app)` group level, because a Suspense boundary there turns 404s into 200s.

### Security

- [x] `X-Forwarded-For` only trusted behind Vercel or `TRUST_PROXY=1`.
- [x] Per-IP login rate-limit bucket (the per-email bucket alone was bypassable).
- [x] Content-Security-Policy on all routes (see known issues for the `'unsafe-inline'`
      caveat).

### Accessibility and UX

- [x] Task drawer is a real modal: focus in, Escape, Tab trap, focus return.
- [x] Mobile nav: dialog semantics, Escape, focus in/out, body scroll lock.
- [x] Avatars expose names; progress bars take labels; calendar dots name their events.
- [x] `aria-current` on view/filter controls; active hackathon tab scrolls into view.
- [x] Confirmations on destructive actions; no double-submit on "add the usual six".
- [x] Form errors render whenever a field error exists and are focused on failure.
- [x] Clipboard fallback for non-secure origins.
- [x] Empty-filter state on `/tasks` distinguishes "filtered out" from "no tasks".
- [x] `+N more` arithmetic, countdown label duplication, heading levels, `#notifications`
      scroll offset, dead `tz` prop, unreachable `defaultAssignee` prop.

### Operations

- [x] CI: typecheck, lint, build and both harnesses on every push and PR.
- [x] `CLAUDE.md` with conventions and the traps that cost the most time.

## Not done

| Item | Why |
|---|---|
| Shared rate limiter (Upstash/Redis) | Still per-process memory; fine single-instance. |
| Nonce-based CSP | Needs a per-request nonce in `proxy.ts`; current policy keeps `'unsafe-inline'` for scripts. |
| Full focus trap in the mobile nav | Escape/focus/scroll-lock are in; the page behind isn't `inert`. |
| Email verification | Out of audit scope; someone can sign up with an address that isn't theirs. |
| Retention policies | `email_delivery_logs`, `notifications`, `reminder_log`, `audit_logs` grow unbounded. |
| Object storage for attachments | Files are `bytea` in Postgres with a 5 MB cap. |
| Structured logging / error reporting | Only console logs and `/api/health`. |
| Ownership-transfer confirm message | Static, so it also shows when picking Member/Admin. |

## Product work not started

Ordered by value per hour, based on live probing of each platform (Dec 2026):

1. **ICS feed per team** — no OAuth, no verification, works with every calendar app.
2. **Discovery from Devpost** (`GET devpost.com/api/hackathons`, JSON, no auth) and
   **Devfolio** (anonymous GraphQL at `api.devfolio.co/v1/graphql`), behind one
   `SourceAdapter`, plus MLH's official `mlh.com/seasons/<year>/events.md` feed.
3. **Slack/Discord incoming webhooks** for reminders — a pasted URL, no OAuth.
4. **Email-in address per team** — a forwarded confirmation drafts the hackathon. The
   only route that covers platforms with no API, including Unstop.
5. **Personal space / watchlist** across teams, so a hackathon can be watched before you
   have a team and registration history follows the person.

**Unstop and HackerEarth have no usable public API** and Unstop actively blocks automated
clients; don't build against them. **Do not attempt Gmail scopes** — `gmail.readonly` and
`gmail.metadata` are both restricted, requiring a security assessment and annual
re-verification, and testing-mode tokens expire in seven days.

## Deploy checklist

1. Run `npm run db:migrate` against the target database **before** the new version takes
   traffic — `0002` drops `hackathons_team_url_uq` and creates `hackathons_team_url_idx`.
2. Set `DATABASE_URL`, `APP_URL`, `CRON_SECRET`, `EMAIL_FROM` and a provider key.
3. Set `TRUST_PROXY=1` only if a reverse proxy you control sets `X-Forwarded-For`.
4. Confirm the reminder schedule (`vercel.json` or `.github/workflows/reminders.yml`).

## Verifying by hand

- Sign in, open a hackathon that belongs to another account → expect a 404 **page**
  (status 404), not a blank screen.
- Add a hackathon, then add another with the same link → the duplicate warning offers
  "Add it anyway"; the form keeps what you typed.
- Open a task, edit the title, close, open another task → the second shows its own title.
- Submit a form with an error → your input survives.
- Press Escape in the task drawer → it closes and the URL loses `?task=`.
- `/nonexistent` → the global 404.