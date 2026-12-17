Implementation has not yet started. The repository has a Codex configuration for the Playwright MCP server and a project-level `coder` skill.

The repository also includes a project-level `frontend-skill` based on OpenAI's frontend design guidance.

The intent interview clarified three behaviors, now recorded in `docs/intent.md` and its success criteria: contacts can be saved without an organization; deleting an organization keeps its contacts and deals and removes their organization link; activities logged on a deal also appear in the timeline of its main contact when logged.

`docs/spec.md` now defines the MVP requirements, screen and interaction design following the brand, data and API design, business rules, sample data, and completion checks. All concerns raised in the specification review are resolved, and its opening section records the confirmed decisions. Application implementation has not started.

Concern review confirmed that contacts cannot be deleted. `docs/intent.md` and `docs/spec.md` now apply this rule to requirements, table/detail actions, the API and verification checks. Organization and deal deletion must preserve contacts. The explicit sample-data reset remains available.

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

`docs/plan.md` now records the MVP implementation plan in four sections: Files that change, Order of work, Risks and Proof. Seven phases cover local foundations, persistence and seed data, record management, activity history, pipeline ordering, dashboard and final acceptance. Proof lists planned pytest, Vitest and Playwright coverage plus offline, restart, cross-platform and visual checks. This was documentation-only work; no application code was written or application tests run. Implementation remains outstanding.
