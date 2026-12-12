# Software Factory Execution Protocol

**Set up:** 2026-12-12 · **Queue source of truth:** GitHub milestones + this file · **Roadmap:** [ROADMAP.md](ROADMAP.md)

This document turns the roadmap into an ordered, atomic, machine-pickable work queue. A factory loop (human or agent) executes issues from this queue; it does not improvise scope.

## Pick rule

1. Take the **lowest-numbered `factory:ready` issue in the earliest milestone** whose dependencies are complete.
2. **`needs-human` issues are never auto-executed.** The factory prepares everything preparable (exact commands, model choice, evidence template) and stops at the human step; a human performs it and posts the evidence comment that closes the issue.
3. `factory:queued` = in a milestone, sequenced later or blocked on a decision. Promote to `factory:ready` only when its turn comes.
4. One issue per PR. Docs-only changes and the ledger may land directly on `dev` (existing precedent); everything else goes through a PR into `dev`.

## Queue (2026-12-12)

**Status after the 2026-12-12 clearing pass:** steps 1 and 5–9 done and merged to `dev` (#186, #189–#193; #192 verified already-covered); step 2 done (PR #174 merged to `main`, prod verified); steps 3–4 remain as `needs-human` env/ops issues #187/#188 with prep comments; step 10 (#194 GHCR) awaits the owner's Decision 3; step 11 (#195 rename) still queued last in v2.1. Trackers #166/#143/#156 closed; #167 narrowed to the native-speaker translation review.

### Milestone: [Ship what's built (P0 release)](https://github.com/srikanthlogic/llm-wordsearch/milestone/3)

| # | Issue | Type | Blocked by | Label state |
|---|---|---|---|---|
| 1 | [#186 fix(lint): clear the 4 lint errors on dev](https://github.com/srikanthlogic/llm-wordsearch/issues/186) | agent | — | `factory:ready` |
| 2 | [PR #174 merge `dev → main` + re-probe prod admin route](https://github.com/srikanthlogic/llm-wordsearch/pull/174) (checklist in PR body) | human | CI green on #174 | `needs-human` |
| 3 | [#187 ops(P0): live `COMMUNITY_MODEL_NAME` + generation smoke test](https://github.com/srikanthlogic/llm-wordsearch/issues/187) | human | #2 | `needs-human` |
| 4 | [#188 ops(P0): KV rate limiting — configure or formally accept fail-open](https://github.com/srikanthlogic/llm-wordsearch/issues/188) | human | — (parallel with 2–3) | `needs-human` |
| — | [#156 P1 tracker: prod `/api/admin/corpus` 500](https://github.com/srikanthlogic/llm-wordsearch/issues/156) | human+agent | #2 (release), #189 (guard) | `needs-human` |

### Milestone: [Harden (QA tail)](https://github.com/srikanthlogic/llm-wordsearch/milestone/4)

| # | Issue | Type | Blocked by | Label state |
|---|---|---|---|---|
| 5 | [#189 test(admin): mount wiring on server/Vercel/Netlify](https://github.com/srikanthlogic/llm-wordsearch/issues/189) | agent | #2 | `factory:ready` |
| 6 | [#193 feat(serve): decide + implement serve-mode history (#143)](https://github.com/srikanthlogic/llm-wordsearch/issues/193) | decision → agent | decision comment | `factory:queued` |
| 7 | [#190 test(authoring): proposeCorpusEntries + testAIConnection](https://github.com/srikanthlogic/llm-wordsearch/issues/190) | agent | — | `factory:queued` |
| 8 | [#191 test(progression): resetProgress, cap eviction, corrupt JSON](https://github.com/srikanthlogic/llm-wordsearch/issues/191) | agent | — | `factory:queued` |
| 9 | [#192 test(proxy): rateLimit fail-open branches](https://github.com/srikanthlogic/llm-wordsearch/issues/192) | agent | — | `factory:queued` |
| — | [#166 parent tracker](https://github.com/srikanthlogic/llm-wordsearch/issues/166) — closes when #189–#192 land | tracker | #189–#192 | — |
| — | [#167 low-severity backlog](https://github.com/srikanthlogic/llm-wordsearch/issues/167) — sweep PRs per item, security items first | agent/human mix | — | — |
| — | [#143 original finding](https://github.com/srikanthlogic/llm-wordsearch/issues/143) — closes when #193 lands | tracker | #193 | `factory:queued` |

### Milestone: [v2.1 — Make instances more yours](https://github.com/srikanthlogic/llm-wordsearch/milestone/5)

| # | Issue | Type | Blocked by | Label state |
|---|---|---|---|---|
| 10 | [#194 release: publish Docker image to GHCR](https://github.com/srikanthlogic/llm-wordsearch/issues/194) | agent after owner Decision 3 = yes | owner confirm | `factory:queued` |
| 11 | [#195 chore: rename repo llm-wordsearch → wordkey](https://github.com/srikanthlogic/llm-wordsearch/issues/195) | human + agent sweep | last in v2.1 | `needs-human` |

Not yet issued (issue them only when the Harden milestone exits, with full acceptance criteria — never as vague placeholders): owner-custom badges, cross-domain learning path.

## Definition of ready

An issue is `factory:ready` only when its body contains: **Context · Scope · Out of scope · Acceptance criteria (checkboxes) · Likely files · Verification commands · Dependencies · Execution type** (agent / human). Missing any section → send back to grooming, do not start.

## Execution

```
git checkout dev && git pull
git checkout -b fix/<issue#>-<slug>
# implement only the issue scope; add/adjust tests for changed behavior
```

Gates — all must pass, Node **22** (`.nvmrc`; Node 25 produces false jsdom failures locally — CI is Node 20):

```bash
npm ci                  # first run only
npm run type-check
npm run lint:check      # 0 errors required (warnings tracked, non-blocking)
npm run test:run
npm run build
```

Rules:

- **Never disable a failing check to get green.** Fix it, or explicitly scope it out in the issue with a follow-up issue.
- Tests-only issues change no production behavior. Behavior issues ship tests with the change.
- No secret values in code, PRs, comments, or logs — ever. Env verification is presence + behavior only.
- Commit referencing the issue: `fix(scope): ... (#N)` / `test(scope): ... (#N)`; squash-merge into `dev`.
- On merge: append one ledger line to `AGENTS.md` (`#N fixed in <sha>`), tick the issue's acceptance criteria, close with evidence (gate output summary).

## Human gates (`needs-human`)

These are stops, not blocks to improvise around: merging PR #174 to `main`, Vercel env changes (#187), KV provisioning/decision (#188), repo rename (#195), GHCR Decision 3 confirmation (#194), #193's decision step. The factory's job on these is preparation + evidence template; the human executes and comments evidence.

## Labels

| Label | Meaning |
|---|---|
| `factory:ready` | Unblocked, atomic, full template — pickable now |
| `factory:queued` | In a milestone, sequenced later |
| `needs-human` | A human step is required; never auto-execute |
| `P0` / `P1` / `P2` | Loop priority (existing) |
| `ops` / `security` / `a11y` / `i18n` / `ux` / `tech-debt` / `enhancement` / `bug` | Type/area (existing) |
