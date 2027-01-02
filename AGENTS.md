# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- Read `docs/spec.md` first: it describes the whole product.
- Each change has a folder at `docs/changes/<branch name>/` containing its `intent.md` and `plan.md`. Read only the current change's folder; do not read other change folders.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: project standards
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

- Run `npm run check` for formatting, lint, type, secret and complete test checks. `npm run check:quick` runs the same checks without end-to-end tests.

- `npm test` must run all backend and frontend unit tests and all end-to-end tests, and exit with a nonzero status if any suite fails. Keep browser tests isolated from application data and manage their app processes automatically.
