# Manzilo — Complete Setup & Architecture Guide

## 1. What This Project Is

Manzilo is a multi-agent rental assistant. Customers describe what they want in plain language; the system searches live property listings, contacts listers automatically, and relays replies over WhatsApp. Listers see a dashboard with market pricing, competitor intelligence, and inquiry performance.

**Two user surfaces:**
- **Customer** — single chat screen, real-time listing cards, automated outreach
- **Lister/Admin** — dashboard with market fit, competitor watch, inquiry log

---

## 2. Architecture Layers (Bottom to Top)

```
┌──────────────────────────────────────────────────────────┐
│ Layer 7 — Harness: System Prompts + User Prompts          │
├──────────────────────────────────────────────────────────┤
│ Layer 6 — Observability + Eval (agent_logs table)         │
├──────────────────────────────────────────────────────────┤
│ Layer 5 — MCP + A2A (internal JSON envelope protocol)     │
├──────────────────────────────────────────────────────────┤
│ Layer 4 — Guardrails (injection detection, schema check)  │
├──────────────────────────────────────────────────────────┤
│ Layer 3 — RBAC + OAuth (Supabase Auth, demo bypass)       │
├──────────────────────────────────────────────────────────┤
│ Layer 2 — Cache + Router (Supabase cache, model router)   │
├──────────────────────────────────────────────────────────┤
│ Layer 1 — RAG (pgvector on Supabase, Gemini embeddings)   │
├──────────────────────────────────────────────────────────┤
│ Layer 0 — Tools (Olostep: Search/Scrape/Monitors/Map)     │
└──────────────────────────────────────────────────────────┘
```

Each layer is in its own module and can be tested independently.

---

## 3. Tech Stack

| Component | Choice | Why |
|---|---|---|
| Backend | Node.js + Express | Fast to wire, familiar JS ecosystem |
| Frontend | Next.js 15 (App Router) + TypeScript + Tailwind | Server components, clean routing |
| Database | Supabase (Postgres + pgvector) | One platform for relational data, vector search, auth, and cache |
| LLM | Gemini 2.0 Flash | Free tier, no card required, low latency |
| Web data | Olostep (Search, Scrape, Monitors, Map) | The required hackathon API — powers Sourcing and Market Intel |
| WhatsApp relay | Whapi.Cloud | Simple REST API for WhatsApp |
| Auth | Supabase Auth (Google OAuth for listers) | Built-in, no extra service |

---

## 4. Prerequisites

