# SankatSetu — Testing & Verification Report

This document records the automated test strategy, executed suites, exact observed results, code coverage, all 15 required crisis-workflow scenarios, and honest known limitations for SankatSetu.

## Test Pyramid & Tooling

| Layer | Runner & Libraries | Scope | Command |
|---|---|---|---|
| Static Type Safety | TypeScript `5.9.3` (`tsc --noEmit`) | Strict schema, API contracts, React props, hook state | `npm run typecheck` |
| Static Linting | ESLint `9.39.0` (`eslint-config-next`) | React hooks rules, accessibility patterns, unused code | `npm run lint` |
| Unit & Security Logic | Vitest `5.1.2` | Streaming JSON bounds, proxy-header IP checks & bucket eviction, magic bytes, SVG rejection, prompt-injection XML escaping, Zod schemas, resource matcher, formatters | `npm test` |
| API Route Integration | Vitest + `vi.mock("@google/genai")` | `/api/analyze`, `/api/followup`, `/api/health`, size limits, 400/401/403/413/429/502/503 mapping | `npm test` |
| Component & Accessibility | React Testing Library `16.3.3` + `axe-core` `4.14.1` | Keyboard navigation, modal & lightbox focus traps, `<html lang>` sync, offline banner, double-submit lock, WCAG AA compliance | `npm test` |
| Production Build & Bundle Check | Next.js `16.5.1` (Turbopack) | SSR/client bundling, dynamic chunk splitting, verifying zero `@google/genai`/`zod` server leaks in client JS | `npm run build` |
| Browser End-to-End | Headless Google Chrome via CDP (`tests/e2e/verify-app.mjs`) + `axe-core` | Real browser desktop (`1440x980`), tablet (`768x1024`), mobile (`390x844`), WCAG 2.2 SC 2.5.8 target sizes, 6-view accessibility audit, rationale/authority/Hindi DOM checks, screenshots | `npm run test:e2e` |

## Latest Observed Test Suite & Coverage Results

Command executed:
```bash
npm run typecheck && npm run lint && npm run test:coverage && npm run build
```

- **TypeScript (`tsc --noEmit`)**: `0` errors
- **ESLint (`eslint .`)**: `0` errors, `0` warnings
- **Dependency Audit (`npm audit --omit=dev`)**: `0` vulnerabilities
- **Production Build (`next build`)**: Compiled cleanly in `674ms` (`/` dynamic, `/api/analyze`, `/api/followup`, `/api/health`, `/icon.svg`, `/_not-found`); client chunks contain `0` matches for `@google/genai`, `runMultimodalTriage`, or `zod`
- **Vitest (`vitest run --coverage`)**: **9 / 9 test files passed**, **59 / 59 tests passed**, `0` failed, `0` skipped (`1.29s`)

### Code Coverage Summary (v8)

