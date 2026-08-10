# Deployment Guide

## 1. Docker Compose (recommended for a single VPS)

```bash
cp .env.example .env
# Fill in SESSION_SECRET, ENCRYPTION_KEY (openssl rand -hex 32 for each),
# ANTHROPIC_API_KEY (optional — omit to run AI in mock mode), and APP_URL.

docker compose build
docker compose up -d postgres redis
docker compose run --rm web pnpm --filter @mailpilot/database migrate:deploy
docker compose run --rm web pnpm --filter @mailpilot/database seed   # optional demo data
docker compose up -d web worker
```

This starts four containers: `postgres`, `redis`, `web` (Next.js app on port 3000), and `worker`
(background job processor — email sending, IMAP sync, sequencing, reply classification, bounce
processing, analytics anomaly detection). `web` and `worker` share the same Postgres and Redis
instances, matching the required "web server + worker + Postgres + Redis" topology.

Put a reverse proxy (Caddy, Nginx, or Traefik) in front of `web` for TLS termination. Example Caddy
config:

```
yourdomain.com {
  reverse_proxy localhost:3000
}
```

Set `APP_URL=https://yourdomain.com` in `.env` and restart the `web` container.

## 2. Manual VPS deployment (no Docker)

```bash
# On the VPS
corepack enable
git clone <your-repo> mailpilot && cd mailpilot
pnpm install --frozen-lockfile=false
pnpm --filter @mailpilot/database generate
pnpm --filter @mailpilot/database migrate:deploy
pnpm --filter @mailpilot/web build

# Run both processes under a process manager (pm2, systemd, or supervisord)
pm2 start "pnpm --filter @mailpilot/web start -p 3000" --name mailpilot-web
pm2 start "pnpm --filter @mailpilot/worker start" --name mailpilot-worker
pm2 save
```

Use managed or self-hosted PostgreSQL 14+ and Redis 6+; set `DATABASE_URL` / `REDIS_URL`
accordingly.

## 3. Environment variables

All infrastructure configuration is environment-driven — see `.env.example` for the full list.
Required: `DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `ENCRYPTION_KEY`. Optional:
`ANTHROPIC_API_KEY` (AI runs in an explicitly-labeled mock mode if omitted), `ANTHROPIC_MODEL`.

Per-mailbox SMTP/IMAP credentials (including Spacemail) are **not** environment variables — they
are configured per-mailbox through the Mailboxes UI and stored AES-256-GCM encrypted using
`ENCRYPTION_KEY`. Rotating `ENCRYPTION_KEY` requires re-entering mailbox credentials.

## 4. Database migrations

```bash
# Development (creates a new migration from schema changes)
pnpm db:migrate

# Production (applies existing migrations, no schema diffing)
pnpm db:migrate:deploy
```

Migrations live in `packages/database/prisma/migrations`. Always run `migrate:deploy` in
production — never `migrate dev`, which can prompt for destructive resets.

## 5. Seeding

`pnpm db:seed` creates a demo workspace, mailbox (unconfigured), leads, a sequence, a running
campaign, templates, and a suppressed contact. Safe to run once against a fresh database; re-runs
upsert idempotently where possible. Do not run against a production database with real customer
data unless you intend to add the demo workspace alongside it.

## 6. Backups

PostgreSQL:

```bash
# Backup
pg_dump "$DATABASE_URL" -F c -f mailpilot-$(date +%Y%m%d).dump

