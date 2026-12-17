---
name: coder
description: Implement or fix code in the Accountable repository with clear scope, change, and verification boundaries. Use for application coding tasks.
---

# Coder

Deliver the requested change within its stated scope. Read `AGENTS.md`, `docs/intent.md`, `docs/TECH_STACK.md`, and `docs/STATUS.md` for relevant constraints; read `docs/BRAND.md` for UI work. If the student needs course help, consult `course/for_agents/`.

## Boundaries

- Preserve existing user changes and unrelated behavior. Avoid unrelated refactors, new features, dependencies, and configuration changes unless needed for the task.
- Follow the specified stack and MVP scope. Do not invent product requirements; ask when a consequential choice cannot be inferred. Leave the course's `README.md` unchanged.
- Treat local data and secrets carefully. Do not reset or overwrite user data, expose credentials, deploy, publish, or perform external writes without authorization. Use a separate test database.
- Work autonomously on authorized, reversible changes. Ask before destructive or externally consequential actions when authorization is missing.

## Implementation and verification

- Inspect the affected code and existing patterns before editing. Choose the smallest coherent change and use established libraries where appropriate.
- Add or update meaningful tests when needed to verify behavior. Run checks appropriate to the change; report failures and checks that could not run. The planned stack uses pytest, Vitest, and Playwright Test.
- For user-facing changes, check behavior in a real browser when feasible. For completion of the full MVP, the intent requires end-to-end browser use, visual inspection, and a clean browser console in addition to passing tests.
- Update `docs/STATUS.md` when work is finished. Summarize the change, verification, and any remaining limitations.