| Scope / File | % Stmts | % Branch | % Funcs | % Lines |
|---|---:|---:|---:|---:|
| **All files** | **87.20%** | **73.51%** | **87.72%** | **88.96%** |
| `app/api/analyze/route.ts` | 94.73% | 75.00% | 100.00% | 94.11% |
| `app/api/followup/route.ts` | 90.90% | 100.00% | 100.00% | 90.00% |
| `app/api/health/route.ts` | 90.90% | 75.00% | 100.00% | 100.00% |
| `components/HeaderBar.tsx` | 100.00% | 100.00% | 100.00% | 100.00% |
| `components/TriageDossier.tsx` | 92.95% | 89.02% | 93.10% | 96.55% |
| `components/dossier/DossierOverviewTab.tsx` | 100.00% | 100.00% | 100.00% | 100.00% |
| `components/dossier/DossierEvidenceTab.tsx` | 85.71% | 83.33% | 85.71% | 85.71% |
| `components/dossier/DossierResourcesTab.tsx` | 100.00% | 87.50% | 100.00% | 100.00% |
| `components/dossier/DossierShareTab.tsx` | 94.73% | 62.50% | 90.00% | 94.44% |
| `components/dossier/DossierFollowupTab.tsx` | 89.36% | 68.00% | 88.88% | 93.33% |
| `components/dossier/DossierStateViews.tsx` | 88.88% | 50.00% | 100.00% | 100.00% |
| `components/MediaIntakePanel.tsx` | 85.33% | 66.66% | 89.47% | 88.23% |
| `components/intake/AttachmentList.tsx` / `ScenarioSelector.tsx` | 100.00% | 100.00% | 100.00% | 100.00% |
| `components/ApiKeyModal.tsx` | 87.87% | 68.18% | 75.00% | 90.32% |
| `components/WorkspaceShell.tsx` | 80.00% | 59.04% | 66.66% | 82.41% |
| `lib/errors.ts` / `lib/gemini-schemas.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `lib/i18n.ts` / `lib/types.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `lib/gemini-triage.ts` | 93.33% | 77.14% | 100.00% | 93.18% |
| `lib/rate-limit.ts` | 94.00% | 82.35% | 100.00% | 93.61% |
| `lib/resource-matcher.ts` | 87.75% | 89.36% | 100.00% | 93.18% |
| `lib/report-formatter.ts` | 88.63% | 73.33% | 100.00% | 88.63% |
| `lib/api-helpers.ts` | 83.96% | 58.51% | 92.85% | 84.69% |
| `lib/sample-scenarios.ts` | 90.00% | 90.00% | 100.00% | 100.00% |
| `lib/media-utils.ts` | 77.88% | 70.51% | 75.00% | 79.00% |

---

## Required 15-Scenario Test Matrix

