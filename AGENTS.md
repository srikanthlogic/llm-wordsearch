# LLM-Wordsearch Knowledge Base

## Current State (2026-07-13)

**Status:** LIVE at https://llm-wordsearch.vercel.app

### What's Done
- **CI/CD Pipeline** — green across all 4 jobs: lint+type-check, test, security-audit, build
- **Workflows fixed:** ci.yml (YAML indentation, security-audit level, Bruno install w/ graceful fallback), cd.yml (graceful skip when VERCEL_TOKEN not set), release.yml (simplified, no npm token dependency)
- **Lint:** 0 errors (34 warnings — no-console, hook deps — non-blocking)
- **Deployment:** Vercel GitHub App auto-deploys on every push to main. Project: `llm-wordsearch.vercel.app`
- **CD workflow (2026-09-27):** Runs on main/dev/v2 pushes with a GitHub environment split: `production` for main, `staging` for dev/v2 (auto-created on first run; protection rules optional in repo Settings -> Environments). main → `vercel --prod` (production takeover); dev → preview deploy aliased to the stable staging URL `llm-wordsearch-staging.vercel.app`; v2 → plain preview. Requires repo secrets VERCEL_TOKEN / VERCEL_ORG_ID / VERCEL_PROJECT_ID — until they are set the deploy step skips gracefully and the Vercel GitHub App remains the actual deployer. Once secrets are added, disable the App's Git integration in Vercel project settings to avoid double deploys.

### Remaining
- **API_KEY env var** needs to be set in Vercel Dashboard for community LLM (OpenRouter) to work. Without it, users can still use "Bring Your Own LLM" in Settings.
- Set in Vercel: `API_KEY` = OpenRouter API key (`sk-or-v1-...`), `COMMUNITY_MODEL_NAME` = a model currently live on OpenRouter's free tier — verify at https://openrouter.ai/models?max_price=0 first (#136: the deployment allowlist pinned `openai/gpt-oss-20b:free`, which OpenRouter retired, so community generation 404s on production until the env is updated).

### Architecture
- React + Vite + TypeScript app, deployed on Vercel
- AI providers: Community (OpenRouter via `/api/llm-proxy` serverless fn) + BYOLLM (any OpenAI-compatible endpoint)
- Storage: localStorage for games/theme/lang; sessionStorage for API keys
- Test Console: Muted in tests to reduce noise

## Dev Branch — Loop Engineering Protocol (2026-09-05, post-v2 release)

Milestone v2 shipped: `v2` merged into `main` via PR #45 (merge commit 10e9852) and deployed. `dev` (branched from `main`) is now the integration branch; `main` = production. Vercel deploys `main` to production and every other ref to a preview.

### The Loop
1. `gh issue list -R srikanthlogic/llm-wordsearch --label v2 --state open` — pick the top issue (security first, then bug, then quality)
2. Branch off dev: `git checkout dev && git pull && git checkout -b fix/<issue#>-slug`
3. Implement + add/adjust tests for the changed behavior
4. Verify locally (all must pass):
   - `npm run type-check`
   - `npm run lint` (0 errors; warnings tracked separately)
   - `npm test`
   - `npm run build`
5. Commit referencing the issue number (`fix: ... (#N)`), push, PR into **dev**
6. After CI green on the PR → merge (squash, one sha per issue), close the issue, append the ledger line below
7. Repeat from 1. Periodically release: PR dev → main.

