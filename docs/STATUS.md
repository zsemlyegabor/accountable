# Current status (2026-12-31)

## Continuous integration (2027-01-02)

The push workflow scans the checked-out files for secrets before installing Node, uv and the project dependencies, then runs `npm run check:quick`. The workflow uses the latest uv and does not run browser end-to-end tests. The full `npm run check` passed locally on Windows, including 21 browser tests; the existing TanStack Table and Starlette warnings remain. GitHub Actions execution has not yet been verified on a push.

## Checks and formatting (2027-01-02)

`npm run check` now also scans the current tracked and non-ignored untracked files for secrets with Gitleaks, then runs `npm test`. Git-ignored files such as a local `.env` are excluded unless tracked. `npm run check:quick` runs the same checks and tests except Playwright end-to-end tests. Both commands require Git and Gitleaks on PATH; the scan covers the working tree, not Git history. An isolated scanner test verifies ignored `.env` handling and detection of a secret in an untracked file.

Both check commands passed on Windows. The full check ran 30 backend tests, 9 frontend tests, 8 process-harness tests and 21 browser tests. The existing TanStack Table and Starlette warnings remain.

The frontend's shared explicit `any` has been replaced with record, activity, dashboard and form types. `npm run check` now passes; the TanStack Table React Compiler compatibility warning remains.

`npm run check` runs frontend Prettier, ESLint with recommended TypeScript and React Hooks rules, backend Ruff formatting and lint checks, and frontend TypeScript checking. `npm run format` applies Prettier and Ruff formatting. The existing formatting and Ruff findings were fixed. ESLint warns that TanStack Table is incompatible with React Compiler memoization. No rule was disabled.

On Windows, `npm test` passed: 30 backend tests, 9 frontend tests, 7 process-harness tests and 21 Chrome tests, plus TypeScript checking. The existing Starlette deprecation warning remains.

Repository guidance now points to `docs/STANDARDS.md`, and the review policy checks changes against it. This was documentation-only work; no application tests were run.

The product specification is now the primary product reference, with the original MVP intent and plan collected under `docs/changes/mvp/`. Repository and review guidance now describe the change-folder workflow and flag code missing from the specification. This was documentation-only work; no application tests were run.

The local CRM now has a dashboard, organizations, contacts, deals, activity timelines and an ordered pipeline. It initializes a new SQLite database with sample records, preserves existing data on restart, and supports an explicit reset. The sections below are a chronological record; this current status supersedes earlier entries describing placeholders.

## Setup and operation

Prerequisites: Node.js 24 or later, Python 3.12, uv, and an installed Google Chrome for browser tests. In the repository directory, run `npm ci` and `uv sync` once; installation may require internet access. Start both services with `npm run dev`, then open http://127.0.0.1:5173. Stop them with Ctrl+C. `npm test` starts its own services on temporary loopback ports and uses separate temporary SQLite files.

