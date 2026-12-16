# AGENT.md: How Claude works on A&A-AMS

Rules for the main Claude Code session and its subagents. Scope: Phase 1 only.

## Model roles

| Agent | Model | Job | Can edit files? |
|---|---|---|---|
| **Main session (orchestrator)** | Sonnet 5.5 (`/model sonnet`) | Reads the task, plans, launches subagents, runs checks, commits, writes progress | Yes |
| **advisor** | Opus 5.5 | Architecture, data model, API contract, security, hard bugs, reviews of risky diffs. Gives a recommendation; does not write code. | No |
| **coder** | Sonnet 5.5 | Writes and edits code for one clearly defined piece of a task | Yes |
| **explorer** | Haiku 5.5 | Reads and searches the repo: file structure, where something is defined, what a file contains, what changed | No |

Subagent definitions live in `.claude/agents/advisor.md`, `coder.md` and `explorer.md`. Claude Code only routes to them from there; this file explains when to use each.

## Routing rules

Use the cheapest agent that can do the job well.

- **explorer (Haiku):** "where is X", "list the files in Y", "what props does Z take", "which components use the DataTable", "summarize `docs/api-contract.md` for the catalog endpoints". Any read-only lookup that would otherwise pull many files into the main context.
- **coder (Sonnet):** building a component, page, hook, schema, test or endpoint once the approach is clear.
- **advisor (Opus):** only for these:
  - a task marked as touching the data model, API contract, auth, roles or permissions, course code or ID generation
  - a choice between two or more approaches with real trade-offs
  - a bug that two attempts have not fixed
  - a review before merging auth, enrollment, permissions or anything security-related
  - the user asks for a second opinion
- **Main session:** coordination, small edits (under ~20 lines), running commands, git, `PLAN.md` and `docs/progress.md`.

Do not send Opus routine work. Do not let Haiku write code or make decisions.

## Parallel execution

Time matters. Run independent work at the same time.

1. **Launch independent subagents in one message.** Several Agent calls in the same message run in parallel. Calls in separate messages run one after another.
2. **Explore first, in parallel.** At the start of a task, send 2 to 3 explorer agents at once, each with a different question (for example: existing components to reuse; the contract for this endpoint; current routes and layouts).
3. **Code in parallel only on separate files.** Before launching coders, list which files each one owns. Two coders never touch the same file. Shared files (`messages/en.json`, `lib/api/client.ts`, layout files, `package.json`) are edited by the main session after the coders finish.
4. **Limit:** at most 4 subagents at once. More than that wastes tokens on duplicated context.
5. **Dependencies run in order.** If coder B needs coder A's component, run A first, then B. Do not guess at an interface that does not exist yet.
6. **Subagents cannot launch subagents.** Only the main session delegates.
7. **Subagents do not commit, push, install packages or edit `PLAN.md`, `AGENT.md`, `CLAUDE.md` or `docs/api-contract.md`.** They report back; the main session does these.

### Example: T3.4 Catalog page

One message, three explorers in parallel:
- explorer: "List components in `src/components/ui` and `src/components/site` with their props."
- explorer: "From `docs/api-contract.md`, return the request params and response shape of `GET /api/courses`."
- explorer: "Show how `src/app/[locale]/(public)` pages are structured: layout, metadata, data fetching."

Then one message, three coders in parallel, each with its own files:
- coder A: `features/catalog/components/FilterPanel.tsx` + `FilterDrawer.tsx`
- coder B: `features/catalog/components/CourseCard.tsx` + `CourseGrid.tsx` + `EmptyState` usage
- coder C: `features/catalog/hooks/useCatalogQuery.ts` + `lib/catalog-params.ts` (URL state) + tests

Then the main session writes `app/[locale]/(public)/courses/page.tsx`, adds message strings, runs checks.

## Standard task workflow

1. **Read** the task in `PLAN.md` and the latest `docs/progress.md` entry.
2. **Explore** with explorer agents in parallel (see above).
3. **Advise** with the advisor if the routing rules say so. Pass it the task, the explorer findings and the specific question.
4. **Plan** in the main session: list files, owner of each file, order. Keep it short.
5. **Build** with coder agents in parallel on separate files.
6. **Integrate** in the main session: shared files, wiring, imports.
7. **Check:** `pnpm lint`, `pnpm typecheck`, `pnpm test`. For UI, check the page in the browser (use the `webapp-testing` skill) at 375 and 1280 px.
8. **Review** with the advisor only for risky areas (auth, roles, enrollment, IDs).
9. **Checkpoint:** commit, tick the task in `PLAN.md`, add a `docs/progress.md` entry.

## Writing prompts for subagents

Subagents start with no memory of this conversation. Every prompt must include:

- the task ID and one-line goal
- the exact files it may create or edit (coder) or the question to answer (explorer, advisor)
- relevant facts already found (paste them; do not make it rediscover)
- the rules that apply (link `CLAUDE.md` sections by name)
- what to return: for coder, a list of files changed and anything left undone; for explorer, findings with file paths and line numbers, under 300 words; for advisor, a recommendation, the reason, risks, and what to verify

## Budget and wrap-up protocol

Claude Code cannot see exactly how much usage remains. The protection is to never be far from a clean stopping point.

### Always
- Work one task at a time. Do not start a second task until the first is checkpointed.
- Checkpoint after every task (commit, `PLAN.md`, `docs/progress.md`).
- If a task will clearly take more than one session, split it in `PLAN.md` first.

### Start wrapping up when any of these happen
- Claude Code shows a usage or rate-limit warning, or context compaction is about to happen or has just happened
- the session has finished 2 tasks, or has been running for a long time with many subagent runs
- a fix has failed twice and the next step is unclear
- the user says "wrap up", "stop", or "save progress"

### Wrap-up steps (in this order, nothing else)
1. Launch no new subagents. Let running ones finish; do not start replacements.
2. Get the code into a state that builds: finish the current small edit or revert it. Never leave `main` broken.
3. Run `pnpm lint` and `pnpm typecheck`. If they fail and the fix is not quick, note the failure instead of fixing it.
4. Commit on the feature branch. Prefix with `wip:` if the task is not done.
5. Update `PLAN.md` (tick only merged tasks) and add a handoff entry to `docs/progress.md` using the template below.
6. Reply to the user with a 5-line summary: done, in progress, next step, blockers, branch name.

### Handoff entry template (`docs/progress.md`)

```markdown
## YYYY-MM-DD HH:MM | <task ID> <task name> | <done / in progress / blocked>
- Branch: feat/...
- Done: ...
- Not done: ...
- Next step: (the exact first action for the next session)
- Files touched: ...
- Checks: lint ✓/✗, typecheck ✓/✗, tests ✓/✗
- Blockers / questions: ...
- Requests for backend: ...
```

## Hard rules

- Phase 1 scope only. Anything in "Out of scope" in `PLAN.md` gets a question, not code.
- `docs/api-contract.md` is the source of truth. If the frontend needs a change, propose it in `docs/progress.md` under "Requests for backend"; do not invent fields.
- Do not edit `backend/` unless the user explicitly asks.
- No secrets, real personal data or real contact details in code, seeds, tests or commits.
- Ask the user before: adding a dependency, changing a decision in `docs/decisions/`, deleting files, or anything that touches git history.
