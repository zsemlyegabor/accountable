# Accountable MVP specification

## Concerns

No unresolved concerns remain from this review. The decisions below are confirmed; other implementation details in this specification are design choices within the intent and technology constraints.

### Confirmed decisions

Confirmed during concern review: contacts cannot be deleted. This applies to every contact list and detail page and to the API. Organization deletion continues to keep its contacts and deals and clear their organization links. The explicit sample-data reset remains a whole-database operation, not a contact deletion feature.

Also confirmed: deleting a deal removes its notes, calls, emails, follow-ups and stage history, including their appearances in contact timelines and on the dashboard. Keep its organization and contacts, and explain these consequences in the deletion confirmation.

Every deal must have exactly one main contact. This is required on creation and cannot be cleared when editing; the UI, API and database must enforce it.

Creating a deal also requires an existing organization. If its organization is later deleted, retain the deal without that link and allow further editing or reassignment to another organization. This deletion exception does not permit creating a deal without an organization.

When a deal's main contact changes, earlier activities stay in the original contact's history. Newly logged activities appear under the new contact. All remain in the deal timeline until explicitly deleted. The captured-contact rule below is confirmed.

The stage probability defaults in section 3 are confirmed: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.

Closing an open deal as Won or Lost defaults its actual close date to today in the user's timezone, and the user may edit that date. Keep the expected close date separately. A deal created directly in a closed stage has the same editable default unless an actual date is supplied. Reopening either closed stage clears the actual date and keeps the original expected date; closing it again applies the editable default for that day. Switching directly between Won and Lost keeps the existing actual date, including a manually edited date, and it remains editable. These date rules are confirmed.

The dashboard pipeline chart is confirmed to show each stage's current total deal value. Historical conversion rates and cumulative stage throughput are outside this chart's scope.

Darker versions of the brand colors are confirmed as acceptable where needed for readable small text and labels, including darker button fills behind white labels. The brand skill and visual rules below reflect this decision; contrast remains an implementation check rather than an unresolved design concern.

Initial installation of tools and dependencies may need internet access. After installation, starting and using the app must work fully offline. Bundle fonts, icons and all other runtime assets locally; document setup separately from the single start command. This offline boundary is confirmed.

## 1. Purpose and scope

Accountable gives one salesperson a local sales CRM: companies, people, sales opportunities, customer history and follow-ups in one place. A useful daily session starts with the dashboard, finds a customer, records a conversation, updates a deal and leaves a clear next action.

This specification implements [intent.md](intent.md), follows [TECH_STACK.md](TECH_STACK.md), and uses the [brand skill](../.agents/skills/brand/SKILL.md) as the visual authority. The intent controls product scope; the stack controls technology. Decisions here fill implementation gaps without changing either.

The MVP has five navigation sections: Dashboard, Organizations, Contacts, Deals and Pipeline. It supports one person on one computer, in a laptop or desktop browser, in light mode. All business data lives in a local SQLite database.

Out of scope: authentication, accounts, shared data, audit attribution, remote deployment, phone layouts, dark mode, AI, integrations, additional currencies, reports outside the dashboard, tags, custom fields, editable stages, and data import/export. Future ERP and Supabase/Render work must not add screens or infrastructure to this release.

## 2. Functional requirements

| ID | Requirement |
| --- | --- |
| R1 | Initial installation may need internet access. After setup, start through `npm run dev`, land on a populated dashboard, and use every screen fully offline, including starting with no internet connection. |
| R2 | Create, search, sort, view and edit organizations, contacts and deals. Allow deletion of organizations and deals, with confirmation describing effects on linked records. Deal deletion also removes its activities, follow-ups and stage history from every view. Contacts cannot be deleted through the UI or API. |
| R3 | Save a contact without an organization; link it later. Filter contacts by Lead, Qualified or Customer. |
| R4 | Navigate linked records from their detail pages. Preserve contacts and deals when their organization is deleted. |
| R5 | Create deals in any stage, requiring an organization and main contact; track value, probability, expected close date and actual close date when closed. Reject creation without either relationship and reject clearing the main contact on edit. Deals retained after organization deletion remain editable without an organization. Highlight late open deals. |
| R6 | Move pipeline cards between stages or to any position within a stage. Persist their order and update stage, probability and monetary totals immediately. |
| R7 | Log, edit and delete notes, calls and emails on contacts or deals. Share each deal activity with its main contact when logged. Reassigning the deal leaves earlier activities with the original contact and shares new activities with the new contact; both remain in the deal timeline. |
| R8 | Give an activity a follow-up date, show incomplete follow-ups on the dashboard, and mark them done. |
| R9 | Automatically record every actual stage change in the deal timeline and dashboard's recent activity. |
| R10 | Show accurate monthly won revenue and counts, current pipeline value, expected revenue, current total deal value per stage, recent activity and follow-ups. |
| R11 | Retain every successful change across refreshes and restarts. `npm run seed` restores realistic sample data. |
| R12 | Follow the brand and pass automated checks plus an end-to-end human review in a real browser with no console errors. |

