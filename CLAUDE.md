# CLAUDE.md

Project instructions for agent sessions. Keep this file small and current — it is read
at the start of every session.

## What this is

hackBits is a shared workspace for hackathon teams: which hackathons a team is entering,
per-member registration status, every deadline, the project workspace, and submission
checklists. Fully authenticated; every page reads the session.

Stack: Next.js 16 App Router (server actions, `proxy.ts`), React 19, Drizzle ORM over
Postgres, PGlite for zero-setup local dev, Tailwind v4, Zod.

Current state and roadmap: see `HANDOFF.md`.

## Commands

```bash
npm run dev            # local dev (embedded PGlite in ./.data)
npm run build && npm start
npm run typecheck      # tsc --noEmit
npm run lint
npm run db:generate    # after editing src/db/schema.ts
npm run db:migrate     # hosted Postgres
npm run reminders      # trigger one cron run against APP_URL
```

Tests:

```bash
# no server needed; give each run its own PGlite directory
DATABASE_URL="pglite://.ci/pglite-logic"     npx tsx --conditions=react-server scripts/audit-logic.ts
DATABASE_URL="pglite://.ci/pglite-reminders" npx tsx --conditions=react-server scripts/audit-reminders.ts

# needs a running server
APP_URL=http://localhost:3000 CRON_SECRET=... npm run test:e2e
```

CI (`.github/workflows/ci.yml`) runs typecheck, lint, build and both harnesses.

## Where things live

| Path | Responsibility |
|---|---|
| `src/lib/team.ts` | **All** authorization. Every team-data read/write goes through it. |
| `src/lib/roles.ts` | Framework-free role logic, imported by actions *and* tests. |
| `src/actions/*.ts` | Server actions, one file per domain. Return `ActionState`. |
| `src/lib/validation.ts` | Zod schemas shared by forms and actions. |
| `src/lib/reminders.ts` | Cron reminder engine (idempotent). |
| `src/db/schema.ts` | Drizzle schema; migrations in `drizzle/`. |
| `src/app/` | Routes: `(auth)`, `(app)`, `api/`. |

## Rules

1. **Authorize from the database, never from client input.** Resolve the caller's
   membership in `lib/team.ts`; use `notFound()` (404) rather than 403 so another team's
   records are indistinguishable from ones that don't exist.
2. **Validate with the shared Zod schema**, and return `ActionState`
   (`{ ok, error, fieldErrors, message, data }`).
3. **Times are absolute instants in the DB.** Parse `datetime-local` input with
   `parseLocal(value, tz)`; render with `fmt(date, viewerTz)`.
4. **Do not hand-edit `AGENTS.md`.** `next dev` regenerates it.

## Traps

Each of these cost real debugging time. Read before touching the area.

- **React 19 resets an uncontrolled `<form action>` after the action resolves — even when
  it returns a validation error.** A naive form loses everything the user typed.
  `ActionForm` restores the submitted values; the hackathon form relies on its action
  echoing them back as `data.values` and calling `reset(values)`. Any new
  `<form action={…}>` needs the same treatment.
- **A `loading.tsx` above a route that calls `notFound()` changes the 404 into a 200.**
  The Suspense boundary flushes the shell before `notFound()` runs, so the status is
  already committed. Keep `loading.tsx` on leaf routes only (dashboard, calendar, tasks).
- **PGlite is single-process.** Opening the same `.data` directory from two processes
  corrupts it and every route then returns 500. Never run a script against the database
  while the dev server is up; use a fresh `DATABASE_URL` per script.
- **`clientIp()` only trusts `X-Forwarded-For` on Vercel or when `TRUST_PROXY=1`.** An
  untrusted header lets anyone reset every IP-based rate limit.
- **Reminders must claim their key before sending** (`INSERT … ON CONFLICT DO NOTHING`
  into `reminder_log`) so overlapping cron runs can't double-send.
- **`next dev` and `next build` share `.next`.** Don't run them concurrently.
- **CSP allows `'unsafe-inline'` for scripts** because Next's bootstrap is inline. A
  nonce-based policy via `proxy.ts` replaces it; don't claim the CSP is strict without it.