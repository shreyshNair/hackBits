# hackBits

A shared workspace for hackathon teams. It tracks which hackathons you're entering, who on the team has registered, every deadline on one calendar, the project you're building, and what's left to submit. Automatic email reminders make sure nobody misses a deadline.

## Features

- **Teams**: create a team, invite people by link or code, and manage roles (owner, admin, member). Each team's data is isolated from every other team's.
- **Hackathons**: track every hackathon field (dates, mode, team size, prize, eligibility, team codes). Search, filter and sort them. The same registration link can't be added twice; links are normalized, so `www.` and trailing slashes don't matter. When you really do want two entries sharing a link — two rounds of an annual event — the duplicate warning offers "Add it anyway".
- **Per-member registration**: everyone confirms their own registration, with an optional ID and a proof file. A team counts as *fully registered* only when every participating member has confirmed. Teammates who haven't can be nudged.
- **Reminder engine**: a cron-driven endpoint, independent of any browser session.
  - **Reminder types:**
    - Pending-registration reminders (default 7, 3 and 1 days out, plus a final reminder N hours before the deadline).
    - Teammate "still waiting on X" notices.
    - Submission, idea, start and results reminders.
    - Task due and overdue reminders.
    - Stale-progress nudges.
  - **Idempotency:** every reminder claims a unique key before sending, so repeated runs never send duplicates.
  - **Delivery:** emails are logged and retried with exponential backoff, up to 5 attempts.
  - **Preferences:** each user sets their own timezone and reminder preferences.
- **Calendar**: month, week and agenda views with filters by hackathon and event type, urgency colouring and team meetings. Every time is shown in the viewer's timezone.
- **Project workspace** for each hackathon:
  - Overview (problem, solution, stack, repo and demo links).
  - Kanban and list task views with drag and drop, assignees, priorities, due dates and comments.
  - Docs.
- **Submissions**: a checklist with progress tracking. The submission record stores who submitted and when.
- **Codes and links**: team codes and secrets are masked until revealed and visible only to team members. Files are stored in the database and served only to members.
- **Dashboard**:
  - A countdown strip of the next deadlines.
  - "Needs attention" flags.
  - A registration board (one segment per teammate).
  - Stats and the team's to-dos.
- **Smart add**:
  - Paste a link and the app reads the page's title, dates and details (JSON-LD, meta tags, dates near keywords). The fetch is guarded against SSRF.
  - Or describe the hackathon in a sentence ("Add Smart India Hackathon by MoE, registration closes 20 December 6pm, team code ABC123").
  - The parser is deterministic: anything it can't find stays empty and nothing is invented.
- **Security**:
  - Sessions in httpOnly cookies (only a hash is stored).
  - bcrypt passwords.
  - Rate limiting on login, nudges and link fetching.
  - Audit log.
  - Magic-byte checks on uploads.
  - Deny-all row-level security (RLS) on every table.
  - Content-Security-Policy, `noindex` and `X-Frame-Options: DENY` headers.
  - Client IPs for rate limiting are only read from `X-Forwarded-For` behind a trusted proxy (see `TRUST_PROXY`).