## 3. Data and business rules

### Records

Use stable opaque IDs. Mutable records have creation and update timestamps. Store timestamps in UTC and display them in the browser's local timezone. Expected close dates, actual close dates and follow-up dates are calendar dates (`YYYY-MM-DD`), without timezone conversion.

| Record | Fields and validation |
| --- | --- |
| Organization | Required nonblank name; optional website, industry and notes. Validate a supplied website as an HTTP or HTTPS URL. |
| Contact | Required nonblank name; optional email, phone, job title and organization ID; required status: Lead, Qualified or Customer, default Lead. Validate a supplied email; allow international phone formatting without requiring a country-specific pattern. |
| Deal | Required nonblank name, an existing main contact ID, an existing organization ID on creation, stage, nonnegative USD value, probability from 0 to 100 percent, and expected close date. Organization ID may be null after organization deletion. Actual close date is required for Won/Lost and absent for open stages. Internal position controls board order. |
| Activity | Type: Note, Call or Email; required nonblank description and occurrence timestamp, default now. Exactly one primary parent: a contact or a deal. A deal activity also captures its required main contact ID for timeline sharing; the API derives it from the deal. Optional follow-up date and a completion flag. |

Names are limited to 200 characters, descriptions/notes to 10,000, and other text fields to 2,000 or less. Apply consistent bounds and validation in the form and API; preserve submitted values when showing errors. Trim surrounding whitespace, allow duplicate names, and do not impose uniqueness on email addresses or websites.

Represent money as integer USD cents throughout persistence and API boundaries. Reject negative values, more than two fractional currency digits, and nonfinite numbers. Display currency explicitly, such as `USD 12,500.00`; compact chart labels may use `USD 12.5k`. Probability is an integer percentage.

### Relationships

- An organization has many contacts and deals. Each contact or deal has at most one organization.
- A new deal must be linked to an existing organization. An existing organization link may be replaced with another existing organization, but cannot be manually cleared. Organization deletion clears the link as already agreed; the retained deal stays editable without one and may be linked again later. A contact's own organization remains optional.
- A contact may be the main contact for many deals. Every deal has exactly one existing main contact; multiple deal contacts are outside the MVP. A deal may be reassigned to another existing contact, but its main contact cannot be cleared.
- Organization and contact selections on a deal are independent. Selecting a contact may prefill its organization if the deal's organization is empty; changing a contact's organization does not silently change existing deals.
- Show a selected contact's organization in the picker to help disambiguate names. Do not prohibit a contact and deal from having different organizations.
- A deal activity is one stored record appearing in both the deal and captured contact timelines, not two copies. Editing it or completing its follow-up updates both appearances and the dashboard.
- Capture the deal's current main contact when an activity is created. Later contact reassignment affects newly logged activities; existing captured contact links remain unchanged, including when editing an earlier activity. For example, a call logged while Alice is the main contact stays in Alice's history after reassignment to Bob. A call logged afterward appears in Bob's history. Both calls remain in the deal timeline; the earlier call is not copied into Bob's history.

### Stages, probabilities and dates

Stages are fixed and ordered. These default probabilities are confirmed in the intent:

| Stage | State | Default probability |
| --- | --- | --- |
| New | Open | 10% |
| Qualified | Open | 25% |
| Proposal | Open | 50% |
| Negotiation | Open | 75% |
| Won | Closed | 100% |
| Lost | Closed | 0% |