### Rules
- One issue per PR; atomic commits referencing #N.
- Never disable a failing check to get green; fix or explicitly scope it out in the issue.
- CI runs on push to main/dev/v2 and PRs targeting main/v2 (added 2026-08-26).
- Review ledger lives with this file: append one line per closed issue (`#N fixed in <sha>`).
- #16 fixed in af4c106
- #17 fixed in d868b08 (allowlist, merged via #31)
- #18 fixed in 17be9b8 (validation, merged via #32)
- #19 fixed in f8a0f46 (KV rate limit, merged via #33)
- #26 fixed in 54f6e4c (batched level generation, merged via #42)
- #27 fixed in a0b4aec (i18n hardening, merged via #43)
- #28 fixed in 3a1e9ba (toast+confirm dialog, merged via #44)
- #47 fixed in f2784c2 (history cap 100, PR #52)
- #49 fixed in f2784c2 (saved-games cap 50, PR #52)
- #48 fixed in 184e58e (deterministic filler, PR #53)
- #51 fixed in 494b997 (html lang sync, PR #54)
- #50 fixed in e55d434 (i18n race + no negative cache, PR #55)
Coverage pass (2026-08-28, pre-merge for #45): replaced fake llm-proxy tests with real module tests (api/llm-proxy 17% -> 96.67%), added tests for 5 untested views (views 38.3% -> 82.78%); overall 51.95% -> 70.9%. Commits 849ac9c, dba8dde, dac19e0.
PR #45 review pass (2026-09-04): prod deploy gated to main, FeedbackProvider at app root, shared-link game playable, provider-correct proxy headers, cleartext upstream rejection, fail-open KV rate limit, i18n English baseline, storage caps on load, harness/shell cleanup fixes, @vercel/kv -> @upstash/redis.
#56 fixed in a41b503 (allowed-models route + client alignment, PR #68)
#62 fixed in 3f20d98 (health rateLimitConfigured + KV env docs, PR #69); Vercel KV credential config + live 429 verification remain a documented manual step (see issue comment)
#57 fixed in 8fa7d14 (build-time Tailwind via PostCSS, CDN dropped, /env.js stub, CSP trimmed; headless-browser verified dark toggle + clean console, PR #70)
#58 fixed in 2949b8b (i18n stale-while-revalidate — spinner is first-load only, app stays mounted on locale switch, 4 new tests, PR #71)
#60 fixed in 6903388 (7 missing en.json keys in all locales, dead t()||fallbacks removed, CI key-existence test test/i18n-keys.test.ts, PR #72)
#61 fixed in 9875058 (clear-data/delete-game dialogs + shared-link toast routed through t(), 7 keys x 7 locales, PR #73)
#59 fixed in c75a7cd (calendar-day date bucketing + boundary tests, PR #74). All v2 merge blockers (#56-#62) closed 2026-09-04; v2 -> main PR opened.
E2E pass (2026-09-04, v2 preview da1a2eb): full GUI playthrough via headless Chromium; report + evidence in docs/e2e/2026-09-04-report.md. Found blocking generation failure (#56), CDN-CSS/dark-mode split-brain (#57), language-switch remount (#58), plus i18n/a11y/UX gaps (#59-#67). Tickets filed for all findings.

## Loop Queue (2026-09-04, after E2E pass)

Suggested loop order per the protocol (security -> bug -> quality, priority labels refine):
1. #62 (security/ops: KV creds — rate limit fail-open until configured)
2. #56 (P0 bug: community generation broken — allowlist vs model dropdown)
3. #57 (P1: build-time CSS, drop Tailwind CDN, dark-mode split-brain)
4. #58 (P1: language switch unmounts app)
5. #60 (P1: missing i18n keys + CI key check)
6. #61 (P2: hardcoded English dialogs)
7. #59 (P2: history Math.ceil date bug)
8. #63-#67 (ux/a11y enhancements, non-milestone)

Milestone `v2` closed 2026-09-05 (all of #56-#62 fixed via PRs #68-#74, shipped in #45).

## Loop Queue (2026-09-05, post-release — target `dev`)

Enhancement pass complete — all five landed on `dev`:
- #66 fixed in 3358544 (rejection flash, PR #77)
- #63 fixed in 1d94327 (victory screen + run summary, PR #78)
- #67 fixed in 5ddb843 (keyboard play for the grid, PR #80)
- #64 fixed in 77bcf11 (shared-game save-to-library, PR #82 — port of #76)
- #65 fixed in 3154031 (error diagnostics + persisted AI logs, PR #83 — port of #79)
- #91 fixed in 987f989 (history dates use explicit app locale, not ambient — unblocks local verification on non-en-US hosts, PR #92)
- #88 fixed in 7d7ecce (wordkey.config.json loading + normalization + InstanceConfigProvider, PR #93 — M1 of v2-reposition)
- #89 fixed in 1dca705 (config-driven title/meta + sidebar identity, PR #94 — M1)
- #90 fixed in a52ea10 (serve mode hides + guards creation, PR #95 — M1 complete)
- #96 fixed in bd685f7 (corpus schema validation + draft storage, PR #99 — M2)
- #97 fixed in a14638d (LLM-assisted entry proposals + geminiService DRY extraction, PR #100 — M2)
- #98 fixed in 2d39f8b (AuthorView: propose/edit/validate/save/export, PR #101 — M2 complete)
- #102 fixed in 2693223 (corpus loader + deterministic level derivation + sample corpus, PR #105 — M3)
- #103 fixed in 9f21a56 (serve-mode domain-card home with derived play, PR #106 — M3)
- #104 fixed in a9d4668 (learn-moment reveal + vocab browser, PR #107 — M3 complete)
- #108 fixed in de61867 (progression + badge engine, device-local, PR #111 — M3b)
- #109 fixed in f8a7dac (badge issuance wiring + progression resume + serve-home progress, PR #112 — M3b)
- #110 fixed in 1002671 (trophy shelf + stateless badge share-link, PR #113 — M3b complete)
- #114 fixed in 6286800 (shared artifact renderer: vocab.md/.json/llms.txt/per-domain, PR #116 — M4)
- #115 fixed in 3ffb29e (build-time artifact generation + agent docs section, PR #117 — M4 complete)
- #118 fixed in 07b9b48 (Hono self-host server: static + corpus override + request-time artifacts, PR #120 — M5)
- #119 fixed in d31f91b (Docker multi-stage image + CI docker-build job + DEPLOY.md, PR #121 — M5 complete)
- #122 fixed in 13fd4ff (token-gated corpus publish: git + local backends, fail-closed, PR #124 — M5b)
- #123 fixed in 77c7b24 (/owner route + AuthorView Publish + netlify.toml + deploy buttons, PR #125 — M5b complete)
- #126 fixed in 711af93 (PWA manifest + service worker + esm.sh removal + CSP worker-src lockstep, PR #128 — M6)
- #127 fixed in 6c1e5a0 (update prompt + install UX via beforeinstallprompt, PR #129 — M6 complete)
- #130 fixed in 8227216 (WordKey identity across touchpoints + og-image, PR #132 — M7)
- #131 fixed in 4c7991d (WordKey Playground config + release prep, PR #133 — M7 complete; v2-reposition M1–M7 all shipped on dev)

Post-release E2E pass (2026-10-02, docs/e2e/2026-10-02-report.md) — all findings fixed and merged to `dev`:
- #136 fixed in 25bf36e (retired-model slug surfaced in errors + model-rotation docs; deployment env change still required — see issue comment, PR #147)
- #137 fixed in 95dec1a (self-host server double-listen boot crash + boot smoke test, PR #146)
- #138 fixed in ca2ffc2 (localStorage probes guarded for Node, PR #150)
- #139 fixed in 9386816 (bg-ink fills use text-paper — dark-mode contrast, PR #148)
- #140 fixed in 6fe9cb5 (badgeTitle helper — toasts + locked shelf interpolate {{domain}}, PR #151)
- #141 fixed in 37c5aaa (closed Game Info drawer aria-hidden + inert, PR #153)
- #142 fixed in efbd198 (model dropdown falls back to saved model when allowlist unreachable, PR #152)
- #144 fixed in c4159bc (mobile status bar lifted above the tab bar, PR #149)
- #145 fixed in bee68b4 (Game Info drawer solid bg-sheet surface, PR #154)
- #143 left open (serve-mode history UI — enhancement, triage comment on issue)

QA tester-fleet pass (2026-10-03, docs/e2e/2026-10-03-report.md) — 7 testers, 46 independently-verified findings, gates green:
- #158 fixed in 570afcc (grid cells announce their letter; no orphan gridcell, PR #171)
- #160 fixed in 72fb340 (admin token verified before the publish rate limiter, PR #172)
- #161 fixed in 854d620 (CORS wildcard anchored + localhost shortcut parsed, PR #170)
- #162 fixed in f79361d (game.setupError ×6 + AI Logs heading + es "Modelo", PR #168)
- #165 fixed in 4659f05 (CI cross-locale key + placeholder parity suites, PR #169)
- #156 open P1 (prod /api/admin/corpus 500s — Edge crash predating the #138 guard; code half fixed, release tracked on the issue)
- #157 fixed in 8eb4fb8 (header lockstep across the three surfaces; self-host BYO-LLM unblocked, PR #177 by Srikanth) + parity guard in 7da522c (PR #180)
- #159 fixed in c54c34d (contrast round 2: overlays, chip icons, success fills, PR #178 by Srikanth)
- #164 fixed in 71546f6 (jspdf 4.2.1 bump, PR #176 by Srikanth)
- #163 fixed in 4135dac (structure + AI Log naming, PR #182) + 5a6387c (Feedback/StatusBar/AILogView names via t(), PR #184; ErrorBoundary intentionally English — rationale on issue)
- #166 partially fixed in a412352 (PWA update flow 0% → covered, PR #183) + 630eedb (corpusLoader degraded paths + rateLimit fail-open branches, PR #185); remaining: admin mounts (server/Vercel/Netlify), proposeCorpusEntries, progressionService

Next: v2 (WordKey) shipped to production via PR #134 (dev → main, 2026-10-02).
Suggested follow-ups, in loop order:
1. Release the 2026-10-02+03 fix batches: PR dev → main (also the likely fix
   for the #156 prod outage), then set the Vercel community model env per the
   #136 issue comment and verify generation live.
2. Finish #166's last three coverage items: admin mounts (server/Vercel/
   Netlify), proposeCorpusEntries, progressionService.
3. v2.1 candidates (spec §13): owner-custom badges, cross-domain learning
   path, verifiable badge issuance, Docker-native admin writes; #143
   (serve-mode history UI) also parked there.

Backlog-clearing factory pass (2026-12-12, queue in docs/FACTORY.md + docs/ROADMAP.md):
- #186 fixed in b19726b (lint errors cleared — gate now 0 errors, PR #196; .nvmrc landed in c438215)
- #189 fixed in ba91b0c (admin mount wiring tests ×3 surfaces, PR #197)
- #193 fixed in 7700ab3 (serve-mode history surfaced on ServeHome, PR #198) — closes #143
- #190 fixed in a1bee1f (proposeCorpusEntries + testAIConnection branches, PR #199)
- #191 fixed in 018a814 (resetProgress, 50-domain cap, corrupt storage, PR #200)
- #192 verified already-covered by #185 (rateLimit.ts 100% statements under coverage) — closed, no code
- #166 closed (all split items landed); milestone v2 closed (0 open)
- #167 partial: security-f6/f8 + api-f4/f5/f6 fixed in 77b6155 (PR #201); a11y-f10 + i18n-f3 fixed in 11ef6ed (PR #202); XFF item documented unreachable; translation-quality native review remains open on #167 (needs-human)
- PR #174 merged to main (merge 97b7e75): production redeployed and verified — /api/admin/corpus now 404 fail-closed instead of 500 (#156 closed); remaining operator steps tracked as #187 (live COMMUNITY_MODEL_NAME) and #188 (KV rate limiting), both needs-human with prep comments posted

Release v0.5.0 (2026-12-20, main a3f270d): release series restarted at 0.5.0 (PR #203 version bump + changelog, PR #204 dev→main); release.yml created GitHub release v0.5.0 (marked latest; older v1.0.0 prototype release kept), prod serving meta.version 0.5.0, CD + CI green.
