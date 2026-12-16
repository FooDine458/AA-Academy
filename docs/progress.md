# Progress log

Newest entry first. Use the handoff template in `AGENT.md`.

## 2026-12-16 22:30 | T0.6 i18n | done (awaiting review)
- Branch: feat/T0.6-i18n (based on feat/T0.5-design-system; merge T0.3, then T0.5, then this)
- Done: next-intl 4.17 with locale routing `/en` and `/km` (D7). `src/i18n/{routing,navigation,request}.ts`, `src/proxy.ts` (Next 16 renamed middleware to proxy), plugin in `next.config.ts`, locale read through `next/root-params`, so `/en` and `/km` are statically prerendered. `localeDetection: false`: everyone lands on `/en`; Khmer is chosen with the switcher. `messages/en.json` and `km.json` (Khmer strings are a first draft; need a native speaker check), typed keys via `src/global.d.ts`. `LocaleSwitcher` in `components/site` (reused by the header in T1.2). Root layout moved to `app/[locale]/layout.tsx`; `/dev/*` (and later `/admin`) have their own English-only root layout and are skipped by the proxy. Fonts shared from `app/fonts.ts`. Khmer typography override (no negative tracking, taller lines).
- Not done: nothing for this task. Starter files in `frontend/public/*.svg` are unused now; delete when convenient (left in place, deleting files needs your OK).
- Next step: T1.2 site layout. Build `SiteHeader` (logo, Training/About/Resources dropdowns, Membership, Contact, Login / Register, locale switch, mobile menu) and `SiteFooter` from PDF pages 1 and 2 with fake contact details; hide Certificates and News (D11).
- Files touched: frontend/{next.config.ts,package.json,pnpm-lock.yaml,pnpm-workspace.yaml,src/proxy.ts,src/global.d.ts,src/i18n/*,src/messages/*,src/app/[locale]/{layout,page}.tsx,src/app/dev/layout.tsx,src/app/fonts.ts,src/app/globals.css,src/components/site/LocaleSwitcher.tsx}
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a. `/` 307 to `/en`, `/en` and `/km` 200 with the right `lang`, switcher changes the sample string, `/dev/tokens` 200 without a locale.
- Blockers / questions: next-intl pulls `@parcel/watcher` and `@swc/core` (its message extractor); their install scripts are blocked in `pnpm-workspace.yaml` like `sharp`.
- Requests for backend: none.

## 2026-12-16 22:05 | T0.5 Design system base | done (awaiting review)
- Branch: feat/T0.5-design-system (based on feat/T0.3-scaffold-frontend; merge T0.3 first)
- Done: shadcn/ui init (radix base, `radix-nova` style, lucide icons; adds `radix-ui`, `class-variance-authority`, `cn` (shadcn's clsx+tailwind-merge replacement), `tw-animate-css`, `shadcn`). Tokens sampled from the prototype into `src/app/globals.css`: brand red #e93d36, deep red #b63433, red section gradient, ink #252422, cream #f5f4ef, page #f9fbfc, charcoal, footer #18211b, six category colors (AI, LAW, TAX, HR, IT, BUS), five card statuses, radius 16px base, type scale (`text-display`, `text-title`, `text-subtitle`, `text-lead`, `.eyebrow`, `.container-site`). Fonts via `next/font`: Google Sans Flex (Latin), Kantumruy Pro (Khmer fallback in the same stack), Google Sans Code for course codes and IDs. Button restyled as brand pills (default, outline, secondary, inverse, ghost, link). `/dev/tokens` page (404 in production).
- Not done: dark mode (prototype is light only).
- Next step: T0.6 i18n. Install next-intl, move the root layout under `src/app/[locale]/`, add `messages/en.json` and `km.json`, locale routing `/en` and `/km`. Then T1.2 header and footer from PDF pages 1 to 2.
- Files touched: frontend/{components.json,package.json,pnpm-lock.yaml,src/app/globals.css,src/app/layout.tsx,src/app/dev/tokens/page.tsx,src/components/ui/button.tsx,src/lib/utils.ts}
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a; `/dev/tokens` checked at 1280 and 375 px (headless Chrome).
- Blockers / questions: Google Sans Code for codes is my choice (the prototype uses a monospace face; CLAUDE.md names only the two text fonts). Confirm or name another.
- Requests for backend: none.

## 2026-12-16 21:50 | T0.3 Scaffold frontend | done (awaiting review)
- Branch: feat/T0.3-scaffold-frontend
- Done: `create-next-app@latest` (Next.js 16.5.1, React 19.3, Tailwind 4.3, ESLint 10, TypeScript strict, App Router, `src/`, alias `@/*`) scaffolded in a temp folder and moved into `frontend/`, keeping the T0.2 placeholder tree. Added Prettier + eslint-config-prettier, scripts `typecheck` (`next typegen && tsc --noEmit`), `format`, `format:check`. pnpm 12.29 installed globally (Node 25 has no corepack).
- Not done: `pnpm test` script (Vitest arrives with the first unit tests).
- Next step: T0.5 design system base. Extract tokens from the prototype PDF (pages rendered with PDFKit; poppler is not installed), install shadcn/ui, set up Google Sans Flex + Kantumruy Pro, build `/dev/tokens`.
- Files touched: frontend/{package.json,pnpm-lock.yaml,pnpm-workspace.yaml,next.config.ts,tsconfig.json,eslint.config.mjs,.prettierrc.json,.prettierignore,AGENTS.md,README.md,public/*,src/app/*}
- Checks: lint ✓, typecheck ✓, build ✓, dev serves 200 ✓, tests n/a
- Blockers / questions: `create-next-app` default pins ESLint 10 while eslint-plugin-import / jsx-a11y declare peers up to 9; lint runs fine, warning only. Design PDF uses real names and contacts (trainers, phones, emails, address); pages will use the fake data from CLAUDE.md instead. PDF includes payment QR and certificate UI, which are out of Phase 1 scope.
- Requests for backend: none.

## 2026-12-16 21:15 | T0.2 Repo skeleton | in progress
- Branch: feat/T0.2-repo-skeleton
- Done: README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml (PostgreSQL 16, Mailpit), docs/ (progress, decisions, api-contract and sitemap placeholders), .claude/agents/ (advisor, coder, explorer). frontend/ folder tree from CLAUDE.md "Frontend structure" (placeholders only, no app code) with frontend/README.md; backend/ placeholder README only. Local git repo created.
- Not done: push to GitHub; protect `main` (PR plus 1 review); coworker clone test.
- Verified locally: `docker compose up -d` (Docker via Colima) starts PostgreSQL 16.16 and Mailpit, both healthy; Mailpit UI returns 200 on :8025.
- Next step: create the private GitHub repo `aa-ams`, push `main` and `feat/T0.2-repo-skeleton`, protect `main` (note: a free personal account cannot protect branches on a private repo; may need an organization or GitHub Pro), add the coworker as collaborator.
- Files touched: frontend/**, backend/README.md, README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml, docs/*, .claude/agents/*
- Checks: lint n/a, typecheck n/a, tests n/a (no apps yet); compose config ✓, compose up ✓
- Blockers / questions: package manager not decided (README leaves commands out); design PDF in repo root is git-ignored (`*.pdf`); GitHub repo owner and URL needed.
- Requests for backend: confirm API port 3001 and `/api` prefix (used in .env.example); confirm DATABASE_URL variable name works for your ORM choice.