- A new deal defaults to New, USD 0.00 and the selected stage's probability. The user supplies an expected close date. Creating within a pipeline column preselects that column's stage.
- Creating a deal may include a manual probability. Every subsequent stage change resets probability to the destination stage default. If a form submission changes both stage and probability, the stage default takes precedence; the form explains this and shows the reset before saving. A later probability edit is retained until another stage change.
- Outcome is determined by stage, even when probability has been manually edited. Won revenue uses the full deal value, not its weighted value.
- Entering Won or Lost from an open stage sets actual close date to today in the user's timezone. Creating a closed deal does the same unless an actual date is supplied. The actual date is editable for historical entry.
- Switching directly between Won and Lost retains the recorded actual date, including a manually edited date. The date remains editable. This applies in both directions.
- Reopening a Won or Lost deal into any open stage clears actual close date and preserves its original expected close date. Re-closing defaults actual close date to today, with editing allowed.
- An open deal is late when its expected close date is before today. A deal due today is not late. Closed deals never have a late badge.
- Same-stage reordering does not change probability, dates or stage history. Ordinary record edits also leave stage-derived fields alone unless the stage changes.

### Activities, follow-ups and system events

Contact and deal timelines are newest first by occurrence time, with a stable ID tie-breaker. Each entry shows its type, date/time, description, relevant record links, follow-up state and edit/delete actions where applicable.

A follow-up belongs to its activity, rather than a separate task record. With a date and an incomplete flag, it appears once on the dashboard, even if its activity appears in two timelines. Marking it done removes it from the dashboard's incomplete list while retaining the timeline entry. The activity form can mark it incomplete again. Removing a follow-up date clears its completion flag; adding a new follow-up starts incomplete. Editing a date alone preserves its existing completion state.

Every change from one stage to another creates a system event containing the deal ID, previous stage, new stage and change timestamp. Example copy: `Moved from Proposal to Negotiation`. Create this in the same transaction as the stage change. These events appear in the deal timeline and dashboard recent activity, are not editable, and do not create follow-ups. They do not appear in contact timelines. Initial deal creation creates no stage-change event.

### Deletion

Contacts cannot be deleted. Do not provide a contact delete action in any table, detail page or menu, and do not expose a contact deletion API. Deleting an organization or deal must never delete a contact. The explicit sample-data reset still replaces the whole dataset, including contacts.

All supported delete actions open a confirmation naming the record and showing affected record counts. Cancel makes no changes. The final action is labelled `Delete organization`, `Delete deal` or `Delete activity`. Deletion is permanent; no trash or restore feature is required.

| Deleted record | Keep | Remove or clear |
| --- | --- | --- |
| Organization | Its contacts, deals, activities, tasks and deal history | Clear that organization ID on its contacts and deals. |
| Deal | Its organization, contacts and activities logged directly on those contacts | Delete the deal's notes, calls, emails, their follow-ups and its stage events. Shared appearances disappear from contact timelines; related dashboard activity and follow-ups disappear too. |
| Activity | Its parent records and unrelated history | Delete the activity and its follow-up from every view. |

Apply each deletion atomically. Surviving links must never point to a deleted ID. Records left without a company show `No organization` and remain editable. Organization deletion does not change a deal's required main contact.

### Totals and reporting dates

- **Open pipeline value:** sum of deal values in New, Qualified, Proposal and Negotiation.
- **Expected revenue:** for each open deal, multiply value in cents by probability / 100 and round to the nearest cent, half up; then sum those rounded contributions. Use the same rule for board, column and dashboard totals so they reconcile exactly.
- **Column value and expected revenue:** apply those value and weighted-value calculations to the deals in that column, including closed columns. The board header excludes Won and Lost and is explicitly labelled `Open pipeline` and `Expected revenue`.
- **Dashboard stage value:** sum the full values of deals currently in that stage, for all six stages including Won and Lost. Each deal contributes to exactly one stage; moving it transfers its value between the source and destination stages.
- **Won revenue in a month:** sum of the full values of deals currently in Won whose actual close date is in that calendar month.
- **Deals won in a month:** count those same deals. Include zero-value wins in the count.
- Show the last 12 calendar months including the current month, with zeroes for months without wins. All dashboard metrics use the full database, independent of list filters or pagination.
- Use one browser-supplied, validated IANA timezone for timestamp grouping and the definition of today. Recompute date-dependent labels at local midnight and when the app regains focus. Calendar-date fields retain their entered dates.
- Editing, deleting or reopening a won deal changes the relevant monthly totals. This is a view of current CRM records, not an immutable accounting ledger.

