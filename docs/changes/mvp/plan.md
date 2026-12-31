## Files that change

This plan implements [intent.md](intent.md) and [spec.md](../../spec.md), using [TECH_STACK.md](../../TECH_STACK.md) and the [brand guidelines](../../../.agents/skills/brand/SKILL.md). Application implementation has not started. Paths below are proposed new files or file groups unless marked as existing; tests are planned, not passing results.

| Files | Planned responsibility |
| --- | --- |
| `package.json`, `package-lock.json` | Root npm scripts and `frontend/` workspace; locked local tooling for development, seed and all tests. |
| `pyproject.toml`, `uv.lock` | Python 3.12 backend dependencies, package configuration and pytest settings. |
| `scripts/dev.mjs`, `scripts/test.mjs`, `scripts/seed.mjs` | Cross-platform process orchestration, readiness, shutdown, exit-code propagation and explicit database configuration; no downloads at runtime. |
| `.gitignore` (existing) | Exclude local SQLite files, environments, build output and test artifacts. |
| `backend/app/main.py`, `config.py`, `errors.py` | FastAPI application, loopback configuration, health endpoint and consistent safe errors. |
| `backend/app/db.py`, `schema.py`, `seed.py` | SQLAlchemy Core tables, indexes, foreign keys, schema-version checks, transactions, initialization and deterministic sample reset. |
| `backend/app/schemas/`, `repositories/`, `services/`, `routes/` | Validated request/response contracts, allowlisted queries and API routes for records, activities, timelines, pipeline and dashboard. Shared services own relationship rules, deletion, captured contacts, transitions and ordering. |
| `backend/app/domain/money.py`, `dates.py`, `stages.py` | Exact cents arithmetic, injected clock and timezone handling, probability defaults and close-date rules. |
| `backend/tests/conftest.py`, `test_records.py`, `test_activities.py`, `test_pipeline.py`, `test_dashboard.py`, `test_persistence.py`, `test_seed.py` | pytest unit, service, database and API coverage using temporary SQLite files and fixed clocks. |
| `frontend/package.json`, `index.html`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts` | React/TypeScript/Vite setup, relative `/api` proxy and frontend test configuration. |
| `frontend/src/main.tsx`, `App.tsx`, `styles/`, `components/` | Five-section navigation, shared tables/forms/dialogs, accessible states and brand tokens. |
| `frontend/src/api/`, `domain/`, `hooks/` | Shared query/mutation layer, invalidation, timezone/date refresh and tested optimistic previews matching server rules. |
| `frontend/src/features/organizations/`, `contacts/`, `deals/`, `activities/` | Searchable/sortable lists, linked detail pages, contextual creation, validation, supported deletion and timelines. |
| `frontend/src/features/pipeline/`, `dashboard/` | Ordered drag-and-drop board, keyboard and ordinary-control alternatives, totals, charts, activity and follow-ups. |
| `frontend/public/fonts/`, `frontend/public/icons/` | Locally served assets and applicable licenses. Existing licensed mockup fonts may be reused. |
| `frontend/src/**/*.test.ts`, `frontend/src/**/*.test.tsx`, `frontend/src/test/` | Vitest behavior tests, fixtures and test setup. |
| `playwright.config.ts`, `e2e/fixtures/`, `e2e/*.spec.ts` | Installed Google Chrome, isolated app processes/ports/databases and browser acceptance tests. |
| `docs/changes/mvp/plan.md`, `docs/STATUS.md` (existing status file) | This plan; phase completion, setup/run instructions, database location, verification evidence and limitations. |

Keep the course `README.md`, community contributions and mockup sources unchanged. The mockups are visual references, not an existing CRM backend or durable UI. Do not introduce authentication, hosted services, deployment or other deferred features.

## Order of work

1. **Phase 1 — Local foundation and test isolation.** Set up the npm workspace, Python package and locked dependencies. Select mature table, chart, query and drag libraries compatible with the specification. Establish FastAPI health, Vite proxy, loopback-only configurable ports, shared API errors and explicit database configuration. Create the development/test process harnesses with readiness checks and reliable child-process cleanup. Establish temporary-database fixtures before any tests or reset commands can run. **Exit:** the shell starts through `npm run dev`, and a smoke test starts its own isolated app and closes it cleanly.

2. **Phase 2 — Durable schema, domain rules and sample data.** Define the five tables, relationship constraints and indexes using SQLAlchemy Core without raw SQL. Implement money/date/stage helpers, schema-version checks and initialization only for a new database. Add atomic explicit reset and realistic date-relative seed data: at least 12 organizations, 24 contacts, 36 deals and 60 activities, every stage/status, wins in each of the last 12 months, late deals, probability overrides, stage events and varied follow-ups. **Exit:** pytest proves rule calculations, referential integrity, deterministic fixtures, restart persistence, safe empty/existing databases and atomic reset.

3. **Phase 3 — Record API and CRM screens.** Implement organization/contact/deal services and APIs, then the branded application shell, all three tables, detail pages and reusable forms. Include case-insensitive search, allowlisted sorting, filters, stable pagination, URL query state, searchable relationship pickers and contextual add actions. Enforce required deal relationships and the organization-deletion exception. Implement shared stage transitions now so form edits already apply probability, date, position and event changes atomically. Add consequence/count-aware deletion confirmations; expose no contact delete controls or endpoint. **Exit:** API and browser tests prove supported create/edit/delete flows, linked navigation and refresh persistence.

4. **Phase 4 — Activities, captured history and follow-ups.** Implement activity CRUD and paginated timelines. A single deal activity captures its main contact at creation; edits never reparent it. Combine manual activities and immutable stage events in deal timelines, while contact timelines exclude stage events. Implement follow-up completion/reopening and deletion propagation. **Exit:** the Alice-to-Bob reassignment scenario preserves historical ownership, edits synchronize shared appearances and deletion removes only the required data.

5. **Phase 5 — Ordered pipeline.** Build pipeline APIs and the six-column board on the shared transition service. Atomically validate insertion anchors and resequence integer positions, including same-column moves and deletions. Add precise insertion markers, pointer/keyboard dragging, a stage/position move form and column-specific creation. Serialize moves, preview dates/probabilities/totals immediately, then reconcile authoritative state or restore the previous board on failure. Invalidate affected views after every mutation. **Exit:** empty-column and arbitrary-position moves persist exact order after refresh/restart, and failures leave no partial writes or duplicate events.

6. **Phase 6 — Dashboard and complete visual behavior.** Implement full-database aggregation and the four headline figures, 12-month revenue line chart, wins bar chart, six-stage current-value visual, incomplete follow-ups and ten recent events. Use one rounding/date policy across board, dashboard and previews. Add accessible chart equivalents, useful empty/loading/error states and midnight/focus refresh. Apply local fonts, brand colors and readable contrast across all five sections. **Exit:** fixed-fixture figures reconcile to individual records and mutations update all affected screens without a hard refresh.

7. **Phase 7 — Acceptance and operational handoff.** Finish the Proof checks, including full process restarts, offline cold startup/reset, browser console review and visual inspection. Verify documented commands on macOS, Linux and Windows; record any platform not actually checked as a limitation. Document prerequisites, initial installation, local URL, database path, reset consequences and troubleshooting in `docs/STATUS.md`. **Exit:** `npm test` passes, real-browser acceptance and offline evidence are recorded, and any remaining gaps are explicit.

Add the relevant tests alongside each phase. Update `docs/STATUS.md` after each completed phase; do not defer all verification until the final phase.

## Risks

| Risk | Mitigation and evidence |
| --- | --- |
| User data is reset or silently replaced. | Initialize only a new database, retain intentionally empty databases, fail safely on unsupported schemas, use atomic explicit reset and require separate test paths. Test restart, reset failure and isolation. |
| Organization/deal deletion damages surviving records. | Enforce foreign keys and transactional services: organization deletion clears links; deal deletion cascades only its activities/follow-ups/events. Test survival of contacts, organizations and direct contact activities, plus confirmation/cancel flows. |
| Optional database organization link weakens deal creation rules. | Keep the column nullable for deletion only; require an existing organization on creation, reject manual clearing of present links, preserve omitted values and allow edits/reassignment after deletion. Test UI and direct API calls. |
| Contact reassignment rewrites history or duplicates tasks. | Store each activity once with a captured contact; derive that contact on creation and keep it immutable on edit. Test Alice/Bob histories, shared identity and dashboard deduplication. |
| Form edits and drag moves apply different rules or partially commit. | One transition service commits stage, default probability, dates, position and event together. Validate stale anchors, serialize moves and reconcile failures; test rollback, retries and exactly one event per actual change. |
| Money, timezone or close-date differences produce misleading totals. | Integer cents, per-deal half-up rounding, calendar dates separate from UTC timestamps, validated IANA timezone and injected clock. Test boundary amounts, midnight/month changes, reopening and both closed-to-closed directions. |
| Optimistic state becomes inconsistent across screens. | Shared mutation invalidation and authoritative board responses; test previews against backend results and navigation without reload. |
| An installed app still needs internet or commands vary by OS. | Bundle licensed runtime assets, use installed dependencies without downloads/update checks and platform-independent orchestration. Check disconnected cold startup, restart, reset, occupied ports and shutdown on each supported OS. |
| Passing tests conceal unusable dragging or weak visual quality. | Use library accessibility features, keyboard and ordinary-control alternatives, contrast checks and visual inspection at 1280 × 800 and 1024 px width. Record a complete salesperson session and console results. |

## Proof

The checks below are future acceptance evidence. No application tests can be claimed as run during this planning task.

**Backend unit and service/API tests — pytest (`backend/tests/`).**

- `test_records.py`: create/read/edit, field bounds, whitespace, duplicate names, URLs/emails, cents/probability validation, missing records and consistent HTTP errors. Exercise case-insensitive search across specified fields, composed filters/sorts/pagination, nulls last and stable tie-breakers. Verify organization/main-contact creation requirements, omitted versus null edits, independent organization/contact selections and retained-deal editing/reassignment. Contact DELETE returns 405 with no changes. Verify both deletion policies transactionally.
- `test_pipeline.py`: all actual transitions among the six stages with defaults 10/25/50/75/100/0; manual probability persistence and stage-change precedence. Cover closed creation with default/supplied dates, open-to-Won/Lost, user-edited dates, reopening either outcome into every open stage, later re-closing and both Won/Lost switches preserving actual dates. Test due-today versus late. Verify insertion before/between/after cards, empty columns, same-stage reorder, append-on-create/form-stage-change, resequencing, invalid/self/stale anchors, rollback and event counts. Creation/reorder must generate no stage event.
- `test_activities.py`: exactly one primary parent, server-derived captured contact, stable newest-first pagination and immutable parent/captured links. Prove Alice retains the first call, Bob gets the second and the deal retains both after reassignment and edits. Cover edit/delete synchronization, one dashboard appearance, completion/reopening, removing/adding/changing follow-up dates and stage-event exclusion from contact history. Deleting a deal removes shared appearances/tasks/events but preserves direct contact activities.
- `test_dashboard.py`: hand-calculated integer-cent fixtures, half-up rounding per open deal, board versus closed-column totals, full-value wins despite manual probabilities, zero-value win counts, empty stages/months, all six current stage values and the last 12 months grouped by actual date. Verify edits/deletions/reopening change historical totals, list filters do not affect metrics, recent activity deduplicates/orders/limits correctly, follow-ups group/sort correctly and validated timezones handle midnight/month/year boundaries.
- `test_persistence.py` and `test_seed.py`: foreign keys, schema-version rejection, first-run initialization, no reseed of existing or empty databases, independent connections/restarts and transaction rollback. Check minimum seed counts, links/order, every required example, date-relative determinism and all 12 months of wins. Inject reset/write failure to prove no partial reset. Assert test configuration cannot fall back to the application database.

**Frontend unit and component tests — Vitest (`frontend/src/`).**

- Forms: required relationships in normal/contextual/pipeline creation, retained unlinked-deal edits, searchable pickers, field errors with preserved input, cents parsing, probability-reset preview and date-only formatting across timezones.
- Tables/details/dialogs: composed search/filter/sort/page state and URL restoration, scoped contextual defaults, supported delete confirmations/counts/cancel, absent contact deletion and useful not-found states.
- Activities/dashboard: captured-contact labels, editable activity versus system-event controls, follow-up completion/date changes, query invalidation, accessible chart summaries and empty/error/loading behavior.
- Pipeline: optimistic stage/date/probability/order and totals agree with backend fixtures; prevent overlapping moves; reconcile success and restore state with an accessible error on failure. Exercise keyboard/move-form controls, focus management and reduced-motion behavior. Verify date-dependent labels refresh at midnight and on focus.

**End-to-end tests — Playwright Test (`e2e/`, installed Google Chrome).**

| Proposed test file | Browser proof |
| --- | --- |
| `records.spec.ts` | Visit all lists/details; create an organization and unlinked contact, link later, search/sort/filter/page, edit and navigate related records. Check scoped creation, required deal links in tables and pipeline, supported delete/cancel copy and counts, absent contact delete controls, surviving contacts and editable/relinkable orphaned deals. |
| `pipeline.spec.ts` | Use real pointer dragging before/between/after cards, within/across columns and into an empty column; repeat with keyboard and move form. Verify exact order, six defaults, manual overrides, late labels, column/header totals and one event per transition. Inject a failed move to verify rollback and safe retry. |
| `dates.spec.ts` | Under controlled clocks/timezones, create closed deals, close as Won/Lost, edit historical actual dates, switch outcomes, reopen to each open stage and close again on a later day. Verify expected dates, late states and dashboard month placement. |
| `history.spec.ts` | Log/edit/delete notes, calls and emails; perform Alice-to-Bob reassignment, complete/reopen follow-ups and verify both contact histories plus the deal. Check stage events and dashboard deduplication. Delete a deal and verify its history/tasks disappear everywhere while direct contact history survives. |
| `dashboard.spec.ts` | Reconcile all figures and three visuals against known fixture values; create a win/follow-up, move/reopen/edit/delete deals and complete tasks. Verify resulting views without a hard refresh, including zero data and empty stages. |
| `persistence.spec.ts` | Save representative record/activity/date/order/probability changes, reload, stop both app processes and restart against the same isolated database. Recheck every saved value and captured history, ensure no automatic reseed, then explicitly reset and verify restored sample records. |
| `offline.spec.ts` | After setup, deny external traffic while permitting loopback before starting stopped processes. Visit every section, mutate records, reload/restart and reset using an isolated database. Assert fonts/icons/assets are local and no external runtime requests occur. |
| `accessibility.spec.ts` | Keyboard navigation, named row actions, dialog focus, pipeline alternatives, non-color status labels and readable chart equivalents. Check desktop layouts at 1280 × 800 and 1024 px width; collect console/page errors across browser tests. |

**Commands and completion evidence.** Root `npm test` must run Vitest, pytest and Playwright, fail on any failing suite and manage isolated browser-test app processes itself. Test harness checks must cover readiness failures, occupied ports, child-process cleanup, nonzero exits and explicit test database paths. Verify `npm run dev` and `npm run seed` offline on macOS, Linux and Windows after initial setup, including safe failure when the database cannot be written.

Finally, perform a salesperson-style session in real Chrome covering every section and action above. Inspect tables, detail pages, dialogs, loading/error/empty states, charts, late/overdue labels, focus and brand contrast by eye; ordinary text needs 4.5:1 and large text 3:1. Record screenshots, tested platforms, offline checks, console results and any limitations in `docs/STATUS.md`. Automated tests alone do not establish completion.