- **Recovery**: a workspace 404 that explains what happened and offers a way back, a recoverable error screen, and loading skeletons — instead of a blank page.
- **Dark, light and system themes.**

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions, `proxy.ts`), React 19, TypeScript |
| Styling | Tailwind CSS v4, Bricolage Grotesque + Figtree |
| Database | PostgreSQL via Drizzle ORM. Locally: embedded [PGlite](https://pglite.dev) (real Postgres in WASM). In production: any Postgres (Supabase, Neon, RDS…) |
| Email | Resend or Brevo (HTTP APIs); console transport in development |
| Validation | Zod (shared between forms and server actions) |

## Local setup

Requires Node.js 22 or newer.

```powershell
npm install
npm run dev
```

Open http://localhost:3000 and create an account. No database setup is needed: with `DATABASE_URL` empty the app starts an embedded Postgres in `./.data/pglite` and runs the migrations on first use. Delete `.data/` to start over.

Copy `.env.example` to `.env.local` to configure anything else.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production | Postgres connection string. Empty means embedded PGlite. `pglite://some/dir` picks another PGlite directory. With Supabase, use the **transaction pooler** URL (port 6543). |
| `DIRECT_DATABASE_URL` | No | Session-mode URL used only by `npm run db:migrate` (Supabase port 5432). Falls back to `DATABASE_URL`. |
| `DATABASE_POOL_MAX` | No | Connection pool size per instance (default 5). |
| `APP_URL` | Production | Public base URL, used in email links and invite links. |
| `RESEND_API_KEY` / `BREVO_API_KEY` | For real email | Whichever is set is used. Without either, emails go to the server log. |
| `EMAIL_PROVIDER` | No | Force `resend`, `brevo` or `console`. |
| `EMAIL_FROM` | For real email | e.g. `hackBits <reminders@your-domain.com>`, from a domain verified with your provider. |
| `CRON_SECRET` | Production | Random string (≥16 chars). The reminder endpoint requires `Authorization: Bearer $CRON_SECRET`. |
| `TRUST_PROXY` | No | Set to `1` when a reverse proxy you control sets `X-Forwarded-For`. Off by default (and automatic on Vercel), because an untrusted header would let a client reset every IP-based rate limit. |

## Database

The schema lives in `src/db/schema.ts`. Migrations are in `drizzle/`:

- `0000_init.sql`: generated from the schema.
- `0001_rls_lockdown.sql`: enables row-level security with no policies on every table. The app connects as the table owner, so it bypasses RLS. Anything else, such as Supabase's public `anon` API role, gets nothing.

Commands:

```powershell
npm run db:generate   # after editing schema.ts: write a new migration
npm run db:migrate    # apply migrations to DATABASE_URL / DIRECT_DATABASE_URL
```

PGlite applies migrations automatically. For hosted Postgres, run `npm run db:migrate` once per deploy, before the new version takes traffic.

### Supabase

1. Create a project. Under **Connect**, copy the transaction pooler URL into `DATABASE_URL` and the session pooler URL into `DIRECT_DATABASE_URL`.
2. Run `npm run db:migrate`.

hackBits uses its own authentication and doesn't use Supabase Auth or the Supabase REST API. RLS keeps the REST API locked out.

## Email

Set `RESEND_API_KEY` or `BREVO_API_KEY`, and set `EMAIL_FROM` to a sender on a verified domain.

How delivery works:

- Every email is written to `email_delivery_logs` before it's sent. A unique dedupe key means a reminder can't be emailed twice.
- A failed send is retried on later cron runs with backoff (10, 20, 40, 80 minutes), up to 5 attempts.
- Each user can see their own recent deliveries under **Settings → Recent emails**.

In development, the console transport prints emails to the server log. Addresses containing `+bounce` fail on purpose, so you can watch retries.

## Scheduled reminders

All reminder work happens in `GET|POST /api/cron/reminders`. The endpoint is idempotent, so calling it more often than needed is harmless. Every 15 minutes is a good cadence.

- **Vercel**: `vercel.json` declares a schedule (`hackbits-reminders`, every 15 minutes) that calls the path. Vercel Schedules sends `CRON_SECRET` as the bearer token. Set `CRON_SECRET` in the project's environment variables. The Hobby plan allows at most one run every 15 minutes.
- **GitHub Actions**: `.github/workflows/reminders.yml` calls the endpoint every 15 minutes. Add the repository secrets `APP_URL` and `CRON_SECRET`. GitHub only reads workflows from the repository root, so move the file there if hackBits lives in a subfolder.
- **Anything else** (system cron, a hosted scheduler): call the endpoint with the bearer token:

```powershell
$env:APP_URL="https://your-app"; $env:CRON_SECRET="…"; npm run reminders
```

Without `CRON_SECRET`, the endpoint is open in development and returns 401 in production. Outside production, `?now=<ISO date>` simulates a future clock for testing.

## Deployment

1. Provision Postgres and set the environment variables above.
2. Run `npm run db:migrate`.
3. Deploy. Vercel works with zero config. Any Node host works too: `npm run build && npm start`.
4. Set up the reminder schedule (see above).

Notes:

- `.github/workflows/ci.yml` runs typecheck, lint, build and both harnesses on every push and pull request.
- PGlite is for local development and single-process demos only. Serverless and multi-instance deployments need a real `DATABASE_URL`. Never point two processes at the same PGlite directory; it corrupts.
- Uploads are capped at 5 MB, and Server Actions accept bodies up to 6 MB. On Vercel the platform limit is 4.5 MB per request, so effectively about 4 MB per file there.

## Scripts

| Script | |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run db:generate` / `npm run db:migrate` | Migrations |
| `npm run reminders` | Trigger one reminder run against `APP_URL` |
| `npm run test:e2e` | Smoke test against a running server (`APP_URL`, optional `CRON_SECRET`) |

Two further harnesses run without a server and are what CI gates on:

```powershell
$env:DATABASE_URL="pglite://.ci/pglite-logic";     npx tsx --conditions=react-server scripts/audit-logic.ts
$env:DATABASE_URL="pglite://.ci/pglite-reminders"; npx tsx --conditions=react-server scripts/audit-reminders.ts
```

`audit-logic` covers Quick Add parsing, URL normalization, timezone conversion, registration math and the team-role invariant. `audit-reminders` covers the reminder tiers, idempotency, retry backoff, and the fully-registered/submitted short-circuits. Use a separate PGlite directory per run — PGlite is single-process.

## Project layout

```
src/
  app/            routes: (auth), (app) workspace pages, api/ (cron, files, health)
  actions/        server actions (auth, team, hackathons, project, account, smart)
  components/     UI primitives and client components
  db/             Drizzle schema and connection (PGlite or postgres-js)
  lib/            auth, data access layer (team.ts), reminders, email, smart parsing, queries
  proxy.ts        redirects signed-out visitors to /login
drizzle/          SQL migrations
scripts/          migrate, run reminders, smoke test, audit harnesses (logic + reminders)
```

Every server action and page re-checks authorization through `src/lib/team.ts`: `requireTeamMember` and `requireHackathonAccess`. Requests for another team's records return 404.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for what's tested, known limitations and next steps.
