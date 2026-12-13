# SankatSetu — Testing & Verification Report

This document records the automated test strategy, executed suites, exact observed results, code coverage, all 15 required crisis-workflow scenarios, and honest known limitations for SankatSetu.

## Test Pyramid & Tooling

| Layer | Runner & Libraries | Scope | Command |
|---|---|---|---|
| Static Type Safety | TypeScript `5.9.3` (`tsc --noEmit`) | Strict schema, API contracts, React props, hook state | `npm run typecheck` |
| Static Linting | ESLint `9.39.0` (`eslint-config-next`) | React hooks rules, accessibility patterns, unused code | `npm run lint` |
| Unit & Security Logic | Vitest `5.1.2` | Security guards, magic bytes, rate limiting, Zod schemas, resource matcher, formatters, media utils | `npm test` |
| API Route Integration | Vitest + `vi.mock("@google/genai")` | `/api/analyze`, `/api/followup`, `/api/health`, size limits, 401/413/429/502/503 mapping | `npm test` |
| Component & Accessibility | React Testing Library `16.3.3` + `axe-core` `4.14.1` | Keyboard navigation, focus traps, offline banner, double-submit lock, WCAG AA compliance | `npm test` |
| Production Build | Next.js `16.5.1` (Turbopack) | SSR/client bundling, dynamic chunk splitting, route compilation | `npm run build` |
| Browser End-to-End | Headless Google Chrome via CDP (`tests/e2e/verify-app.mjs`) + `axe-core` | Real browser desktop (`1440x980`), tablet (`768x1024`), mobile (`390x844`), WCAG 2.2 SC 2.5.8 target sizes, 6-view accessibility audit, screenshot capture | `npm run test:e2e` |

## Latest Observed Test Suite & Coverage Results

Command executed:
```bash
npm run typecheck && npm run lint && npm run test:coverage && npm run build
```

- **TypeScript (`tsc --noEmit`)**: `0` errors
- **ESLint (`eslint .`)**: `0` errors, `0` warnings
- **Production Build (`next build`)**: Compiled cleanly in `870ms` (`/` dynamic, `/api/analyze`, `/api/followup`, `/api/health`, `/icon.svg`, `/_not-found`)
- **Vitest (`vitest run --coverage`)**: **9 / 9 test files passed**, **51 / 51 tests passed**, `0` failed, `0` skipped (`1.34s` coverage run; `1.01s` verbose run)

### Code Coverage Summary (v8)

