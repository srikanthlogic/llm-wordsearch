# WordKey Roadmap

**Refreshed:** 2026-12-12 · **Baseline:** `dev` @ `5e49dfa` (2026-10-25) · **Production:** `main` @ `6ff6a63` (2026-10-02, via PR #134)

Verified at refresh (Node 22, matching CI's Node 20 line — Node 25 produces false jsdom failures): `type-check` ✅, `test:run` ✅ 627/627, `build` ✅, `lint:check` ⚠️ 4 errors / 74 warnings (CI treats lint as non-blocking).

---

## Vision

**WordKey — your vocabulary, playable and loadable. The instance is the product.**

Each deployment is one owner's contextual vocabulary, served two ways from the same corpus:

- **Humans** play deterministic word-search puzzles derived from the owner's corpus and learn each term's contextual meaning on finding it. No accounts, no LLM, no API key — just play.
- **Agents** load `/vocab.md` (plus `.json`, `llms.txt`, per-domain slices) into their workload, in the same convention-space as `llms.txt` / `AGENTS.md`.

Serving is stateless and self-hostable (Docker, Vercel/Netlify one-click, or static). Authoring is LLM-assisted, on the owner's machine or behind the hidden `/owner` token gate; **Publish is git-backed** — commits `corpus/*.json` to the owner's repo, which auto-redeploys, keeping provenance and history. The Vercel app is the Playground/demo instance, not the product itself.

Full design rationale: [2026-09-27 v2-reposition spec](superpowers/specs/2026-09-27-v2-reposition-design.md) · Review ledger: [AGENTS.md](../AGENTS.md)

## Where we are

- v2-reposition **M1–M7 complete on `dev`** (modes/config, authoring, serve mode, gamification, agent artifacts, Docker + PaaS deploy kit + admin seeding, PWA, WordKey rebrand) and shipped to `main` via PR #134.
- The **2026-10-02 + 2026-10-03 fix batches** (30 commits, 123 files: E2E findings #136–#145 and the QA tester-fleet pass #156–#165) are merged to `dev` but **not yet released** — they sit in [PR #174](https://github.com/srikanthlogic/llm-wordsearch/pull/174) (`dev → main`).
- Consequences in production today: `/api/admin/corpus` still returns 500 (`FUNCTION_INVOCATION_FAILED`, issue #156 — the code fix is in the unreleased batch); the community model env likely pins a retired OpenRouter slug (#136); KV rate limiting reports `rateLimitConfigured:false`.
- Open issues: #156 (P1), #166 (coverage tail), #167 (low-severity backlog), #143 (serve-mode history). Open PRs: #174 (release), #14 (stale draft).

---

## TODO (loop order: release → security/bug → quality)

### P0 — Release & production repair

Tracked as a checklist on PR #174 and as atomic factory issues — execution order, pick rules, and human gates live in [FACTORY.md](FACTORY.md).

- [ ] Merge PR #174 `dev → main`; re-probe `GET /api/admin/corpus` in production (expect no more 500; fail-closed 404/401 when unconfigured)
- [ ] Set Vercel `COMMUNITY_MODEL_NAME` to a currently-live free OpenRouter model (the pinned `openai/gpt-oss-20b:free` was retired — see #136); confirm `API_KEY` is set; run one live community generation smoke test — [#187](https://github.com/srikanthlogic/llm-wordsearch/issues/187) (`needs-human`)
- [ ] KV rate limiting: either configure Vercel KV credentials and verify a live 429, or explicitly accept the in-memory fail-open and close the remainder of #62 as a documented manual step — [#188](https://github.com/srikanthlogic/llm-wordsearch/issues/188) (`needs-human`)
- [ ] Fix the 4 `lint:check` errors on `dev` (unused import in `test/hooks/useServiceWorkerUpdate.test.tsx`; `RequestInfo` no-undef ×2 in `test/services/corpusLoader.test.ts`) so the lint gate can become blocking — [#186](https://github.com/srikanthlogic/llm-wordsearch/issues/186) (agent-ready, includes `.nvmrc`)

### P1 — Finish the QA hardening tail

- [ ] #166 remainder: admin-mount tests across server / Vercel / Netlify (doubles as the #156 regression guard); `proposeCorpusEntries` tests; `progressionService` reset / 50-domain-cap / corrupt-JSON tests; `rateLimit` fail-open branches (KV PTTL reject, TTL re-arm failure). *(PWA-update-flow and corpusLoader degraded-path coverage already landed 2026-10-25.)*
- [ ] #167 security items: unauthenticated `GET /api/admin/corpus` discloses admin-enabled state + backend type (update the test that pins this); `constantTimeEqual` length leak + inaccurate comment
- [ ] Decide and implement #143: serve-mode game history is written but has no viewer. Recommendation: surface the existing HistoryPanel on the serve home; the alternative is gating history writes to non-serve modes

### P2 — Hygiene & polish

- [ ] Close milestone `v2` (26 closed / 0 open, still marked open); close stale draft PR #14
- [ ] Cut a fresh release tag when PR #174 merges (latest release is still `v1.0.0`, 2026-07-13)
- [ ] Add `.nvmrc` pinning Node 22 so local runs match CI and stop producing false failures
- [ ] Repo rename `llm-wordsearch → wordkey` (spec-scheduled; GitHub redirects keep old URLs working)
- [ ] #167 remainder: decorative-icon `aria-hidden` sweep, llm-proxy contract test batch, translation fixes pending native-speaker review (ta status-bar truncation + mistranslation, hi/bn looseness)

---

## Roadmap

### Now — "Ship what's built"

The P0 list. Exit criteria: production == `dev`; admin publish verified live; community generation verified live; KV decision recorded on #62.

### Next — "Harden"

P1 plus the rest of #167. Exit criteria: #166 coverage gaps closed; lint gate blocking; no known production defects; #143 decided and implemented.

### v2.1 — "Make instances more yours"

- [ ] Owner-custom badges defined in `wordkey.config.json` (spec Decision 5)
- [ ] Owner-ordered cross-domain learning path (`progression` extension)
- [ ] Serve-mode history UI (#143, if not already landed in "Next")
- [ ] Publish the Docker image to GHCR on release (spec Decision 3 — currently build-it-yourself)
- [ ] Repo rename to `wordkey` (if not already done under P2)

Exit criteria: a fresh owner can deploy, brand, and sequence their vocabulary without touching code.

### Later — only on demand

- Verifiable badge issuance (Open-Badges-style issuer keys) — needs infrastructure; badge share-links remain explicitly self-reported until then
- Personal `my-vocab.md` export (deferred from rev 1 of the spec)

**Explicitly out of scope** (would break the stateless, self-hostable promise): accounts, server-side profiles, leaderboards, cross-device sync.

---

## Decisions log

| Decision | Status |
|---|---|
| Brand = WordKey; instance is the product; serve mode read-only for visitors | Resolved (spec §13) |
| Git-backed admin seeding (vs KV/Blobs runtime storage) | Resolved — git-backed shipped (M5b) |
| Fixed badge catalog for v2 | Resolved — owner-custom badges deferred to v2.1 |
| GHCR image publishing on release | **Open** (spec Decision 3; recommend yes, do in v2.1) |
| Vercel app = Playground with author mode + community LLM | Resolved — shipped (M7) |
| KV credentials in production | **Open** — decide under P0 |
| Serve-mode history: surface vs stop writing (#143) | **Open** — recommend surface |
