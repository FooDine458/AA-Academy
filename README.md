# A&A-AMS

A&A Academy Management System: the public website and registration platform for Ann & Associates Academy.

Current scope: **Phase 2** (batches, payments, membership, promotions, attendance and certificates), built on mocks behind feature flags. See `PLAN-PHASES-2-4.md`. Phase 1 (public website, course catalog, enrollment, basic admin portal) is in `PLAN.md`.

## Repository layout

```
frontend/        Next.js app (folder tree ready, app scaffolded in T0.3; see frontend/README.md)
backend/         NestJS API (placeholder, scaffolded in T0.4)
docs/
  api-contract.md   source of truth for every endpoint
  decisions/        one file per decision, dated
  progress.md       session log and handoffs
  sitemap.md        pages, routes, access, APIs
.claude/agents/  Claude Code subagents (advisor, coder, explorer)
docker-compose.yml   PostgreSQL 16 and Mailpit for local development
.env.example     environment variables, copy to .env
PLAN.md          Phase 1 tasks
PLAN-PHASES-2-4.md  Phase 2 to 4 tasks
CLAUDE.md        project rules for Claude Code
AGENT.md         how Claude Code agents work on this repo
```

## Requirements

- Docker with Docker Compose
- Node.js (LTS)
- Package manager: not decided yet. Commands will be added here once it is.

## Local services

```bash
cp .env.example .env      # then edit values if needed
docker compose up -d      # PostgreSQL on :5432, Mailpit on :1025 (SMTP) and :8025 (web UI)
docker compose ps         # postgres should show "healthy"
docker compose down       # stop (add -v to also delete the database volume)
```

Mailpit web UI: http://localhost:8025

## Frontend and backend

Setup instructions will be added by T0.3 (frontend) and T0.4 (backend).

## Design source

The visual reference is the clickable prototype "A&A Training section replica" (link in the team's project notes). PDF exports of it are kept out of git; ask the team for a copy.

## Working on this repo

- `main` is protected. Work on `feat/<task-id>-<short-name>` and open one PR per task.
- Commits follow Conventional Commits with the task ID, for example `feat(catalog): add filter drawer [T3.4]`.
- Log progress and handoffs in `docs/progress.md`; record decisions in `docs/decisions/`.
- All seed and test data is fake. Never commit real personal data, secrets or `.env`.
