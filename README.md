# SankatSetu (संकटसेतु) — Multimodal Crisis Triage & Verified Resource Bridge

**SankatSetu** is a Gemini-powered, bilingual (Hindi & English) emergency triage application that converts messy, unstructured real-world reports—text messages, forwarded WhatsApp screenshots, street photographs, and voice recordings—into structured situational dossiers, step-by-step action checklists, shareable dispatch briefs, and verified emergency/NGO resource connections.

Designed around a strict **anti-hallucination safety architecture**, SankatSetu never asks an LLM to guess emergency phone numbers or shelter addresses, and explicitly separates **direct observations from submitted media** from **AI-inferred risks requiring human verification**.

---

## Core Capabilities

1. **Multimodal Smart Intake (`Text + Photos + Screenshots + Live Voice`)**
   - Accepts free-form descriptions in **English**, **Devanagari Hindi**, or **Hinglish (Romanized Hindi)**.
   - Drag-and-drop, browse, or paste (`Ctrl+V` / `Cmd+V`) up to 4 photographs or messaging screenshots per incident.
   - Built-in **live browser voice recorder** (`MediaRecorder` + Web Audio `AnalyserNode` real-time waveform meter) plus `.wav`, `.mp3`, `.webm`, `.ogg`, and `.m4a` audio uploads.

2. **Meaningful Gemini API Integration (`@google/genai`)**
   - **`POST /api/analyze`**: Single-pass multimodal inference via `GoogleGenAI.models.generateContent` (`gemini-3.1-flash-lite` default with resilient multi-model fallback across `gemini-3.5-flash-lite` and `gemini-4-hydrogen`, plus configurable selection of `gemini-3.8-flash` / `gemini-4-neon`) passing mixed text, inline image bytes, and inline audio bytes together with strict OpenAPI `responseSchema` + `Zod` validation.
   - **Native Audio Transcription & OCR**: Transcribes spoken Hindi/English voice memos verbatim with translations, and extracts text and physical hazards from forwarded chat screenshots and street photos while stating what *cannot* be confirmed from the image alone.
   - **`POST /api/followup`**: Live responder follow-up coach that updates urgency, immediate action steps, and dispatcher call scripts as ground conditions evolve.
   - **`POST /api/health`**: Non-persistent key verification against `ai.models.list()`.

3. **Zero-Fabrication Resource Connection**
   - Gemini outputs structured service tags (`flood_rescue`, `child_protection`, `medical_ambulance`, `highway_accident`, `food_relief`, `missing_person`, etc.) rather than free-text phone numbers.
   - A deterministic matching engine (`src/lib/resource-matcher.ts`) scores and ranks contacts strictly from `src/data/verified-resources.ts`, a curated directory of verified statutory helplines, official government portals, and established relief NGOs across **India (`112`, `108`, `1070`, `1077`, `1078`, `1098`, `1033`, `101`, `100`, `181`, `1967`, `14416`, `14567`, `NDRF`, `Khoya-Paya`, `Indian Red Cross`, `Goonj`, `Akshaya Patra`, `SEEDS India`, `Sphere India`)**, **United States (`911`, `211`, `988`, `NCMEC`, `FEMA / Red Cross`)**, and **Global** fallback (`ICRC`).

4. **Action Planner & Dual-Script Dispatcher Scripts**
   - Interactive **0–15 min Immediate Safety Checklist**, **15–60 min Coordination Plan**, and **Do Not Do** hazard guardrails.
   - Copyable **112 / 911 Call Script** generated in both **English** and **Devanagari Hindi** so bystanders under stress can relay critical facts quickly.

5. **Shareable Smart Reports**
   - One-click **WhatsApp / SMS Plain-Text Dispatch** (English, Hindi, or Bilingual), **Markdown Incident Report**, **JSON Export**, and **Print / Save PDF** stylesheet.

---

## Architecture

```
Unstructured Inputs (Text / Photos / Screenshots / Voice Audio)
        │
        ▼
Next.js App Router UI (Bilingual EN / हिन्दी, Warm Field-Dispatch Design)
        │  POST /api/analyze
        ▼
Gemini Multimodal Triage Engine (@google/genai + responseSchema + Zod)
  ├─ Verbatim Audio Transcript & Translation
  ├─ Visual Hazard & Screenshot OCR Observations
  ├─ Observed Facts vs. AI-Inferred Risks (with verification questions)
  ├─ Missing Information Gaps & Location Verification Flag
  ├─ Immediate / Coordination / Do-Not-Do Action Plan
  └─ Structured Resource Tags + Bilingual Call Script
        │
        ▼
Deterministic Resource Matcher (src/lib/resource-matcher.ts)
        │  matches strictly against VERIFIED_RESOURCES
        ▼
Actionable Triage Dossier + Verified Contacts + Shareable Exports
```

---

## Screenshots

### 1. Flooded School Street — Multimodal Triage & Immediate Checklist
![SankatSetu Flood Triage Overview](docs/screenshots/01-flood-triage-overview.png)

### 2. Provenance Separation — Observed Evidence vs. AI-Inferred Risks
![Observed Evidence vs AI-Inferred Risks](docs/screenshots/02-evidence-and-gaps.png)

### 3. Bilingual Hindi Interface — Voice Memo & Verified Statutory Helplines
![Hindi UI and Verified Resources](docs/screenshots/04-verified-resources-hindi.png)

### 4. Shareable Dispatch Brief (WhatsApp / SMS, Markdown, JSON, PDF)
![Shareable Incident Brief](docs/screenshots/03-shareable-brief.png)