# Restore
pg_restore -d "$DATABASE_URL" --clean --if-exists mailpilot-20260101.dump
```

Schedule nightly dumps via cron and ship them off-host (S3, Backblaze, etc.). Redis holds only
transient queue state (job payloads, repeatable job schedules) — it is not a system of record and
does not need to be backed up; a fresh Redis instance is safe to start with an empty dataset.

Uploaded CSV files are parsed client-side and never persisted to disk or object storage — only the
resulting `Lead` rows are stored, per the privacy requirement to avoid unnecessary retention.

## 7. Testing instructions

```bash
pnpm --filter @mailpilot/shared test     # pure-function tests + Postgres integration tests
pnpm --filter @mailpilot/worker test     # worker safety-guarantee integration tests
pnpm --filter @mailpilot/web test        # web unit tests
```

The integration suites need a real `DATABASE_URL` (they create and tear down their own throwaway
workspaces) and, for the worker suite, a reachable Redis at `REDIS_URL`. Point `DATABASE_URL` at a
disposable database in CI.

Key scenarios covered end-to-end by the integration tests:

- A retry can never send the same email twice (atomic message claiming).
- A suppressed lead can never receive a campaign email, checked immediately pre-send.
- A replied lead is excluded from further automated sequence steps.
- Daily/hourly mailbox sending limits hold under concurrent reservation attempts.
- Duplicate leads are rejected at the database constraint level after email normalization.
- Workspace authorization rejects users who are not members, even with a valid-looking ID.

## 8. Security checklist

- [ ] `SESSION_SECRET` and `ENCRYPTION_KEY` are unique, random (32+ bytes), and not committed to
      source control.
- [ ] `.env` is excluded via `.gitignore` (already configured) and not baked into container
      images.
- [ ] TLS is terminated in front of the `web` service in production (`APP_URL` uses `https://`).
- [ ] Session cookies are `httpOnly`, `sameSite=lax`, and `secure` in production
      (`apps/web/src/lib/session.ts` sets this from `NODE_ENV`).
- [ ] Mailbox SMTP/IMAP passwords are only ever stored encrypted (`Mailbox.smtpPasswordEncrypted`
      / `imapPasswordEncrypted`) and are stripped from every API response
      (`lib/serializers.ts`).
- [ ] Every API route resolves the caller's workspace via their session and re-verifies
      membership before touching any resource — no route trusts a client-supplied
      `workspaceId` directly.
- [ ] Login is rate-limited per IP+email (`checkRateLimit`, 10 attempts / 15 minutes).
- [ ] Structured logs never include raw passwords, API keys, or session tokens
      (`packages/shared/src/logger.ts` redaction list).
- [ ] The suppression check runs immediately before every SMTP send, not only at campaign
      audience assembly time.
- [ ] Postgres and Redis are not exposed on public interfaces in production — bind them to the
      Docker network / localhost only.
- [ ] Rotate `ANTHROPIC_API_KEY` and mailbox credentials periodically; audit `AuditLog` for
      unexpected activity.

## 9. API documentation

See the route files under `apps/web/src/app/api/**/route.ts` — each is a small, typed Next.js
Route Handler. High-level surface:

| Area | Routes |
|---|---|
| Auth | `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Leads | `GET|POST /api/leads`, `PATCH|DELETE /api/leads/:id`, `POST /api/leads/bulk`, `POST /api/leads/import`, `GET /api/leads/export` |
| Mailboxes | `GET|POST /api/mailboxes`, `GET|PATCH|DELETE /api/mailboxes/:id`, `POST /api/mailboxes/:id/test` |
| Sequences | `GET|POST /api/sequences`, `GET|PATCH|DELETE /api/sequences/:id` |
| Templates | `GET|POST /api/templates`, `PATCH|DELETE /api/templates/:id` |
| Campaigns | `GET|POST /api/campaigns`, `GET|PATCH|DELETE /api/campaigns/:id`, `POST /api/campaigns/:id/{start,pause,resume,stop,duplicate}` |
| Messages / approval queue | `GET /api/messages`, `PATCH /api/messages/:id`, `POST /api/messages/:id/{approve,reject}` |
| Inbox | `GET /api/inbox`, `GET|PATCH /api/threads/:id`, `POST /api/threads/:id/reply`, `POST /api/threads/:id/unsubscribe` |
| Suppression | `GET|POST /api/suppressions`, `DELETE /api/suppressions/:id` |
| AI | `POST /api/ai/{generate,personalize,generate-subject,classify,draft-followup,rewrite,summarize-lead,analyze-campaign}` |
| Analytics | `GET /api/analytics/dashboard`, `GET /api/analytics/sequence-steps` |
| Workspace/Settings | `GET|PATCH /api/workspace`, `PATCH /api/profile`, `GET|PATCH /api/notifications` |
| Health | `GET /api/health` |

Every route (except auth) requires an authenticated session and enforces workspace membership via
`requireAuthContext()` in `apps/web/src/lib/api.ts`.