| Scope / File | % Stmts | % Branch | % Funcs | % Lines |
|---|---:|---:|---:|---:|
| **All files** | **81.04%** | **67.73%** | **85.42%** | **82.83%** |
| `app/api/analyze/route.ts` | 96.77% | 83.33% | 100.00% | 96.55% |
| `app/api/followup/route.ts` | 80.95% | 50.00% | 100.00% | 85.00% |
| `app/api/health/route.ts` | 91.30% | 80.95% | 100.00% | 100.00% |
| `components/TriageDossier.tsx` | 92.06% | 75.67% | 92.59% | 98.03% |
| `components/dossier/DossierOverviewTab.tsx` | 100.00% | 100.00% | 100.00% | 100.00% |
| `components/dossier/DossierEvidenceTab.tsx` | 85.71% | 83.33% | 85.71% | 85.71% |
| `components/dossier/DossierResourcesTab.tsx` | 100.00% | 74.19% | 100.00% | 100.00% |
| `components/dossier/DossierShareTab.tsx` | 94.73% | 62.50% | 90.00% | 94.44% |
| `components/dossier/DossierFollowupTab.tsx` | 78.94% | 61.11% | 100.00% | 81.08% |
| `components/MediaIntakePanel.tsx` | 82.14% | 71.76% | 78.94% | 83.83% |
| `components/ApiKeyModal.tsx` | 85.96% | 73.33% | 81.81% | 88.67% |
| `components/HeaderBar.tsx` | 80.00% | 75.00% | 75.00% | 80.00% |
| `components/WorkspaceShell.tsx` | 65.83% | 48.27% | 63.63% | 68.42% |
| `lib/gemini-triage.ts` | 89.91% | 72.38% | 100.00% | 89.65% |
| `lib/resource-matcher.ts` | 87.75% | 89.36% | 100.00% | 93.18% |
| `lib/report-formatter.ts` | 88.63% | 75.60% | 100.00% | 88.63% |
| `lib/api-helpers.ts` | 78.66% | 54.16% | 92.85% | 79.71% |
| `lib/rate-limit.ts` | 78.12% | 68.00% | 80.00% | 80.00% |
| `lib/sample-scenarios.ts` | 90.00% | 90.00% | 100.00% | 100.00% |
| `lib/i18n.ts` / `lib/types.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `lib/media-utils.ts` | 53.08% | 42.55% | 60.00% | 53.24% |

*(Note: Canvas downscaling paths in `lib/media-utils.ts` execute only in a real browser environment rather than JSDOM.)*

---

## Required 15-Scenario Test Matrix

| # | Scenario | Automated Test Cases & Files | Expected Result | Actual Observed Result | Status |
|---:|---|---|---|---|---|
| 1 | Empty form submission | `InteractiveFlows.test.tsx` (`disables empty form submission...`); `gemini-triage.test.ts` (`rejects completely empty requests with neither text nor attachments`) | Submit button disabled in UI when empty; `/api/analyze` rejects empty text + zero attachments with `400`. | UI button disabled after Reset; `AnalyzeRequestSchema` rejected empty request with validation error. | PASS |
| 2 | Invalid text input | `gemini-triage.test.ts` (`rejects oversized text input above 12,000 chars`, `returns 400 for malformed JSON body`); `api-helpers.test.ts` (`sanitizes filenames and removes control/BiDi override characters from text`) | Oversized text (>12,000 chars) and malformed JSON rejected (`400`); control/BiDi characters and path characters stripped cleanly. | Schema rejected oversized text; `POST /api/analyze` returned `400` on invalid JSON; sanitizer stripped disallowed characters. | PASS |
| 3 | Valid emergency report | `routes.test.ts` (`POST /api/analyze transforms multimodal inputs into verified dossier`); `InteractiveFlows.test.tsx` (`submits live custom analysis via WorkspaceShell when server key is configured`); `report-formatter.test.ts`; `resource-matcher.test.ts` | Multimodal payload produces Zod-validated triage report enriched with strictly verified regional resources (`VERIFIED_RESOURCES`). | Valid dossier returned from API and rendered in `TriageDossier` heading, actions, and resource tabs. | PASS |
| 4 | Invalid image upload | `InteractiveFlows.test.tsx` (`handles file upload validation, drag-drop, attachment removal, and clipboard paste`); `api-helpers.test.ts` (`verifies binary magic bytes for supported image and audio formats and rejects spoofs`); `routes.test.ts` (`POST /api/analyze rejects malformed Base64 and spoofed binary magic bytes`) | UI rejects non-image/non-audio files (`application/pdf`); server rejects invalid Base64 or spoofed headers (e.g., ASCII text labeled `image/jpeg`). | Client surfaced validation alert; server rejected spoofed JPEG/Base64 payload before calling Gemini. | PASS |
| 5 | Oversized file upload | `media-utils.test.ts` (`encodes valid files and rejects files above 8 MB`); `routes.test.ts` (`POST /api/analyze returns 413 when content-length exceeds 16 MB`); `api-helpers.test.ts` (`enforces bounded JSON size even without Content-Length header`) | Client blocks files `> 8 MB`; server rejects requests `> 16 MB` with `413 Payload Too Large` even if `Content-Length` is omitted or spoofed. | Client threw >8 MB error; `POST /api/analyze` returned `413`; streaming reader aborted oversized chunked stream. | PASS |
| 6 | Supported image upload | `InteractiveFlows.test.tsx` (drag-and-drop PNG/JPG, clipboard paste, lightbox preview modal, and attachment removal); `api-helpers.test.ts`; `routes.test.ts` | Valid JPEG/PNG/GIF/WebP accepted, previewed cleanly (including lightbox dialog), validated by magic bytes, and passed as `inlineData`. | Image attached via drop/paste, lightbox inspected & closed cleanly, and server built valid image `inlineData` part. | PASS |
| 7 | Audio upload and processing | `InteractiveFlows.test.tsx` (`records live voice via MediaRecorder and handles mic permission denial cleanly`); `gemini-triage.test.ts` (`accepts Hindi Devanagari text with audio/webm;codecs=opus and image/jpeg`, `strips codec suffixes from audio MIME types`); `api-helpers.test.ts` | Browser mic recording captures audio chunks and exposes explicit alert on `NotAllowedError`; codec suffixes stripped before Gemini call; WAV/WebM/OGG/MP3/AAC headers verified. | Recorder workflow & denial handled; `audio/webm;codecs=opus` normalized to `audio/webm` cleanly. | PASS |
| 8 | API failure | `routes.test.ts` (`maps Gemini upstream 401/429/404 errors, handles 503 fallback, and validates /api/followup failures`, `POST /api/analyze enforces sliding-window rate limit (429)`); `InteractiveFlows.test.tsx` (`tests ApiKeyModal clear key, Tab focus trap, and failed verification message`) | Upstream errors (`401/403` -> `401`, `429` -> `429`, `404` -> `404`, `503` -> automatic fallback across `RESILIENT_FALLBACK_MODELS` then `503`), zero raw stack trace or API key leaks. | All upstream status codes mapped cleanly; 503 auto-fallback succeeded on backup model and returned clean error when all candidates failed. | PASS |
| 9 | Network disconnection | `InteractiveFlows.test.tsx` (`disables empty form submission, inspects image lightbox, prevents duplicate simultaneous submissions, and handles offline mode`) | `offline` browser event renders offline warning banner and aborts analyze attempt with accessible `role="alert"` before firing fetch. | Offline banner displayed and network request prevented (`analyzeCalls` remained `1`); restored cleanly on `online`. | PASS |
| 10 | Missing location information | `resource-matcher.test.ts` (`prioritizes 112, disaster control rooms...`, `matches highway 1033...`); `report-formatter.test.ts` (`SAMPLE_SCENARIOS & report formatters`); `routes.test.ts` | Empty or omitted `locationHint` never causes fabricated addresses; resources fall back to verified national/regional emergency portals and flag missing location in verification questions. | All scenarios without address matched statutory verified resources (`112`, `1077`, etc.) and marked location unconfirmed. | PASS |
| 11 | Hindi language input | `gemini-triage.test.ts` (`accepts Hindi Devanagari text...`); `TriageAccessibility.test.tsx` (`exposes pressed states on HeaderBar language switcher`); `report-formatter.test.ts` (Hindi & bilingual brief modes); E2E screenshot `04-verified-resources-hindi.png` | Hindi Devanagari text & audio accepted, UI switches to full Hindi labels with `aria-pressed`, and WhatsApp/Markdown briefs output Hindi/bilingual text. | Devanagari text/audio passed schema; Hindi switcher & Hindi resource view rendered cleanly (`0` axe violations). | PASS |
| 12 | English language input | `report-formatter.test.ts`; `TriageAccessibility.test.tsx`; `InteractiveFlows.test.tsx`; E2E screenshots `01`–`03` | English situational input & bilingual scenarios render clear structured triage dossier, actions, evidence, and English dispatch brief. | English overview, evidence, and shareable brief rendered with `0` accessibility violations. | PASS |
| 13 | Multiple simultaneous submissions | `InteractiveFlows.test.tsx` (`disables empty form submission, inspects image lightbox, prevents duplicate simultaneous submissions, and handles offline mode`) | Synchronous `analyzeInFlightRef` mutex ignores concurrent clicks while analysis is in flight. | Double-clicking `Analyze incident` triggered `analyzeCalls === 1` and ignored the duplicate request cleanly. | PASS |
| 14 | Unexpected AI response | `routes.test.ts` (`POST /api/analyze maps unexpected AI output (malformed JSON / invalid schema / empty) to 502`) | Malformed JSON, empty completion, or Zod schema mismatch from Gemini never crashes API or fabricates dossier; returns HTTP `502`. | API returned clean JSON `502` error without unhandled exceptions. | PASS |
| 15 | Mobile interface functionality | `tests/e2e/verify-app.mjs` (`390x844` mobile & `768x1024` tablet viewports, WCAG 2.2 SC 2.5.8 target sizes, `axe-core` audit, `05-mobile-responsive.png`) | Single-column responsive stacking with zero horizontal overflow (`scrollWidth <= innerWidth`), interactive tap targets `>= 24x24px`, and zero console errors. | `tabletOverflow: false`, `mobileOverflow: false`, `undersizedTargets: []`, `consoleErrors: []`, `failedRequests: []`. | PASS |

---

## Headless Chrome E2E & Accessibility Verification

Executed against production Next.js server (`npx next start -p 3470`) via `node tests/e2e/verify-app.mjs --screenshots`:

| Verification Metric | Observed Output | Status |
|---|---|---|
| Initial Home Page HTTP Status & Latency | `200` (`586 ms` startup readiness + fetch) | PASS |
| Interactive Checklist Progress Toggle | `completedUpdated: true` (`0/3 completed` -> `1/3 completed`) | PASS |
| Modal Keyboard Focus & `Escape` Dismissal | `modalClosed: true` | PASS |
| Tablet Viewport Overflow (`768 x 1024`) | `tabletOverflow: false` | PASS |
| Mobile Viewport Overflow (`390 x 844`) | `mobileOverflow: false` | PASS |
| WCAG 2.2 SC 2.5.8 Touch/Pointer Target Size (`>= 24x24 px`) | `undersizedTargets: []` (`0` undersized controls) | PASS |
| `axe-core` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) — Overview tab | `[]` (`0` violations) | PASS |
| `axe-core` — Evidence & gaps tab | `[]` (`0` violations) | PASS |
| `axe-core` — Verified resources tab | `[]` (`0` violations) | PASS |
| `axe-core` — Shareable brief tab | `[]` (`0` violations) | PASS |
| `axe-core` — Responder update tab | `[]` (`0` violations) | PASS |
| `axe-core` — Gemini API settings modal | `[]` (`0` violations) | PASS |
| Browser Console Errors & `>=400` Network Responses | `consoleErrors: []`, `failedRequests: []` | PASS |

## Known Limitations

1. **Mocked Gemini SDK in Local Unit/CI Tests**: `routes.test.ts` and `InteractiveFlows.test.tsx` mock `@google/genai` and browser `fetch` so deterministic CI verification runs cleanly without leaking or spending API quota. Live multimodal transcription/vision accuracy depends on runtime availability of `GEMINI_API_KEY` and upstream Gemini model capacity.
2. **In-Memory Sliding-Window Rate Limiter**: `src/lib/rate-limit.ts` uses an in-memory map per serverless instance; multi-region/multi-instance Vercel bursts do not share rate-limit counters without external shared storage (e.g., Redis/KV).
3. **Browser-Only Media APIs in JSDOM**: HTML5 `<canvas>` downscaling inside `src/lib/media-utils.ts` cannot run natively in JSDOM, leaving its image-compression helper branches covered only partially (`53.08%` stmts) by unit mocks, though exercised interactively in headless Chrome.
4. **Curated Static Emergency Directory**: `VERIFIED_RESOURCES` intentionally covers verified statutory Indian (`112`, `1077`, `108`, `1098`, `1033`, NDMA/Sachet, MyGov Missing Child, UMANG), US (`911`, `988`, FEMA, Red Cross), and global (`IFRC`) endpoints rather than querying unverified third-party hospital directories dynamically.
