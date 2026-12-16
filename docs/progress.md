# Progress log

Newest entry first. Use the handoff template in `AGENT.md`.

## 2026-12-16 21:15 | T0.2 Repo skeleton | in progress
- Branch: feat/T0.2-repo-skeleton
- Done: README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml (PostgreSQL 16, Mailpit), docs/ (progress, decisions, api-contract and sitemap placeholders), .claude/agents/ (advisor, coder, explorer). frontend/ folder tree from CLAUDE.md "Frontend structure" (placeholders only, no app code) with frontend/README.md; backend/ placeholder README only. Local git repo created.
- Not done: push to GitHub; protect `main` (PR plus 1 review); coworker clone test; `docker compose up -d` not run because the Docker daemon was not running (`docker compose config` passes).
- Next step: start Docker Desktop and run `docker compose up -d`, then create the GitHub repo, push, and protect `main`.
- Files touched: frontend/**, backend/README.md, README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml, docs/*, .claude/agents/*
- Checks: lint n/a, typecheck n/a, tests n/a (no apps yet); compose config ✓
- Blockers / questions: package manager not decided (README leaves commands out); design PDF in repo root is git-ignored (`*.pdf`); GitHub repo owner and URL needed.
- Requests for backend: confirm API port 3001 and `/api` prefix (used in .env.example); confirm DATABASE_URL variable name works for your ORM choice.
