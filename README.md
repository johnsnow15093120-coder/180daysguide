# MailPilot AI

A production-grade, cloud-deployable email outreach automation platform: campaigns, multi-step
sequences, AI-assisted personalization (Claude), a unified inbox with reply classification,
responsible rate-limited sending over standard SMTP/IMAP (including Spacemail), and full
suppression/compliance handling.

This is a real application — every feature in the UI is backed by a working API route, a
Postgres-backed data model, and (where relevant) a background worker. There are no mock APIs or
canned demo results in the production code path; the only mock is an explicitly-labeled AI
adapter that activates when `ANTHROPIC_API_KEY` is unset, so the app remains fully usable in local
development without a Claude API key.

## Architecture

pnpm workspace monorepo:

```
apps/
  web/            Next.js 14 (App Router) — dashboard UI + REST API routes
  worker/         Background worker process (BullMQ) — sending, IMAP sync, sequencing, AI
packages/
  database/       Prisma schema, migrations, seed script
  shared/         Cross-cutting services: crypto, auth, email (SMTP/IMAP), AI, queues, rate
                  limiting, suppression, audit logging, logger
```

**Stack:** Next.js + TypeScript + Tailwind CSS + shadcn/ui-style components · PostgreSQL + Prisma ·
Redis + BullMQ · Nodemailer (SMTP) + ImapFlow/mailparser (IMAP) · Anthropic Claude API · Docker.

## Core safety guarantees

These are structural, not aspirational — see `packages/shared/src/__tests__` and
`apps/worker/src/__tests__` for integration tests that exercise them against a real Postgres
instance:

- **No double sends.** Every outbound email is claimed via an atomic, conditional `UPDATE ...
  WHERE status IN (...)` before sending. A BullMQ retry or a duplicate job can never send the
  same message twice.
- **Suppression is absolute.** `isSuppressed()` is checked immediately before every SMTP send,
  not just when a campaign is built. Unsubscribes, hard bounces, and manual suppressions all flow
  through one table and one check.
- **Replies stop sequences.** A lead who replies is marked `REPLIED` and the scheduler refuses to
  generate further sequence steps for them.
- **Rate limits hold under concurrency.** Hourly/daily mailbox limits are enforced with a
  conditional row-level `UPDATE` (`count < limit`), not a read-then-write check, so concurrent
  workers can't race past the configured limit.
- **Credentials are encrypted at rest** (AES-256-GCM) and never returned by any API response.
- **Every workspace-scoped resource is re-verified server-side** — a client-supplied
  `workspaceId` is never trusted on its own.

## Local development

### Prerequisites

- Node.js 20+, pnpm 10+ (`corepack enable`)
- PostgreSQL 14+ and Redis 6+ (or use `docker compose up postgres redis`)

### Setup

```bash
pnpm install
cp .env.example .env   # fill in DATABASE_URL, REDIS_URL, SESSION_SECRET, ENCRYPTION_KEY
pnpm db:generate
pnpm db:migrate
pnpm db:seed            # creates a demo workspace: demo@mailpilot.ai / Demo1234!

pnpm dev:web             # http://localhost:3000
pnpm dev:worker           # background worker (separate terminal)
```

Generate strong secrets:

```bash
openssl rand -hex 32   # use for SESSION_SECRET
openssl rand -hex 32   # use for ENCRYPTION_KEY
```

If `ANTHROPIC_API_KEY` is not set, AI features (email generation, personalization, reply
classification, etc.) run against a deterministic mock adapter so the app works end-to-end without
a key — this is clearly logged and surfaced in Settings → System health.

### Connecting a mailbox (including Spacemail)

Mailboxes → Add mailbox. Enter standard SMTP/IMAP host, port, username, password, and encryption
mode, or click "Use Spacemail defaults" to fill in the confirmed settings below automatically.
There is no Spacemail-specific code path beyond that convenience default — any standard SMTP/IMAP
provider works, including Spacemail, Google Workspace, Microsoft 365, or a self-hosted mail
server. Credentials are AES-256-GCM encrypted before being written to the database, never returned
by any API response, never written to logs, and stripped from error messages even if an upstream
library were to echo them back. Use "Test connection" to verify both SMTP **and** IMAP — the
mailbox is only marked `CONNECTED` when both succeed — before enabling a campaign against it.

**Spacemail settings** (confirmed from official documentation):

| | Host | Port | Security | Username |
|---|---|---|---|---|
| IMAP (incoming) | `mail.spacemail.com` | `993` | SSL/TLS | full mailbox address |
| SMTP (outgoing) | `mail.spacemail.com` | `465` | SSL/TLS | full mailbox address |

The mailbox password is always the user's Spacemail mailbox password, entered once through the
Mailbox Settings UI — it is never hardcoded, checked into source control, or read from an
environment variable.

## Running tests

```bash
pnpm test               # shared package (pure + Postgres-integration tests) + web
pnpm --filter @mailpilot/worker test   # worker integration tests
```

The integration tests connect to the real `DATABASE_URL` and create/tear down their own
throwaway workspace data — point `DATABASE_URL` at a disposable database (e.g. `mailpilot_test`)
if you don't want test data touching your dev database.

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Docker Compose and VPS deployment instructions.

## Security checklist

See the "Security checklist" section in [DEPLOYMENT.md](./DEPLOYMENT.md).

## What is intentionally not implemented

Per the project's constraints, this platform does **not** implement spam-filter evasion, sending
identity spoofing, provider rate-limit circumvention, or open-tracking-as-guaranteed-delivery.
Randomized send timing exists only to avoid unnatural bursts within a user-configured window, and
the UI does not claim it affects deliverability.