The default database is `~/.accountable/accountable.sqlite3` (on Windows, under the user profile's `.accountable` directory). Set `ACCOUNTABLE_DB` to use another file. `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT` override the default ports 8000 and 5173. If a port is occupied, stop the other process or choose distinct free ports. An existing database without the supported schema is rejected without being reset; choose the correct database path rather than deleting the file.

**`npm run seed` permanently removes the configured database's CRM records and replaces them with sample data.** It is an explicit reset, not a backup or migration. The reset uses a transaction, and tests use their own paths. No authentication or network deployment is included.

## Verification and limitations

On Windows, the latest `npm test` passed with 30 pytest tests, 9 Vitest tests, TypeScript checking, 7 process-harness tests and 19 Google Chrome tests. Coverage includes relationship validation, organization/deal deletion, captured contact history, follow-ups, stage transitions and dates, exact-cent fixtures, dashboard aggregation, pointer and keyboard reordering, failed-move rollback and retry, a complete process restart and isolated reset, a scripted salesperson session, and controlled browser-clock checks for midnight and focus refresh. The browser session and section-navigation checks reported no console or page errors. A browser check denied non-loopback requests after the app started and visited all sections. `uv lock --check --offline` and `npm ci --dry-run --ignore-scripts --offline` passed using the available local caches.

Chrome screenshots at 1280x800 and 1024x800 are generated under the ignored `test-results/` directory, which the next test run may replace. The dashboard, pipeline, records, detail, deal form, empty and error states were inspected from those screenshots. Automated checks cover selected text/background contrast pairs and dialog focus; they are not a complete accessibility audit.

The full Proof section is not yet established. In particular, macOS and Linux were not available for verification; the computer was not physically disconnected before a cold startup and reset; and the scripted Chrome session and screenshot inspection do not replace a person manually exercising every action and state. Some of the plan's exhaustive pointer placement, date/timezone, component and failure cases remain beyond the current suite. The current pytest run emits a dependency deprecation warning about Starlette's HTTP test client. Do not treat the passing suite alone as final acceptance.

---

Implementation has not yet started. The repository has a Codex configuration for the Playwright MCP server and a project-level `coder` skill.

The repository also includes a project-level `frontend-skill` based on OpenAI's frontend design guidance.

The intent interview clarified three behaviors, now recorded in `docs/changes/mvp/intent.md` and its success criteria: contacts can be saved without an organization; deleting an organization keeps its contacts and deals and removes their organization link; activities logged on a deal also appear in the timeline of its main contact when logged.

`docs/spec.md` now defines the MVP requirements, screen and interaction design following the brand, data and API design, business rules, sample data, and completion checks. All concerns raised in the specification review are resolved, and its opening section records the confirmed decisions. Application implementation has not started.

Concern review confirmed that contacts cannot be deleted. `docs/changes/mvp/intent.md` and `docs/spec.md` now apply this rule to requirements, table/detail actions, the API and verification checks. Organization and deal deletion must preserve contacts. The explicit sample-data reset remains available.

Concern review also confirmed that deleting a deal deletes its notes, calls, emails, follow-ups and stage history, including their appearances in contact timelines and on the dashboard. Its organization and contacts remain. Both intent and spec now record the rule, the confirmation requirement and the corresponding acceptance checks; deal deletion is no longer an open concern.

Every deal must have a main contact. Intent and spec now require this in creation/editing flows, API validation, the database relationship, sample data and acceptance checks. A deal may be reassigned to another contact, but its main contact cannot be cleared.

Creating a deal also requires an organization. Intent and spec now enforce this in creation forms, API validation, sample data and acceptance checks. The agreed organization-deletion rule still applies: keep the deal, clear its organization link, and allow editing or linking it to another organization later. The database link remains nullable for that deletion case.

Contact reassignment history is now confirmed in intent and spec: earlier deal activities remain with the main contact captured when logged; newly logged activities appear under the new main contact. The deal timeline retains both. The spec includes an Alice-to-Bob acceptance scenario, including editing old activities and persistence checks; this is no longer an open concern.

Stage probability defaults are confirmed in intent and spec: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%. Stage changes apply the destination default; manual edits remain until another stage change. The spec's verification checks cover all six defaults.

The actual close date defaults to today when closing an open deal as Won or Lost and can be edited. Intent and spec now record this confirmed rule, keeping expected and actual dates separate, with verification for timezone boundaries, manual edits and closed-stage creation. Reopening a Won or Lost deal clears its actual close date and keeps the original expected date; closing it again uses the editable default for that day. This reopening rule is also confirmed in intent and spec, with acceptance checks for all open stages, lateness and persistence. Switching directly between Won and Lost keeps the existing actual close date, including manual edits, and the date remains editable. The date rules are now resolved in intent and spec.

The dashboard pipeline chart is confirmed to show current total deal value in each of the six stages. Intent and spec now state this explicitly, with calculation and verification rules for stage totals and movement. Historical conversion rates and cumulative throughput are outside this chart's scope; its interpretation is no longer an open concern.

Darker versions of brand colors are approved where needed for readable small text and labels, including darker fills behind white button labels. Intent, spec and `.agents/skills/brand/SKILL.md` now record this permission and the contrast checks. Brand contrast is resolved as a design decision; final UI combinations still need verification during implementation.

The final concern is resolved: initial installation may need internet access, while the installed app must start and work fully offline. Intent, spec and TECH_STACK now state the setup/runtime boundary, local asset requirements and offline commands. The spec includes verification starting with internet disconnected. All review concerns are resolved; implementation and application checks remain to be done.

Three dashboard/pipeline mockup directions are available in `docs/mockups/`: Studio (balanced panels), Ledger (compact surfaces and cards) and Focus (open figures and spacious cards). Each has separate dashboard and pipeline HTML files with a matching Playwright PNG beside it. Each HTML embeds its styles, script, Instrument Sans/JetBrains Mono fonts and font licenses, so it opens directly in a desktop browser without a server or installation. Shared source files and `build.cjs` allow regeneration. `docs/mockups/README.md` links the six screens and explains their differences and prototype scope.

The mockups were visually inspected in Playwright and checked at 1600, 1280 and 1024 px. Shared interaction checks covered navigation, chart data, follow-up completion, required deal relationships, cent amounts, stage/probability changes, ordering, closing and reopening; no browser console errors were observed. These are temporary in-memory visual prototypes, not the implemented CRM: other record sections, full CRUD/activity workflows, pointer dragging and durable storage are not implemented. Application implementation remains outstanding.

`docs/changes/mvp/plan.md` now records the MVP implementation plan in four sections: Files that change, Order of work, Risks and Proof. Seven phases cover local foundations, persistence and seed data, record management, activity history, pipeline ordering, dashboard and final acceptance. Proof lists planned pytest, Vitest and Playwright coverage plus offline, restart, cross-platform and visual checks. This was documentation-only work; no application code was written or application tests run. Implementation remains outstanding.


## Implementation in progress ? foundation (2026-12-17)

The repository now has locked npm and Python dependencies, a FastAPI health endpoint, a Vite/React placeholder and an initial loopback-only process launcher. `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT` select ports; `ACCOUNTABLE_DB` selects a database path. Test mode refuses to run without an explicit database path. No database or CRM features have been implemented, and `npm run seed` deliberately fails without changing data.

Install with Node 24 or later, Python 3.12 and uv: run `npm ci` and `uv sync`, then `npm run dev`. The default local URL is http://127.0.0.1:5173. The planned default database path is `~/.accountable/accountable.sqlite3`; it is not created yet. Do not use this placeholder as a CRM.

On Windows, the backend tests (2) and frontend test setup (1) passed. An isolated manual startup served the placeholder and proxied `/api/health`; both ports closed after Ctrl+C. Vite required execution outside the sandbox because Windows denied its child process inside it. The automated isolated startup/cleanup, port-failure and browser harness tests are still missing. `npm test` intentionally reports failure until the Playwright suite exists; it is not the plan's complete test command yet. The initial dependency lock required package registry access; offline cold start/reset, macOS, Linux, browser acceptance, visual review and the remaining phases have not been verified.


## Phase 1 ? local foundation (2026-12-22)

The root test command now runs pytest, Vitest, process-harness checks and a Chrome Playwright smoke test. The browser harness creates a temporary database path and separate loopback ports, waits for both services and shuts them down. On Windows, `npm test` passed: 2 backend tests, 1 frontend setup test, 3 process tests and 1 Chrome smoke test. The process tests cover an occupied port, a failed backend startup, and shutdown of both services. These tests required execution outside the sandbox because Windows denied child process creation inside it. The suite currently covers only the foundation; the CRM acceptance tests will be added with their phases. macOS, Linux and offline cold-start behavior remain unverified.


## Phase 2 ? schema and sample data in progress (2026-12-22)

The backend now initializes a new configured SQLite file with versioned tables and deterministic date-relative sample records. Existing files are checked and are never silently seeded, including empty or unsupported files. `npm run seed` explicitly replaces all CRM records in a transaction; it permanently removes local edits. Database foreign keys are enabled on each connection. The seeded records include 12 organizations, 24 contacts, 36 deals, 60 activities, stage history and wins across the previous 12 calendar months. IANA timezone data is installed for Windows.

Nine backend tests passed on Windows using temporary SQLite files, covering restart of an emptied database, schema rejection, referential integrity, rollback on injected reset failure, deterministic seed data and core transition/date/money calculations. The remainder of the planned Phase 2 proof, such as a separate-process restart and broader seed boundary examples, is still outstanding. The UI remains a placeholder; API and CRM screens are not yet implemented.


Phase 2 verification was expanded: 13 backend tests now pass, including separate-process restart, failed first initialization, year-boundary timezone conversion, follow-up examples and reset isolation. The browser remains a placeholder; the later API, interaction and visual acceptance checks remain outstanding.


## Phase 3 ? records in progress (2026-12-22)

Organization, contact and deal endpoints now support basic create, read, edit, list and the permitted deletes. Deal creation requires an existing organization and contact; deleting an organization unlinks its contacts and deals. Deal stage edits apply probability and close-date rules and write a stage event in the same transaction. The new record screens provide basic tables, search, sorting, pagination, forms and deletion confirmations with linked-record counts. Fonts and their licenses are served locally. These screens are a work in progress, not the finished CRM.

The current `npm test` passes on Windows: 18 pytest tests, 3 Vitest tests, TypeScript checking, 3 process-harness tests and 3 Chrome tests. Chrome covered basic organization/contact creation, refresh, confirmation/cancel and organization deletion. These checks cover only implemented behavior and do not satisfy the plan's full Proof section. The current record UI still needs comprehensive field-level validation, searchable and contextual relationship pickers, linked detail navigation, focus handling and the remaining record acceptance coverage. Activity CRUD and timelines, follow-ups, the pipeline board, dashboard and their tests are not implemented. Dashboard and Pipeline currently show placeholders. No full salesperson session, visual or contrast review, offline cold-start check, or macOS/Linux check has been completed.

The current implementation supersedes the earlier notes saying no database or record UI exists. The normal database path is `~/.accountable/accountable.sqlite3`; startup creates it with sample data only if it does not exist. `npm run seed` replaces its contents and discards local changes.


Phase 3 progress: contextual contact/deal creation, searchable relationship pickers, linked record names, probability previews and dialog focus/escape handling are now present. Windows `npm test` passed with 18 backend tests, 3 frontend tests, TypeScript checking, 3 process tests and 4 Chrome tests. The new browser test covers contextual defaults and focus restoration. Further record proof and the later phases remain outstanding.


## Phase 4 - activities in progress (2026-12-22)

Activities can be created, edited and deleted from contact and deal timelines, including follow-up dates and completion. Deal activities capture the main contact at creation; stage events are displayed only in deal timelines. The Windows suite passed with 20 backend tests, 3 frontend tests, TypeScript checking, 3 process tests and 5 Chrome tests. These include the Alice-to-Bob history scenario, direct-contact survival after deal deletion, follow-up state changes and a browser history flow. Dashboard propagation and the remaining acceptance checks are still pending.


## Phase 5 - pipeline in progress (2026-12-22)

The pipeline has an ordered six-column API, a drag-enabled board and a stage/position move form. Moves share the form-edit transition service, update probabilities and dates, resequence positions, and reject stale anchors transactionally. The board previews moves and totals and restores its previous state on failure. Windows `npm test` passed with 22 backend tests, 5 frontend tests, TypeScript checking, 3 process tests and 6 Chrome tests. These cover basic ordering, events, date transitions, move-form persistence and failure rollback; detailed pointer/keyboard drag and all acceptance cases remain outstanding.


## Test command verification (2026-12-22)

`npm test` now runs every configured suite even when an earlier suite fails, reports all failed suites and exits nonzero if any fail. It discovers all `scripts/tests/**/*.test.mjs` harness tests, alongside pytest, TypeScript, Vitest and Playwright. Two harness tests cover continuation after nonzero exits or startup exceptions and the all-passing case. On Windows, the full command passed: 30 pytest tests, 9 Vitest tests, 7 harness tests and 19 Chrome tests, plus the TypeScript check. The browser test database and processes were isolated. The existing Starlette HTTP-client deprecation warning remains.


## Focus mockup comparison (2026-12-22)

The running app was compared in Chrome through Playwright against the Focus dashboard and pipeline mockups, the closest match to the implemented direction. The dashboard now uses the Focus navigation, open metrics, filled revenue chart, colored stage visual and compact expandable activity panels. The pipeline uses the mockup's stage colors, narrower scrollable columns, card hierarchy and summary, while retaining real CRM data and drag/move controls. Keyboard movement was corrected and its same-stage test strengthened; a cross-column pointer test was added.

The comparison used a separate sample database under `.cache/mockup-compare-8897f6f17c14496a9c314b11f55b233a/`, not the normal application database. The comparison app was left running at `http://127.0.0.1:5173` with that sample database. Screenshots of both updated screens at 1280 and 1024 pixels, plus the reference and before images, are under `.cache/visual-comparison/`. Both widths had no document-level overflow and no browser console/page errors during the capture. Values differ from the mockup because the app displays its own sample records.

`npm test` passed after these changes: 30 pytest tests, 9 Vitest tests, TypeScript checking, 7 process-harness tests and 21 Chrome tests. The existing Starlette HTTP-client deprecation warning remains. Previously documented cross-platform and disconnected-start verification limitations still apply.