### 5. Mobile-Responsive Field Intake
![Mobile Responsive View](docs/screenshots/05-mobile-responsive.png)

---

## Getting Started

### Prerequisites

- Node.js `>= 22` (tested with Node `v26.13.1`)
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### Installation & Local Development

```bash
git clone https://github.com/Ritik-Kumar-21/sankat-setu.git
cd sankat-setu
npm install
cp .env.example .env.local
```

Add your Gemini API key to `.env.local`:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.1-flash-lite
```

> **Note:** You can also start the app without `.env.local` to explore all 4 built-in multimodal sample scenarios in **Reference Preview Mode**, or supply an in-session key securely through the **Gemini API** settings modal in the header.

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Built-In Sample Scenarios

- **Flooded street near school** (`Photo + Text`): Real monsoon street photo + *"Children are stuck near the school, roads are blocked and water levels are rising."*
- **Hindi voice report: road collision** (`Hindi Audio .wav + Text`): Spoken Hindi road-accident audio memo + NH-44 bypass context.
- **Chat screenshot: water & food shortage** (`PNG Screenshot + Hinglish`): Forwarded ward coordination group chat screenshot reporting 35 stranded families.
- **Bilingual alert: missing 7-year-old** (`Hindi + English Text`): Urgent mixed-script missing child report routed to `112`, `1098`, and `Khoya-Paya / TrackChild`.

---

## Security, Accessibility & Engineering Rigor

- **Security Hardening**:
  - Strict HTTP security headers configured in `next.config.ts` (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `X-DNS-Prefetch-Control: off`, `Cache-Control: no-store` on `/api/*`, and `Permissions-Policy` scoped to `microphone=(self)`).
  - Same-origin browser `Origin` verification (`assertSameOriginIfPresent` -> `403`), filename sanitization (`sanitizeFilename`), bounded JSON body parsing (`parseBoundedJson` rejecting payloads above `16 MB` before parsing with `413`), Base64 regex validation, `45s` `AbortSignal.timeout` on Gemini upstream calls, and sanitized `tel:` URIs (`sanitizeTelHref`).
  - Sliding-window in-memory rate limiting (`src/lib/rate-limit.ts`) returning standard `429` + `Retry-After` headers across `/api/analyze`, `/api/followup`, and `POST /api/health`.
- **Accessibility (WCAG 2.1 AA — Verified 0 `axe-core` Violations)**:
  - Color palette verified for >= 4.5:1 text contrast (`--text-muted: #5f574d`) across all warm surfaces and semantic urgency badges.
  - Full WAI-ARIA `tablist` / `tab` / `tabpanel` pattern with `ArrowLeft` / `ArrowRight` / `Home` / `End` keyboard navigation, `role="checkbox"` action items, `Escape`-dismissible modal with `Tab` focus trap and focus restoration, `aria-live="polite"` status announcements, skip-to-content link, and `prefers-reduced-motion` support.
- **Efficiency**:
  - Client-side canvas downscaling (`optimizeImageBlob` in `src/lib/media-utils.ts`) compresses large smartphone photos (>1.8 MB) before Base64 transfer, `AbortController` cancels stale requests on reset/resubmit, immutable sample media caching headers, and `useMemo` avoids recomputing report exports on checklist toggles.

## Verification & Quality Checks

```bash
npm run typecheck      # Strict TypeScript check (tsc --noEmit)
npm run lint           # ESLint (eslint-config-next/core-web-vitals + typescript)
npm run test:coverage  # Vitest unit, mocked API route, rate-limit, and DOM accessibility tests
npm run build          # Production Next.js build
```

---

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── analyze/route.ts       # Multimodal Gemini triage endpoint
│   │   ├── followup/route.ts      # Live responder coaching update endpoint
│   │   └── health/route.ts        # Key status & Gemini model verification
│   ├── globals.css                # Warm dispatch palette & print styles
│   ├── layout.tsx                 # Fonts (IBM Plex Sans, Mono, Noto Devanagari)
│   └── page.tsx                   # Server entry hydrating workspace state
├── components/
│   ├── ApiKeyModal.tsx            # Session key & Gemini model settings dialog
│   ├── HeaderBar.tsx              # Region directory, EN/हिन्दी toggle, status
│   ├── MediaIntakePanel.tsx       # Text, paste/drop images, live mic recorder
│   ├── TriageDossier.tsx          # 5-tab dossier, checklists, exports, follow-up
│   └── WorkspaceShell.tsx         # Client orchestration & region re-matching
├── data/
│   └── verified-resources.ts      # Citation-backed verified helplines & NGOs
└── lib/
    ├── __tests__/                 # Vitest suites (schemas, matcher, formatters)
    ├── gemini-triage.ts           # @google/genai integration & OpenAPI schema
    ├── i18n.ts                    # Typed English & Devanagari Hindi UI strings
    ├── media-utils.ts             # Client file/blob encoding helpers
    ├── report-formatter.ts        # WhatsApp/SMS & Markdown report generators
    ├── resource-matcher.ts        # Deterministic verified resource scoring engine
    ├── sample-scenarios.ts        # 4 multimodal sample cases + preview outputs
    └── types.ts                   # Zod schemas & shared TypeScript contracts
```

---

## Safety Disclaimer

SankatSetu is an AI-assisted triage and coordination bridge, not a substitute for official emergency dispatch. Always treat AI-inferred hazards as unconfirmed until verified on site, and call local statutory emergency numbers (`112` in India, `911` in the US, or your national emergency number) immediately in life-threatening situations.