| # | Scenario | Automated Test Cases & Files | Expected Result | Actual Observed Result | Status |
|---:|---|---|---|---|---|
| 1 | Empty form submission | `InteractiveFlows.test.tsx` (`disables empty form submission...`); `gemini-triage.test.ts` (`rejects completely empty requests with neither text nor attachments`) | Submit button disabled in UI when empty; `/api/analyze` rejects empty text + zero attachments with `400`. | UI button disabled after Reset; `AnalyzeRequestSchema` rejected empty request with validation error. | PASS |
| 2 | Invalid text input | `gemini-triage.test.ts` (`rejects oversized text input above 12,000 chars`, `escapes injected XML delimiter closing tags`, `returns 400 for malformed JSON body`); `api-helpers.test.ts` (`sanitizes filenames and removes control/BiDi override characters`) | Oversized text (>12,000 chars) and malformed JSON rejected (`400`); BiDi/control chars stripped; XML tags escaped. | Schema rejected oversized text; `POST /api/analyze` returned `400` on invalid JSON; delimiter spoofing escaped cleanly. | PASS |
| 3 | Valid emergency report | `routes.test.ts` (`POST /api/analyze transforms multimodal inputs into verified dossier`); `InteractiveFlows.test.tsx` (`submits live custom analysis via WorkspaceShell`); `report-formatter.test.ts`; `resource-matcher.test.ts` | Multimodal payload produces Zod-validated triage report enriched with strictly verified regional resources (`VERIFIED_RESOURCES`). | Valid dossier returned from API and rendered in `TriageDossier` with urgency basis, landmarks, actions, and verified contacts. | PASS |
| 4 | Invalid image upload | `InteractiveFlows.test.tsx` (`.txt` & `image/svg+xml` alert check); `media-utils.test.ts` (`enforces strict MIME allowlist (blocking SVG)`); `api-helpers.test.ts` & `routes.test.ts` (spoofed Base64 / binary signatures) | UI rejects non-allowlisted uploads (`.txt`, `.svg` XSS); server verifies binary magic bytes before calling Gemini. | Client rejected SVG & plain text cleanly with `role="alert"`; server returned `400 VALIDATION_ERROR` on spoofed magic bytes. | PASS |
| 5 | Oversized file upload | `media-utils.test.ts` (`encodes valid files and rejects SVG or files above 8 MB`); `routes.test.ts` (`413` Content-Length); `api-helpers.test.ts` (`enforces bounded JSON size via incremental streaming even without Content-Length`) | Client blocks files `> 8 MB`; server cancels chunked stream immediately if accumulated bytes exceed `maxBytes` and returns `413`. | Client threw >8 MB error; `parseBoundedJson` aborted multi-chunk stream early (`<= 3` pulls) with `413 PAYLOAD_TOO_LARGE`. | PASS |
| 6 | Supported image upload | `InteractiveFlows.test.tsx` (drag/drop, paste, Lightbox focus trap & Escape restore focus); `api-helpers.test.ts`; `routes.test.ts` | Valid JPEG/PNG/GIF/WebP accepted, previewed with accessible Lightbox focus management, and passed as `inlineData`. | Image attached, Lightbox moved focus to close button and restored focus to trigger on `Escape`, and server built valid image `inlineData`. | PASS |
| 7 | Audio upload and processing | `InteractiveFlows.test.tsx` (`records live voice via MediaRecorder and handles mic permission denial cleanly`); `gemini-triage.test.ts` (`accepts Hindi Devanagari text with audio/webm;codecs=opus...`, `strips codec suffixes`) | Browser mic recording captures audio chunks and exposes alert on denial; codec suffixes stripped before Gemini call; WAV/WebM/OGG/MP3/AAC headers verified. | Recorder workflow & denial handled cleanly; `audio/webm;codecs=opus` normalized to `audio/webm`. | PASS |
| 8 | API failure | `routes.test.ts` (401/403, 429, 404/400, 503 failover, `/api/followup` 400/401/403); `InteractiveFlows.test.tsx` (`handles server 502 error...`, `handles DossierFollowupTab error responses...`) | Upstream failures map to clean non-leaking HTTP codes with resilient fallback across `RESILIENT_FALLBACK_MODELS`; UI renders accessible alerts. | All upstream status codes mapped cleanly; 503 auto-fallback succeeded on backup model; UI displayed alerts safely. | PASS |
| 9 | Network disconnection | `InteractiveFlows.test.tsx` (offline mode + `TypeError("Failed to fetch")` in both `WorkspaceShell` and `DossierFollowupTab`) | `offline` banner and pre-flight check block requests while offline; `TypeError` catches render clean error banner instead of unhandled crash. | Offline banner displayed and network request skipped; simulated `Failed to fetch` rendered accessible `role="alert"`. | PASS |
| 10 | Missing location information | `resource-matcher.test.ts`; `report-formatter.test.ts`; `routes.test.ts` | Empty `locationText` never invents street addresses; matches verified national portals and flags address confirmation gap. | Scenario without address matched statutory verified portals (`112`, `1077`) and marked `needsAddressVerification: true`. | PASS |
| 11 | Hindi language input | `gemini-triage.test.ts`; `TriageAccessibility.test.tsx`; `InteractiveFlows.test.tsx` (`document.documentElement.lang = "hi"` & Devanagari labels); E2E `04-verified-resources-hindi.png` | Hindi text & voice accepted; UI switches `<html lang="hi">`, tabs, rationale, directory table, and briefs to Devanagari cleanly. | `<html lang>` synced to `"hi"`, all dossier labels and `Urgency basis` rendered natively in Hindi, `0` axe violations. | PASS |
| 12 | English language input | `report-formatter.test.ts`; `TriageAccessibility.test.tsx`; `InteractiveFlows.test.tsx`; E2E screenshots `01`–`03` | English situational input & bilingual scenarios render clear structured triage dossier, rationale, roles, and English dispatch brief. | English overview, evidence, verified resources, and shareable brief rendered with `0` accessibility violations. | PASS |
| 13 | Multiple simultaneous submissions | `InteractiveFlows.test.tsx` (`disables empty form submission... prevents duplicate simultaneous submissions`) | Synchronous `analyzeInFlightRef` mutex ignores concurrent clicks while analysis is active. | Rapid double-click on `Analyze incident` triggered `analyzeCalls === 1`. | PASS |
| 14 | Unexpected AI response | `routes.test.ts` (`POST /api/analyze maps unexpected AI output (malformed JSON / invalid schema / empty) to 502`) | Malformed JSON, empty response, or Zod schema mismatch from Gemini returns HTTP `502` without unhandled exception or key leak. | API returned clean `502 SCHEMA_VALIDATION_FAILED` / `EMPTY_RESPONSE`. | PASS |
| 15 | Mobile interface functionality | `tests/e2e/verify-app.mjs` (`390x844` mobile & `768x1024` tablet viewports, WCAG 2.2 SC 2.5.8 target sizes, `axe-core` audit, `05-mobile-responsive.png`) | Single-column stacking with zero horizontal overflow, interactive targets `>= 24x24 px`, zero console/network errors. | `tabletOverflow: false`, `mobileOverflow: false`, `undersizedTargets: []`, `consoleErrors: []`, `failedRequests: []`. | PASS |

