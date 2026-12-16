# CLAUDE.md: A&A-AMS

A&A Academy Management System (A&A-AMS): the public website and registration platform for Ann & Associates Academy.
**Current scope: Phase 1 only (website and core registration).** See `PLAN.md` for tasks and `AGENT.md` for how to work.

@AGENT.md

## Start of every session

1. Read `docs/progress.md` (latest entry first) to see where the last session stopped.
2. Open `PLAN.md` and find the task you are working on. Read only the sections you need.
3. Check `docs/decisions/` for any decision that affects the task.
4. If the task is not in `PLAN.md`, ask before building it.

## Team

- **Frontend (`frontend/`)**: Saifudine. This is the default owner for Claude Code sessions on this machine.
- **Backend (`backend/`)**: coworker. Do not edit `backend/` unless the user explicitly asks. If the frontend needs a backend change, write it as a request in `docs/progress.md` under "Requests for backend".

## Repository layout

```
aa-ams/
  frontend/              Next.js app (FE)
  backend/               NestJS API (BE)
  docs/
    api-contract.md      source of truth for every endpoint
    decisions/           one file per decision, dated
    progress.md          session log and handoffs
    sitemap.md           pages, routes, access, APIs
  .claude/agents/        subagent definitions (advisor, coder, explorer)
  docker-compose.yml     PostgreSQL 16 and Mailpit for local dev
  .env.example
  PLAN.md  CLAUDE.md  AGENT.md
```

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router, TypeScript strict), Tailwind CSS, shadcn/ui |
| Forms | React Hook Form + Zod |
| Client data | TanStack Query for client-side fetching and mutations; server components fetch public data directly |
| Tables (admin) | TanStack Table |
| i18n | next-intl, locales `en` (launch) and `km` (ready) |
| API types | `openapi-typescript` generated from `backend/openapi.json` into `frontend/src/lib/api/schema.d.ts` |
| Mocks | MSW, used until an endpoint is marked "ready" in `docs/api-contract.md` |
| Backend | NestJS, Prisma, PostgreSQL 16, Swagger at `/api/docs` |
| Auth | 15-minute access JWT + rotating refresh token (hashed in DB), both in `httpOnly`, `Secure`, `SameSite=Lax` cookies |
| Email | Resend (staging, production), Mailpit (local) |
| Tests | Vitest + Testing Library (FE unit), Jest (BE), Playwright (E2E) |
| Hosting | One VPS, Docker Compose, Caddy, Singapore region |
| Package manager | pnpm |

## Commands

Fill in real script names once T0.3 and T0.4 are done.

```bash
docker compose up -d                 # Postgres + Mailpit
cd frontend && pnpm dev              # http://localhost:3000
cd frontend && pnpm lint && pnpm typecheck && pnpm test
cd frontend && pnpm api:types        # regenerate types from backend/openapi.json
cd backend && pnpm start:dev         # http://localhost:3001/api
cd backend && pnpm db:migrate && pnpm db:seed
pnpm exec playwright test            # E2E (from frontend/)
```

## Frontend structure

```
frontend/src/
  app/
    [locale]/
      (public)/          home, about, trainers, courses, events, membership, contact, enroll
      (auth)/            login, register, verify-email, forgot-password, reset-password
      (account)/         account, account/enrollments, account/link-enrollment
    admin/               admin portal (English only in Phase 1)
  components/
    ui/                  shadcn/ui primitives (generated, edit sparingly)
    site/                SiteHeader, SiteFooter, shared public components
    admin/               AdminShell, DataTable, admin form parts
  features/<feature>/    components, hooks, schemas, api calls for one feature
  lib/
    api/                 schema.d.ts (generated), client.ts
    auth/                session hook, middleware helpers
  i18n/                  next-intl config
  messages/              en.json, km.json
  mocks/                 MSW handlers and fixtures
  tests/                 unit tests next to code; e2e/ for Playwright
```

## Frontend rules

- Server components by default. Add `"use client"` only for interactivity, forms or browser APIs.
- All user-facing text goes through next-intl messages. No hard-coded strings in components.
- Every fetch goes through `lib/api/client.ts` with generated types. Never hand-write response types that the contract already defines.
- Filters, search and pagination live in the URL query string so pages can be shared and reloaded.
- Forms: Zod schema in `features/<feature>/schema.ts`, shared by the form and any server action. Show field errors and a form-level error.
- Accessibility: semantic HTML, labels on every input, visible focus, keyboard support for menus and dialogs, color contrast AA.
- Responsive: check 375, 768 and 1280 px. Mobile first.
- Every page has loading, empty and error states.
- Auth tokens never go in localStorage, sessionStorage or JavaScript-readable cookies.
- No new dependency without a one-line reason in the PR description.