## 4. Experience and visual design

### Visual direction

A calm, precise sales workspace with strong typography, generous chart space and compact, readable business tables. The dashboard's main visual anchor is the revenue chart; navigation and supporting figures help the user decide what to do next. Avoid promotional headings, decorative imagery and gradients.

Use a persistent 216–232 px Midnight sidebar with the Accountable wordmark and five labelled navigation links. Its text uses Sea Mist; the active section has a clear Sea Green indicator and a text/state cue. The content area uses a light page background and white rounded surfaces. Start content with its page title, brief context if useful, and its primary action.

Design for 1280 × 800 and larger; verify usability at 1024 px width. Content may scroll vertically. At narrower desktop widths, place paired dashboard sections in one column and let the pipeline scroll horizontally without hiding stages. Do not build a phone-specific navigation or layout.

### Brand tokens

| Role | Token and use |
| --- | --- |
| Main font | Instrument Sans for headings, body, labels and controls. Body text about 14–16 px; page titles about 28–32 px. |
| Numeric font | JetBrains Mono for monetary figures, chart values, counts and identifiers; use tabular alignment. |
| Accent font | Instrument Serif only for an occasional short accent if useful; do not add taglines just to use it. |
| Primary | Sea Green `#06D6A0`, Midnight text: primary actions and selected emphasis. |
| Secondary | Marigold `#FFC145`, Midnight text. |
| Tertiary | Coral `#F78C6B`, Midnight text. |
| Information | Cerulean `#118AB2`; white foreground where contrast permits. |
| Alert | Raspberry `#EF476F`; white foreground where contrast permits. |
| Text | Midnight `#073B4C` on light surfaces; Sea Mist `#CDD8DB` on dark surfaces. |
| Surfaces | Page `#F0F4F5`; panels and cards white, with roughly 12–16 px corner radii and no outline. |

When several series or peer elements need colors, use Sea Green, Marigold, Coral, Cerulean and Raspberry in that order. For six pipeline stages, repeat Sea Green for Won with a check icon and use Raspberry for Lost with a loss icon; keep all stage names visible. Use muted tints for column backgrounds and saturated color sparingly. Never encode stage, lateness or completion by color alone.

Darken Sea Green or Marigold when used as small foreground text on a light surface. Darker versions of any brand color are allowed where needed for readable small text or labels; this includes darkening a button fill behind white text. Keep the color's character and use base brand colors for accents and chart fills. White on base Cerulean is approximately 3.96:1, and white on base Raspberry is approximately 3.62:1, so use darker fills for ordinary white labels or Midnight text on pale informational/error surfaces. Verify final combinations: at least 4.5:1 for ordinary text and 3:1 for large text. Provide visible focus and comfortable control sizes. No single-edge panel borders or rule across the top of the page; establish hierarchy with space, surface and typography. Ordinary table row separators may be subtle.

Bundle the font files and their licenses locally; do not fetch Google Fonts, icons or chart assets at runtime. Use concise business English: `Add contact`, `Log call`, `Follow-up date`, `Mark done`. Money always identifies USD.

Use brief, purposeful motion: card movement, a save-state transition, and chart updates around 150–200 ms. Honor reduced-motion preferences. Do not animate initial counters or delay access to content.

### Shared interaction patterns

- Use semantic headings, labelled inputs, proper table headers, keyboard-operable controls and visible focus. Associate field errors with their inputs. Focus the first invalid field after submission.
- Use a labelled dialog for create/edit forms. Restore focus to the trigger when it closes; Escape closes unless a save is pending. Warn before discarding unsaved edits. Allow page scrolling on long detail screens rather than nesting several scroll areas.
- Disable duplicate submissions while saving. On success, close the form, refresh affected views and show a short confirmation. On failure, retain the form and its data and show an actionable error.
- Show loading placeholders without moving the surrounding layout. Distinguish an empty dataset from no search results. Each empty state offers the relevant add action; a no-results state offers clear filters.
- A failed load shows `Try again`. A failed mutation leaves persisted data intact. Do not display success until the API confirms, except for reversible optimistic pipeline movement with explicit rollback.
- Confirmations explain consequences in plain language. For example: `Delete Northstar Studio? Its 3 contacts and 2 deals will be kept without an organization.`

