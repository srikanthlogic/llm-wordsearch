# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.5.0] - 2026-12-20

First release of the WordKey reposition (the earlier `v1.0.0` tag from the
original LLM-Wordsearch prototype is kept for provenance; the release series
starts at `0.5.0` from here).

### Added
- Config-driven instances via `wordkey.config.json` (branding, modes, corpus) and a read-only serve mode that hides creation surfaces.
- Corpus tooling: schema validation, draft storage, LLM-assisted entry proposals, and the AuthorView propose/edit/validate/save/export flow plus a sample corpus with deterministic level derivation.
- Serve-mode domain-card home, learn-moment reveal, vocabulary browser, device-local progression and badge engine, trophy shelf, and stateless badge share links.
- Shared vocabulary artifacts (`vocab.md`, `vocab.json`, `llms.txt`, per-domain slices), generated at build time and on request.
- Hono self-host server with corpus overrides and request-time vocab artifacts, Docker image, PaaS deploy buttons, and a token-gated git-backed corpus publish flow (`/owner`).
- PWA manifest, service worker, update prompt and install UX.
- i18n key and placeholder parity tests across all 7 locales (en, hi, ta, bn, de, es, fr).

### Changed
- Product identity and copy rebranded to WordKey across UI, metadata, and docs.
- Community LLM proxy allowlist is derived from the configured model and exposes `/api/llm-proxy/allowed-models`.
- Build-time CSS via PostCSS (Tailwind CDN removed); header and auth checks held in lockstep across Vercel, Netlify, and self-host surfaces.

### Fixed
- Community generation model allowlist alignment, retired-model slug surfaced in errors, and model dropdown fallback when the allowlist is unreachable.
- Admin routes now fail closed and compare tokens in fixed time; unauthenticated `GET /api/admin/corpus` no longer discloses admin state.
- Rate limiting hardened (CORS anchored, localhost shortcut parsed, KV-backed limiter with documented fail-open); self-host server boot crash fixed.
- Accessibility and contrast fixes across overlays, chips, status bar, drawers, grid cell announcements, and decorative icons; keyboard play for the grid.
- History date bucketing, history cap, saved-games cap, localStorage node guards, i18n race/stale-while-revalidate, and the missing i18n keys across locales.
- Lint gate cleared to 0 errors; Node 22 pinned via `.nvmrc`.

## [1.0.0] - 2024-01-01

### Added
- Initial release of LLM-Wordsearch
- AI-powered word search puzzle generation
- Multi-language support (English, Spanish, French, German, Hindi, Bengali, Tamil)
- Dark mode with system theme support
- PDF export functionality
- Local storage for games and progress
- Shareable game links
- Responsive design for mobile and desktop
- Timer functionality
- Help documentation system

### Features
- React 19 with TypeScript
- Tailwind CSS styling
- Vite build system
- OpenAI-compatible AI integration
- Internationalization system
- GitHub Actions CI/CD pipeline

### Technical
- Modern ES modules architecture
- Component-based React structure
- Type-safe TypeScript implementation
- Efficient build process with Vite
- Automated testing and deployment