## Design source

- **Clickable prototype:** claude.ai artifact "A&A Training section replica" (link in the team's project notes). It is the visual reference for layout, colors, type and components.
- **Figma:** file "AA-academy" (older wireframe). Use the prototype when they disagree.
- **Fonts:** Google Sans Flex for Latin, Kantumruy Pro for Khmer, via `next/font`.
- **Brand:** only the brand name is real (Ann & Associates Academy / Law Firm / Co., Ltd). Take colors and spacing from the prototype; do not invent a new palette.
- **Category labels:** short codes only (AI, LAW, TAX, HR, IT, BUS).

## Data rules

- Seed and test data are fake: people, emails (`@example.com`), phones (`012-000-xxx`), addresses, venues, dates and prices. Never use real names or contacts from the live website.
- Fake trainers: Dr. KEO Dara (TRN-2026-00001, AI), Mr. CHAN Rithy (TRN-2026-00002, LAW), Ms. LIM Sopheap (TRN-2026-00003, HR), Mr. SOK Vannak (TRN-2026-00004, IT).
- Course code, ID formats, categories, roles and permissions: see "Domain rules" and the permissions table in `PLAN.md`. Do not change them without a decision file.

## Phase 1 boundaries

Do not build: payments, membership purchase, discounts or promotions, batch scheduling tools, attendance, certificates or QR verification, video learning, trainer login, Finance, Super Admin or Management dashboards. Data fields for later phases (for example `paymentStatus`) may exist but have no UI.

## Skills and plugins

Use these when the task matches. Load a skill before doing the work it covers. If a skill is not installed in this environment, skip it and follow the rules in this file instead.

### Design and UI
| Skill | Use when |
|---|---|
| `frontend-design` | Building or restyling any page or component. Keeps the UI distinctive and production-grade. |
| `ui-ux-pro-max` | Choosing layouts, states, spacing, typography, accessibility checks; shadcn/ui component lookup through its shadcn MCP integration. |
| `dataviz` | Any chart in admin reports or the dashboard (T5.10, T5.11). Read it before writing chart code. |

### Figma (Figma plugin and MCP)
| Skill | Use when |
|---|---|
| `figma-design-to-code` | Required before calling `get_design_context` to implement a Figma frame. |
| `figma-use` | Required before any `use_figma` call (reading or editing the file programmatically). |
| `figma-implement-motion` | A Figma frame has animation to reproduce. |
| `figma-code-connect` | Mapping Figma components to `components/ui` or `components/site`. |
| `figma-generate-design` | Pushing a built page back into Figma for review. |

Figma note: the account is on the Starter plan and has hit the MCP request limit before. Prefer the prototype; use Figma only when the task needs it.

### Testing and quality
| Skill | Use when |
|---|---|
| `webapp-testing` | Running the app in Playwright: checking a page, taking screenshots, reading console errors, E2E work (T5.12, T5.13). |
| `engineering:testing-strategy` | Planning tests for a feature before writing them. |
| `engineering:code-review` | Reviewing a diff before opening a PR. |
| `code-review:code-review` | Reviewing a GitHub pull request. |
| `engineering:debug` | A bug whose cause is not obvious. |
| `claude-security:claude-security` | Security scan of the auth and enrollment code before staging (T5.14). |

### Docs and writing
| Skill | Use when |
|---|---|
| `read-docs` (Firecrawl) | Before using any Next.js, next-intl, shadcn/ui, TanStack or Playwright API you are not sure of. Versions change; check current docs instead of guessing. |
| `engineering:documentation` | Writing `docs/runbook.md`, `README.md`, the API contract. |
| `engineering:deploy-checklist` | Before the staging and production deploys. |
| `humanizer` | Rewriting page copy so it reads naturally (About, Home hero, FAQ). |

Not for this repo: `web-artifacts-builder`, `frontend-slides`, `building-native-ui`, `artifact-emulator` (they target other products).

## Git workflow

- `main` is protected. Work on `feat/<task-id>-<short-name>`, e.g. `feat/T3.4-catalog-page`.
- Commits: Conventional Commits with the task ID, e.g. `feat(catalog): add filter drawer [T3.4]`. Work-in-progress commits start with `wip:`.
- One PR per task. The other person reviews. Do not push to `main` or force-push shared branches.
- Never commit `.env`, secrets, real personal data or generated build output.

## Definition of done (per task)

- [ ] Matches the task's "done when" line in `PLAN.md`
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` pass
- [ ] Loading, empty and error states exist
- [ ] Works at 375 and 1280 px; keyboard usable
- [ ] Strings in messages files
- [ ] API calls match `docs/api-contract.md`
- [ ] Task ticked in `PLAN.md`, entry added to `docs/progress.md`