### Dashboard — `/`

The landing page starts with `Dashboard` and the date. Arrange the content in this reading order:

1. A restrained row of four figures: open pipeline value, expected revenue, won revenue this month and deals won this month. Each has a clear label and its reporting period.
2. A large **Won revenue** line chart spanning roughly two-thirds of the row and a **Deals won** bar chart alongside it. Both show the same last 12 months. Show month/year labels, readable axes, exact tooltip values and textual summaries accessible without a pointer.
3. A wide **Current value by stage** horizontal funnel-style bar visual with six labelled stage rows, deal counts and USD totals. Bar lengths represent current values, not conversion rates. An empty or zero-value stage still has a visible label and value. Provide a text/table equivalent for chart data.
4. **Follow-ups** and **Recent activity** side by side, stacking at narrower desktop widths. Follow-ups show the earliest incomplete items first, grouped as Overdue, Today and Upcoming. Show the related contact/deal, description, due date and `Mark done`; expand within this panel to see all incomplete follow-ups. Recent activity shows the latest ten manual activities and stage events with record links, type and timestamp. Use occurrence time for manual activities and transition time for stage events, without counting shared activities twice.

The charts remain meaningful with no data, one data point or very large values. Do not invent percentage trends or comparison figures. Clicking a related record opens its detail page. Completing a task updates its timeline state as well as this panel.

### Lists and record details

Every table, including linked-record tables, has a search box, sortable data-column headings, an add action and edit row actions. Organization and deal tables also have delete row actions; contact tables never do. Action columns are not sortable. Search, sorting, filters and pagination compose; searching considers the whole matching dataset. Use 25 rows per page with visible result count and previous/next controls. Sort empty values last, use a stable ID tie-breaker and show the current sort direction. Preserve query state in the URL when returning from a record.

Search is case-insensitive substring matching across the fields listed below. A record name is a standard keyboard-focusable link to its detail page. Row actions have accessible names that identify the record.

| Section | Table columns | Search fields | Default order |
| --- | --- | --- | --- |
| Organizations — `/organizations` | Name, website, industry, contact count, deal count, actions | Name, website, industry | Name ascending |
| Contacts — `/contacts` | Name, email, phone, job title, organization, status, actions | Name, email, phone, job title, organization name | Name ascending |
| Deals — `/deals` | Name, organization, main contact, stage, value, probability, close date, actions | Name, organization name, main contact name | Displayed close date ascending |

Contacts have an `All statuses` filter plus Lead, Qualified and Customer. No separate Leads section is needed. On the deals table, the close-date cell displays expected date for open deals and actual date for closed deals, labelled accordingly; sorting uses that displayed date. A late open deal has a visible `Late` label and date emphasis, without relying on color.

Detail routes are `/organizations/:id`, `/contacts/:id` and `/deals/:id`. Each includes a back link to its list, the record name, an edit action, readable field labels and links to related records. Organization and deal details also include a delete action; contact details do not. Unknown or deleted records show a useful not-found state with a link back.

- **Organization detail:** website, industry, notes, a contacts table and a deals table, scoped to this organization. Contextual add actions prefill the organization.
- **Contact detail:** contact details, status, optional organization link, a deals table for which this is the current main contact, and its activity timeline. Contextual `Add deal` preselects the contact and its organization if present. Log Note/Call/Email actions are prominent. The timeline includes activities logged directly here and deal activities captured for this contact, identifying the deal on shared entries.
- **Deal detail:** value, stage, probability, organization link (or `No organization` after organization deletion), required main contact link, expected date, actual date if closed, late state and the activity/stage-event timeline. Include stage editing and Log Note/Call/Email actions. Timeline activities identify their captured contact.

