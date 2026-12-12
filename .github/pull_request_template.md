## Issue

Closes #<!-- issue number -->

## What changed

<!-- One or two sentences. Scope must match the issue; note anything intentionally left out. -->

## Verification (Node 22 — `.nvmrc`)

- [ ] `npm run type-check`
- [ ] `npm run lint:check` — 0 errors
- [ ] `npm run test:run`
- [ ] `npm run build`

## Factory checklist

- [ ] One issue per PR; branch `fix/<issue#>-<slug>` off `dev`
- [ ] Tests added/adjusted for the changed behavior (tests-only PRs: objective is the coverage target in the issue)
- [ ] No check disabled or weakened to get green
- [ ] No secret values in code, comments, or logs
- [ ] Ledger line ready for `AGENTS.md` on merge (`#N fixed in <sha>`)