---

## Headless Chrome E2E & Accessibility Verification

Executed against production Next.js server (`npx next start -p 3470`) via `node tests/e2e/verify-app.mjs --screenshots`:

| Verification Metric | Observed Output | Status |
|---|---|---|
| Initial Home Page HTTP Status & Latency | `200` (`568 ms`) | PASS |
| Interactive Checklist Progress Toggle | `completedUpdated: true` | PASS |
| Rationale & Landmarks Rendered (`Urgency basis:`) | `urgencyBasisRendered: true` | PASS |
| Authority Roles Rendered (`Authorities & roles to contact`) | `authorityRolesRendered: true` | PASS |
| Dynamic `<html lang="hi">` Sync on Hindi Toggle | `hindiHtmlLangSynced: true` | PASS |
| Modal Keyboard `Escape` Dismissal | `modalClosed: true` | PASS |
| Tablet Viewport Overflow (`768 x 1024`) | `tabletOverflow: false` | PASS |
| Mobile Viewport Overflow (`390 x 844`) | `mobileOverflow: false` | PASS |
| WCAG 2.2 SC 2.5.8 Touch/Pointer Target Size (`>= 24x24 px`) | `undersizedTargets: []` (`0` undersized controls) | PASS |
| `axe-core` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) across all 6 views (`overview`, `evidence`, `resources`, `report`, `followup`, `modal`) | `[]` (`0` violations across every view) | PASS |
| Browser Console Errors & `>=400` Network Responses | `consoleErrors: []`, `failedRequests: []` | PASS |

## Known Limitations

1. **Mocked Gemini SDK in Local Unit/CI Tests**: `routes.test.ts` and `InteractiveFlows.test.tsx` mock `@google/genai` and `fetch` offline so deterministic CI runs need no live API key. Live Gemini multimodal latency and accuracy are verified separately against the production deployment.
2. **Per-Instance In-Memory Rate Limiter**: `src/lib/rate-limit.ts` maintains sliding windows per serverless container instance rather than a globally replicated Redis/KV store.
3. **Browser-Only `<canvas>` & Stream Capture Coverage**: HTML5 `<canvas>` image compression inside `src/lib/media-utils.ts` and Web Audio visualizer loops execute natively in browsers rather than JSDOM, leaving some `media-utils.ts` (`59.61%` stmts) and `WorkspaceShell.tsx` (`68.42%` stmts) paths partially uncovered in headless unit runs.
4. **Curated Statutory Directory Scope**: `VERIFIED_RESOURCES` intentionally covers verified Indian, US, and global official helplines/portals with `requiresLocalLookup` links rather than scraping unverified municipal clinic databases.