Forms use the same fields and validation wherever opened. Organization/contact pickers search existing records. A contact's organization selection may be empty. New deals require both an organization and main contact, including when adding from a pipeline column; missing choices show `Choose an organization` or `Choose a main contact` and prevent saving. The main contact cannot be cleared on an existing deal, nor can a present organization link be manually cleared. A deal left without an organization by deletion can still be edited and optionally linked to another organization. If required organizations or contacts do not exist, explain which record must be created first through its normal add action. No duplicate-management workflow or nested creation wizard is required.

### Pipeline — `/pipeline`

Show open pipeline value and expected revenue above a six-column board in fixed stage order. Each column has its name, deal count, value, expected revenue and `Add deal`. Closed column totals are labelled so they are not mistaken for the open header totals.

Cards show deal name, main contact, organization when available, USD value, probability and the relevant close date. Late open cards have a text badge and a Raspberry accent icon. Clicking the name opens the deal; a separate drag handle avoids conflict with links and text selection.

- Drop before or after any card, at either end of a column, or into an empty column. Show a precise insertion marker and preserve the chosen position after reload and restart.
- Provide keyboard dragging through the drag library, with announcements of column and position. Also offer a `Move deal` action for choosing stage and position using ordinary controls.
- During a move, optimistically update the card, probability, dates, source/destination totals and board totals using the same rules as the server. Prevent another move until the request resolves. Confirm success by reconciling with authoritative API state.
- On failure, restore the previous board and totals, announce the failure and allow retry. Do not leave a phantom stage event or partially saved ordering.
- New deals append to the selected column. Stage changes made from a form append to the destination column. A same-column drag changes only position. A stage-changing drag creates exactly one event.
- Mutations invalidate affected lists, details, timelines and dashboard data. The next view must show the saved result without a hard refresh.

## 5. Technical design

### Structure and runtime

Follow the prescribed stack: React, TypeScript and Vite in `frontend/`; Python 3.12 and FastAPI in `backend/`; root `pyproject.toml` and `uv.lock`; SQLAlchemy Core with SQLite and no raw SQL. Use Node.js 26, with 24 or later supported as specified in the stack document. Root `package.json` owns the npm scripts and declares the frontend workspace.

Choose mature libraries for tables, charts and drag-and-drop during implementation. Use their sorting, accessibility, responsive sizing and keyboard capabilities rather than rebuilding those mechanisms. Use one shared API/query layer so successful mutations refresh all affected views. Keep calculation and date rules in explicit, testable modules and verify frontend previews against backend results.

FastAPI owns validation, relationship rules, stage transitions, ordering and dashboard aggregation. React owns presentation, form state and temporary optimistic previews. No browser storage is the source of truth for business records.

Use one configured SQLite file outside source files, with the path documented in STATUS. Initialize schema and sample records only when the database is new. An existing database with no records must stay empty. Ignore the runtime database in Git. A schema-version check must fail clearly on unsupported versions rather than silently destroying or recreating a database; a production migration system is not required for this first schema.

Bind services to loopback. Use a relative `/api` path and Vite's development proxy to FastAPI so the browser has one application origin. Do not require hosted services, API keys, external CDNs or telemetry. Keep ports configurable and report occupied ports clearly. The local-only app has no authentication and must not be exposed as a network service by default.

### API outline

All routes below have the `/api` prefix and exchange JSON, except successful deletes which return no body. IDs and dates are validated, related IDs must exist, and sort/filter fields are allowlisted.

| Endpoint | Responsibility |
| --- | --- |
| `GET /health` | Readiness for development orchestration and tests. |
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Organization CRUD. |
| `GET/POST /contacts`, `GET/PATCH /contacts/{id}` | Contact creation, reading and editing; status and organization filters. No contact deletion endpoint. |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Deal CRUD; organization and main-contact filters; stage changes use the shared transition service. |
| `POST /activities`, `GET/PATCH/DELETE /activities/{id}` | Activity creation, edits and follow-up completion. Primary parent and captured contact are established on creation; edit content, dates and completion without reparenting. |
| `GET /contacts/{id}/timeline`, `GET /deals/{id}/timeline` | Ordered timeline entries; deal timelines combine manual activities and stage events. Support pagination. |
| `GET /pipeline` | All six columns, ordered cards, per-column totals and open-board totals. |
| `POST /deals/{id}/position` | Destination stage plus `before_deal_id` (null means append); atomically move/reorder the deal and return authoritative board state. |
| `GET /dashboard` | The four figures, monthly series, current stage values, recent activity and incomplete follow-ups, evaluated with the user's timezone and today. |

