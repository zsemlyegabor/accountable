# Dashboard and pipeline mockups

Three visual directions for the same Accountable MVP, following [the specification](../spec.md) and [brand skill](../../.agents/skills/brand/SKILL.md). Each direction has separate dashboard and pipeline pages. Every HTML is self-contained, including fonts, styles, script and font licenses: open it directly in a desktop browser, with no installation or server requirement. Keep paired HTML files together to use their dashboard/pipeline navigation links.

| Direction | Dashboard | Pipeline | Design |
| --- | --- | --- | --- |
| 01 · Studio | [HTML](01-studio-dashboard.html) · [Screenshot](01-studio-dashboard.png) | [HTML](01-studio-pipeline.html) · [Screenshot](01-studio-pipeline.png) | Balanced white panels, soft stage surfaces and familiar card hierarchy. |
| 02 · Ledger | [HTML](02-ledger-dashboard.html) · [Screenshot](02-ledger-dashboard.png) | [HTML](02-ledger-pipeline.html) · [Screenshot](02-ledger-pipeline.png) | Consolidated summary and chart surfaces, numbered navigation, full-width stage bars and compact deal cards. |
| 03 · Focus | [HTML](03-focus-dashboard.html) · [Screenshot](03-focus-dashboard.png) | [HTML](03-focus-pipeline.html) · [Screenshot](03-focus-pipeline.png) | Open summary figures, spacious charts, a white navigation selection and larger deal values. |

## Shared design and data

All six pages use the same fixture, anchored to 17 December 2026, so changes in appearance can be compared without changing the numbers. Open pipeline is USD 246,000; expected revenue is USD 112,400, including one manually edited 35% probability. December won revenue is USD 62,500 from two deals. All six stage totals and all 12 monthly chart points are calculated from the fixture's deals. Closed pipeline columns scroll independently to include historical records.

Instrument Sans and JetBrains Mono are embedded in each HTML with their SIL Open Font Licenses; source copies are in `assets/`. No remote fonts, image services, packages or runtime network requests are needed. Charts and icons are inline SVG; screenshots are actual browser captures, not generated images.

For changes, edit `mockups.css` and `mockups.js`, then run `node docs/mockups/build.cjs` from the repository root to regenerate the HTML files. This command uses only Node's built-in modules and the bundled source assets. Refresh the Playwright screenshots after visual changes.

## Prototype interactions

- Dashboard and Pipeline navigation works within each direction. The other three navigation items provide visual context only.
- Add deal opens a form requiring organization, main contact, value and expected close date. Column add actions preselect their stage.
- Card names open deal details. The six-dot move control opens an accessible stage/position selector; moves update values, probability, dates and ordering in memory. Pointer dragging is left for the application's chosen drag library.
- Follow-ups can be marked done; list expansion and accessible chart-data tables work.
- These are visual prototypes, not the implemented CRM. Changes are temporary and reset on reload; separate HTML pages start from the same fixture. There is no backend, durable storage, record editing/deletion or full activity workflow.

Screenshots are captured at a 1600 × 1160 desktop viewport, with full-page capture. The dashboard also stacks charts and supporting panels at narrower desktop widths; pipeline columns remain horizontally scrollable.

## Browser checks

All six pages were opened and captured with Playwright, with local fonts loaded. Layout checks at 1600, 1280 and 1024 px found no document overflow or clipped summary figures; the board scrolls horizontally at smaller widths. The shared interactions were exercised: navigation, chart-data expansion, task completion, required organization/contact validation, cent amounts, stage/probability updates, exact card positioning, closing and reopening. The browser console was checked for errors. These checks cover the mockups; they do not replace the MVP's implementation tests.