- **Node.js 20+**: `node --version`
- **npm 10+**: `npm --version`
- **A Supabase project**: free at [supabase.com](https://supabase.com)
- **A Gemini API key**: free at [aistudio.google.com](https://aistudio.google.com) (no card required)
- **An Olostep API key**: from [olostep.com/dashboard](https://www.olostep.com/dashboard)
- **A Whapi.Cloud token** *(optional for demo)*: from [whapi.cloud](https://whapi.cloud)

---

## 5. Database Setup

### Step 1: Run Migration 001 (Core Schema)

In your Supabase project → SQL Editor, paste and run:

```
backend/migrations/001_initial_schema.sql
```

This creates: `listers`, `listings`, `inquiries`, `messages`, `market_intel_cache` — plus seeds the demo lister and 6 demo listings.

### Step 2: Run Migration 002 (RAG + Cache + Logs)

Paste and run:

```
backend/migrations/002_rag_cache_logs.sql
```

This creates: `knowledge_chunks` (pgvector), `cache`, `agent_logs` — plus the `search_knowledge_chunks` RPC function.

### Step 3: Run Migration 003 (Graana Datasheet Seed — Agencies, Listings & Market Intel)

Paste and run:

```
backend/migrations/003_graana_datasheet_seed.sql
```

This extends the schema and idempotently populates the database from [`assets/datasheets/`](../../assets/datasheets/):
- Creates the `agencies` table and extends `listings` with datasheet fields (`external_row_id`, `agency_name`, `purpose`, `property_type`, `price_display`, `bathrooms`, `size_display`, `added_text`, `data_status`).
- Seeds **18 real Lahore real-estate agencies** from `graana_agency_coverage.csv` into both `listers` and `agencies` (preserving profile buy/rent counts and coverage notes).
- Seeds **145 extracted property cards** (83 sale + 62 rent) from `graana_visible_listing_cards.csv` into `listings` (`price` normalized to numeric PKR, `size_sqft` converted using `1 Kanal = 4,500 sq ft` and `1 Marla = 225 sq ft`, `area` normalized for Lahore localities).
- Populates `market_intel_cache` across **12 rental market areas** (median, min, max PKR/month, competitor cards JSONB, and area summaries computed from the 62 rental cards).

### Step 4: Note your credentials

From Supabase → Project Settings → API:
- **Project URL** → `SUPABASE_URL`
- **anon public key** → `SUPABASE_ANON_KEY`
- **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY`

---

## 6. Backend Setup

```bash
cd backend
cp .env.example .env
# Fill in .env (see Section 7)
npm install
npm start
```

The server starts on `http://localhost:4000`. Check with:

```bash
curl http://localhost:4000/health
```

Expected response:
```json
{ "status": "ok", "demo_mode": "true" }
```

### Seed Demo Data (Optional Additional JS Seed)

If you also want to re-seed the demo lister's own sample listings via Node after running migrations `001`–`003`:

```bash
npm run seed
```

This inserts the demo lister, 6 sample listings, and demo market intel cache for DHA Phase 6 and Gulberg III. Note that Migration `003_graana_datasheet_seed.sql` already populates the 18 Graana agencies, 145 property cards, and 12 rental market intel areas directly in SQL.

---

## 7. Environment Variables Reference

Fill these in `backend/.env`:

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | From [aistudio.google.com](https://aistudio.google.com) |
| `OLOSTEP_API_KEY` | Yes | From [olostep.com/dashboard](https://www.olostep.com/dashboard) |
| `SUPABASE_URL` | Yes | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server-side only) |
| `WHAPI_CLOUD_API_TOKEN` | No | Whapi.Cloud token (for real WhatsApp relay) |
| `WHAPI_CLOUD_CHANNEL_ID` | No | Whapi.Cloud channel ID |
| `PORT` | No | Default: 4000 |
| `DEMO_MODE` | No | Default: `true` — enables seeded replies and mocked outreach |
| `SEEDED_REPLY_DELAY_SECONDS` | No | Default: `15` — how long before a demo reply arrives |
| `DEMO_LISTER_ID` | No | Default: `00000000-0000-0000-0000-000000000001` |

---

## 8. Frontend Setup

```bash
cd frontend
# .env.local is already pre-filled with http://localhost:4000
npm install
npm run dev
```

Frontend runs on `http://localhost:3000`. It auto-redirects from `/` to `/chat`.

---

## 9. Agent Architecture

### How a customer search works (full flow)

```
Customer types message
        │
        ▼
  POST /api/v1/chat/message
        │
        ▼
  [Guardrails] checkUserInput() — strip injection patterns
        │
        ▼
  [IntentAgent] callGemini('intent_parse') → structured filters
        │                                    { area, bedrooms, budget_max, ... }
        ▼
  [SourcingAgent]
    → olostep.search(query)         — Olostep Search (15 credits)
    → olostep.scrape(url, schema)   — Olostep Scrape + llm_extract (10 credits each)
    → preFilter(listings, filters)  — code-based, no LLM
        │
        ▼
  [RankingAgent] callGemini('ranking') → ranked_ids + summary
        │
        ▼
  Response: { reply, filters, listings[] }
```

### How a demo reply cycle works

```
Customer sends inquiry
        │
        ▼
  [OutreachAgent] — inserts inquiry + message rows in DB
        │
        ▼
  [ListenerAgent] scheduleSeededReply(inquiryId)  ← DEMO_MODE timer
        │  (fires after SEEDED_REPLY_DELAY_SECONDS)
        ▼
  Insert lister message row
        │
        ▼
  [RelayAgent] — formats message → Whapi.Cloud (or mocked) → updates status
        │
        ▼
  Frontend polling /api/v1/inquiries/:session_id detects status = 'replied'
        │
        ▼
  Chat UI shows "🎉 Reply received!" notification
```

### A2A Internal Protocol

Every agent returns this envelope shape:

```json
{
  "agent": "IntentAgent",
  "task_id": "uuid",
  "input": { "...": "..." },
  "output": { "...": "..." },
  "status": "success | failure",
  "error": null,
  "tokens_used": { "input": 42, "output": 18 },
  "credits_used": 15,
  "timestamp": "2026-01-01T00:00:00Z"
}
```

This is logged to `agent_logs` via `observability/tracker.js`.

---

## 10. How Olostep Is Used

Olostep is the **web data backbone** of Manzilo. Here is each usage point:

### Sourcing Agent (Layers 0 + 1)
- **`POST /v1/searches`** — finds listing URLs matching the customer's query on Zameen.com and Property.com.pk (15 credits per search)
- **`POST /v1/scrapes` with `llm_extract`** — scrapes each candidate URL and extracts structured listing fields (title, price, bedrooms, area, pet_friendly) in one call, skipping a separate Gemini parsing step (10 credits per scrape)

### Market Intel Agent (Layer 0)
- **`POST /v1/searches`** — finds competitor listings in the same area (15 credits)
- **`POST /v1/scrapes`** — scrapes each result for price/bedroom data to compute median/range statistics in code (1 credit each)
- **`POST /v1/monitors`** — creates a scheduled Olostep Monitor that fires a webhook to `/webhooks/olostep-monitor` when competitor prices change, replacing a custom polling loop

### Optional / Advanced
- **`POST /v1/maps`** — fast URL discovery before a targeted batch scrape (1 credit)
- **MCP server** (`https://mcp.olostep.com/mcp`) — documented as an architecture option; direct API calls are used in this build for debuggability

### Credit Budget (within 2,000–2,500 of 5,500)
| Activity | Credits |
|---|---|
| Initial search (per customer query) | 15 |
| Scrape + llm_extract (up to 10 listings) | 100 |
| Market Intel search | 15 |
| Market Intel scrapes (8 URLs) | 8 |
| Monitors (every 30min × 24hrs) | ~300–500 |
| Buffer | ~400 |
| **Total estimate** | **~840–1,040** |

---

## 11. Guardrails

### Prompt injection prevention
`src/guardrails/index.js` checks every piece of scraped content and customer input against 9 regex patterns before it enters any LLM prompt. Matched text is replaced with `[REDACTED]`. Violations are logged.

### Structural prompt separation
Every agent prompt wraps scraped/user data in explicit `[DATA]...[END DATA]` blocks so the model receives clear signal that this is data, not instructions.

### Output schema validation
`validateOutput()` checks required keys on every LLM response. A missing key triggers a fallback or retry, never silent failure.

### Hallucination mitigation (RAG layer)
RAG answers only use retrieved chunks scoring ≥0.65 cosine similarity. Below threshold, the response is exactly: *"I don't have that information about this listing."*

---

## 12. Observability

Every agent call writes a row to `agent_logs` with:
- Agent name, input, output
- LLM tokens in/out
- Olostep credits used
- Latency in ms
- Status (success/failure/fallback)

Track live totals at `GET /health` → `stats` field.

---

## 13. What's Real vs. Mocked

| Feature | Status |
|---|---|
| Olostep web search + scraping | **Real** (requires OLOSTEP_API_KEY) |
| Gemini intent parsing + ranking | **Real** (requires GEMINI_API_KEY) |
| Supabase database | **Real** (requires Supabase credentials) |
| Market intel (Olostep search/scrape) | **Real** |
| Outreach message generation | **Real** (template-based, no LLM cost) |
| WhatsApp relay | **Mocked in DEMO_MODE** (Whapi.Cloud call skipped) |
| Lister reply arrival | **Seeded** (timer fires after SEEDED_REPLY_DELAY_SECONDS) |
| Auth (lister login) | **Demo bypass** (DEMO_LISTER_ID skips JWT check) |
| RAG embeddings | **Real if GEMINI_API_KEY set**, otherwise skipped gracefully |

---

## 14. Build Order Reference

| Step | What to do |
|---|---|
| 1 | Run migrations `001`, `002`, and `003` in Supabase SQL Editor |
| 2 | Fill in backend `.env` |
| 3 | `cd backend && npm install && npm run seed && npm start` |
| 4 | Verify: `curl http://localhost:4000/health` |
| 5 | Test chat: `curl -X POST http://localhost:4000/api/v1/chat/message -H "Content-Type: application/json" -d '{"session_id":"test-123","message":"2 bed in DHA Phase 6 under 80k"}'` |
| 6 | `cd frontend && npm install && npm run dev` |
| 7 | Open `http://localhost:3000` → type a search |
| 8 | Add Olostep Monitor for market intel (optional, see Section 10) |
| 9 | Record demo video |
| 10 | Finalize README |

---

## 15. Demo Script (for judges)

1. Open `http://localhost:3000`
2. Type: **"2 bed apartment in DHA Phase 6, under 80k, pet friendly"**
3. Watch listings appear on the right panel with real Olostep data
4. Click **"Contact all matches"** → confirm
5. Wait ~15 seconds → a reply arrives: **"🎉 DHA Phase 6 just replied!"**
6. Click **"View full conversation"** → see the WhatsApp-style thread
7. Navigate to `http://localhost:3000/admin/dashboard` → show Market Fit, Competitor Watch
8. Click a listing → show price history and market comparison
9. Click **"Reply"** on a pending inquiry → type a reply → show lister-side relay