Deal creation requires a valid main contact ID. On update, an omitted main contact field preserves the existing link; an explicit null, blank or nonexistent ID returns 422 without changing the deal. Reassignment must select another existing contact.

Deal creation also requires a valid organization ID; missing, null, blank or nonexistent IDs return 422. On update, omitting the organization preserves its current value. Reject manually clearing a present organization link, but allow a deal already unlinked by organization deletion to remain unlinked while editing other fields. A supplied replacement must identify an existing organization.

List endpoints accept `q`, `sort`, `direction`, `page` and `page_size`, plus relevant relationship/status filters. Return `items`, `total`, `page` and `page_size`. Sort keys are documented API names, not database expressions. Timeline responses have stable event IDs and an entry type so the UI distinguishes editable activities from system entries.

Date-sensitive mutations and dashboard requests carry a validated timezone. The API computes today from the current instant and that timezone; it does not trust a client-supplied arbitrary current date. Tests inject a fixed clock.

Use 201 for creates, 200 for reads/updates, 204 for deletes, 404 for absent records, 422 for invalid input and 409 for conflicting or stale move targets. Return consistent errors with a code, readable message and optional field errors. Unexpected errors return a safe message; details belong in local server logs.

`DELETE /contacts/{id}` is unsupported and returns 405 without changing any data.

### Persistence and atomic changes

The schema has organizations, contacts, deals, activities and an internal deal-stage-events table. The deal's main contact ID is a non-null foreign key to contacts. Its organization foreign key is nullable to support organization deletion; the creation service enforces the required organization link for new deals. Follow-ups remain activity fields. Index relationship IDs, stage/order, occurrence timestamps and follow-up due dates as needed by these queries. This is a single-user database; no multiuser permissions or attribution columns are needed.

Use database transactions for record changes and deletion consequences. A stage-changing operation commits the stage, probability, close date, board position and system event together. Reordering updates the affected columns in one transaction using integer positions; order ties always have a stable ID fallback. Validate that a supplied insertion anchor belongs to the destination stage and is not the moving card. Resequence affected columns consistently after insertion or deletion.

All entry points use the same services, including form stage edits and drag moves. Failed requests must leave no partial writes. Enable and verify referential integrity; do not rely on UI behavior to protect linked data. Serialize pipeline moves and reconcile state after a failure so retries do not duplicate stage events.

### Commands and setup

Initial setup may download tools, packages and font assets. Once installed, the commands that start the app and reset sample data must use local dependencies without downloads or online update checks. All runtime fonts, icons and other assets are served locally. Document any internet requirement as part of setup, not normal startup or use.

- `npm run dev`: start backend and frontend together, wait for readiness, print the local URL and stop both on exit. Use platform-independent process orchestration, not shell-specific syntax. A restart opens the same data.
- `npm test`: run Vitest, pytest and Playwright Test; exit unsuccessfully if any suite fails. Browser tests start and stop their own app processes with isolated ports/data and installed Google Chrome, without requiring the normal app to be running.
- `npm run seed`: explicitly reset the configured application database to sample records. State in the documentation that this removes local edits. Perform the reset atomically and fail clearly if the database cannot be safely written.

Document prerequisite tools, initial dependency installation, these commands, the URL, the database location, offline expectations and common startup errors in `docs/STATUS.md`. Leave the course's `README.md` unchanged. The frontend and backend must both use an explicit separate database path under tests; tests must never fall back to the user's application database.

### Sample data

Provide a deterministic fixture with at least 12 organizations, 24 contacts, 36 deals and 60 activities. Use realistic fictional names, industries, contact details, values and descriptions rather than repeated placeholders.

Include all contact statuses; contacts without an organization; every deal stage; at least one won deal in each of the last 12 months; historical losses; expected closes in future months; several late open deals; a manual probability override; shared deal activities; completed follow-ups; and incomplete follow-ups that are overdue, due today and in the future. Include stage events so timelines demonstrate automatic history. Give all records consistent links and board positions; every seeded deal must reference an existing organization and main contact.

Anchor sample dates relative to the seeding date so overdue and upcoming examples remain useful. Resetting on the same date produces the same fixture. Seeding must not depend on network access or run automatically against an existing database.

## 6. Verification and completion

Tests verify business behavior, rather than snapshots of implementation details. Use fixture dates and an injected clock so midnight and month boundaries are reproducible. Automated tests use their own temporary SQLite files and never reset user data.

| Area | Required verification |
| --- | --- |
| Record management (R2–R5, R11) | Backend creation, reading, editing, validation, search/filter/sort/pagination and supported deletion policies; browser add/edit flows, organization/deal deletion, contextual creation and navigation. Verify no contact delete controls exist, contact DELETE requests return 405 without data changes, and organization/deal deletion preserves contacts. Contacts may omit an organization. Reject deal creation without an organization or main contact, reject manually clearing existing links, and allow reassignment. After organization deletion, the deal remains editable with no organization, keeps its main contact, and can be linked to a different organization. Check table and pipeline creation forms, API validation and persistence after refresh and a full app restart. |
| Pipeline and dates (R5–R6, R9) | Every stage transition using the six confirmed probability defaults, manual probability preservation/reset, close/reopen rules, today versus overdue, and Won/Lost totals. Verify that closing as either Won or Lost defaults the actual date to today in the user's timezone, permits a manual date edit, preserves the expected date and persists the edit. Check closed-stage creation with default and supplied actual dates. Reopen Won and Lost deals into each open stage: actual date clears, original expected date remains, and a past expected date makes the reopened deal late. Closing again on a later day uses that day's editable actual date. Verify these results after refresh and restart. Browser moves into an empty column, before/between/after cards, across stages and within a stage; refresh to verify exact order. Verify one event per change, no event on reorder, and rollback on failure. |
| History and follow-ups (R7–R9) | Shared activity identity, edits/deletes reflected in both timelines, task completion and reopening, and automatic stage entries. Log a call with Alice as main contact, reassign to Bob, and log another call: Alice retains only the first, Bob sees only the second, and the deal shows both. Editing the first call must not move it to Bob. Verify this after refresh and restart. Shared activities appear only once in dashboard lists. Deleting a deal removes its activities, follow-ups and stage events from all timelines and dashboard lists while preserving its contacts and their directly logged activities. |
| Dashboard (R10) | Exact cents arithmetic, rounded expected values, zero months, actual-date month grouping, reopened/deleted wins, and date boundaries. Each of the six chart stage totals matches the deals currently in that stage, including empty stages; moving a deal removes its value from the source and adds it to the destination exactly once. A win updates charts and figures; a new follow-up appears and completion removes it. |
| UI behavior and brand (R12) | Vitest for meaningful form/error/date and interaction behavior; keyboard access, focus, reduced motion and accessible chart summaries. Visually inspect all five sections, detail pages, dialogs, loading/error/empty states, and late/overdue labels at desktop sizes. |
| Local operation (R1, R11) | Fresh initialization, no reseed on ordinary startup, atomic reset and cross-platform command behavior. After setup, disconnect internet access before starting the stopped app; verify startup, every section, record changes, reload, restart and sample reset all work, with assets served locally and no external runtime requests. Automated suites do not touch the live database. |

Completion requires all of the following:

1. `npm test` passes, including Playwright Test using installed Google Chrome and isolated data.
2. A salesperson-style browser session visits every section, creates an organization and an unlinked contact, links them, creates and moves a deal, records an activity and follow-up, marks it done, edits records, deletes only supported record types with all confirmation policies checked, verifies contacts have no delete action, and verifies dashboard changes.
3. Exact card order, probability, activity history and edits survive a refresh and process restart. The explicit reset command restores the sample data.
4. Every screen is inspected by eye against the brand, chart totals reconcile with the underlying records, and the browser console has no errors.
5. Offline use and the documented start/reset commands have been checked. `docs/STATUS.md` records what is complete, how to run it and any remaining limitations; this specification alone does not mean the application is implemented.
