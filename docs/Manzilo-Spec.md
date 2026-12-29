# Manzilo — Technical Specification (Backend & System)

**Purpose of this document:** This is the spec an AI coding agent (or
you) builds directly from. It covers everything except visual design
— frontend layout and exact UI will come later from Figma screens
based on `Manzilo-Screens.md`. This document covers architecture,
data models, API contracts, agent logic, environment configuration,
and the README the repo needs.

---

## 1. System Overview

Manzilo is a multi-agent rental assistant with two user-facing
surfaces (customer chat, admin dashboard) backed by a shared
orchestration layer. All agents are logical units within one backend
service for the hackathon — not separate microservices — to keep
deployment and debugging simple within 24 hours.

```
┌─────────────┐        ┌──────────────────┐        ┌─────────────┐
│  Customer    │        │                  │        │   Lister/   │
│  Frontend    │◄──────►│   Backend API    │◄──────►│   Admin     │
│  (Next.js)   │        │  (Node/Express)  │        │  Frontend   │
└─────────────┘        │                  │        │  (Next.js)  │
                        │  ┌────────────┐  │        └─────────────┘
                        │  │ Orchestrator│  │
                        │  └─────┬──────┘  │
                        │        │         │
                 ┌──────┴──┬─────┴───┬─────┴──────┐
                 ▼         ▼         ▼             ▼
            Intent     Sourcing  Outreach    Market Intel
            Agent      Agent     Agent       Agent
                 │         │         │             │
                 └────┬────┴────┬────┴──────┬──────┘
                      ▼         ▼           ▼
                 Gemini API  Olostep    Whapi.Cloud
                 (LLM calls) (web data) (WhatsApp)
                      │
                      ▼
                 Supabase (Postgres)
                 shared data store
```

---

## 2. Agents — Logic Specification

Each agent is implemented as a function/module, not a separate
service. Per the cost-reduction plan, some conceptual agents share a
single LLM call where it doesn't compromise the architecture story.

### 2.1 Intent Agent

**Input:** Raw customer message (string), plus any previously
confirmed filters from the session (object or null).

**Output (strict JSON):**
```json
{
  "area": "string",
  "bedrooms": "number | null",
  "budget_max": "number | null",
  "pet_friendly": "boolean | null",
  "other_requirements": "string | null",
  "is_refinement": "boolean"
}
```

**Logic:**
- If `other_requirements` or any field can't be confidently parsed,
  leave it `null` rather than guessing.
- If this is a refinement (customer already has active filters),
  merge new values over old ones; don't ask the model to restate
  unchanged fields.
- Max output tokens: 150.

---

### 2.2 Sourcing Agent

**Input:** Structured filters object from Intent Agent.

**Process:**
1. Build a search query from filters (e.g. `"2 bed apartment DHA
   Phase 6 Lahore rent"`).
2. Call Olostep Search to get candidate listing URLs.
3. Call Olostep Scrape on top N candidate URLs (cap at 15) to get
   clean content.
4. Parse scraped content into structured listing objects
   (pre-filtering in code, not via LLM — see Section 2.3).

**Output:** Array of listing objects:
```json
{
  "id": "string (generated)",
  "title": "string",
  "price": "number",
  "area": "string",
  "bedrooms": "number",
  "size_sqft": "number | null",
  "pet_friendly": "boolean | null",
  "source_url": "string",
  "source_site": "string",
  "lister_contact": "string | null"
}
```

---

### 2.3 Pre-Filter Step (code, not an LLM call)

Before anything reaches the Ranking step, filter in plain code:
- Remove listings outside budget (`price > budget_max * 1.15`
  tolerance allowed)
- Remove listings with wrong bedroom count if specified
- Cap final list to top 8–10 candidates before any LLM sees them

This is the single highest-impact token-saving step in the system —
implement it before writing any agent prompts.

---

### 2.4 Ranking Agent (merged with Intent's follow-up call)

**Input:** Filtered listings array + original structured filters.

**Output (strict JSON):**
```json
{
  "ranked_ids": ["id1", "id2", "id3"],
  "summary": "string (max 20 words)"
}
```

**Logic:** Rank by closeness to stated preferences (budget proximity,
exact bedroom match, pet-friendly match). Max output tokens: 120.

---

### 2.5 Outreach Agent

**Input:** Listing object + customer's parsed intent.

**Process (hackathon scope — mocked):**
1. Generate the outreach message text (one LLM call, reusable
   template, see Section 2.6).
2. Log the "send" to the database with status `sent`.
3. For the demo seed data, no real message is sent to a real lister
   — this is explicitly mocked per the project plan.
4. If attempting a real send is desired for stretch goals, this is
   where an email or contact-form submission would go (out of
   scope for the 24-hour build).

**Output:**
```json
{
  "listing_id": "string",
  "status": "sent | failed",
  "message_text": "string",
  "sent_at": "timestamp"
}
```

---

### 2.6 Message Generation (shared template, not a per-call LLM generation)

To save tokens, do NOT call the LLM to write a unique outreach
message per listing. Use one templated string with variable
substitution:

```
Hi, I'm interested in {title}. Is it still available? What's
included in the rent, and can I arrange a viewing?
```

Only call the LLM here if the customer gave specific requirements
worth mentioning (e.g. "mention I have a small dog"). In that case,
one short call generates a 1-sentence addition, not the whole
message.

---

### 2.7 Listener / Intake Agent

**Input (hackathon scope):** Seeded reply events on a timer, read
from a pre-written mock replies table (see Section 5.3), rather than
real inbound webhook traffic from actual listers.

**Process:**
1. A scheduled job (or simple interval timer) checks if a seeded
   reply is "due" for a given demo session.
2. When due, insert the reply into the `messages` table.
3. Trigger the Relay Agent.

**Output:** New message row inserted, triggers next step.

---

### 2.8 Relay Agent

**Input:** New lister reply message.

**Process:**
1. Format the message for WhatsApp delivery (short, no LLM call
   needed unless reformatting is genuinely required — pass the raw
   reply text through by default).
2. Call Whapi.Cloud API to send the message to the customer's
   registered WhatsApp number.
3. Update the message status in the database to `relayed`.
4. Push a real-time update to the customer's chat UI (via
   WebSocket or polling — see Section 6).

**Output:**
```json
{
  "message_id": "string",
  "relay_status": "relayed | failed",
  "relayed_at": "timestamp"
}
```

---

### 2.9 Market Intel Agent

**Input:** Area + property type (from any active listing on the
lister's account).

**Process:**
1. Call Olostep Search/Crawl for comparable listings in the same
   area from competitor sites/agencies.
2. Call Olostep Scrape on top results.
3. Pre-filter and compute simple statistics in code (median price,
   price range) — no LLM call needed for arithmetic.
4. One LLM call only for the human-readable summary line (e.g. "Most
   active competitor this week: Imperial Estates").

**Output:**
```json
{
  "median_price": "number",
  "price_range": { "min": "number", "max": "number" },
  "competitor_listings": ["array of listing objects"],
  "summary_text": "string (max 25 words)"
}
```

**Caching:** Results cached in the database, refreshed on a timer
(every 5–10 minutes during the demo), not recomputed per dashboard
page load.

---

### 2.10 Admin Digest Agent

**Input:** Inquiry logs + Market Intel results for a given lister.

**Process:** Pure aggregation in code (counts, percentages,
response-time averages) — no LLM call required for this agent at
all. This agent should be the cheapest in the system.

**Output:** Dashboard-ready JSON matching the shapes described in
Section 4 (API Contracts).

---

## 3. Data Models (Supabase / Postgres)

### `listings`
| Column | Type | Notes |
|---|---|---|
| id | uuid (PK) | |
| lister_id | uuid (FK → listers) | nullable for scraped competitor listings |
| title | text | |
| price | numeric | |
| area | text | |
| bedrooms | int | |
| size_sqft | int | nullable |
| pet_friendly | boolean | nullable |
| source_url | text | |
| source_site | text | |
| is_own_listing | boolean | true if owned by a Manzilo lister account |
| created_at | timestamp | |
| updated_at | timestamp | |

### `inquiries`
| Column | Type | Notes |
|---|---|---|
| id | uuid (PK) | |
| listing_id | uuid (FK → listings) | |
| customer_session_id | text | anonymized session identifier |
| status | text | `sent` / `replied` / `failed` |
| sent_at | timestamp | |

### `messages`
| Column | Type | Notes |
|---|---|---|
| id | uuid (PK) | |
| inquiry_id | uuid (FK → inquiries) | |
| sender | text | `customer` / `lister` / `system` |
| content | text | |
| relay_status | text | `pending` / `relayed` / `failed` |
| created_at | timestamp | |

### `market_intel_cache`
| Column | Type | Notes |
|---|---|---|
| id | uuid (PK) | |
| area | text | |
| median_price | numeric | |
| price_min | numeric | |
| price_max | numeric | |
| summary_text | text | |
| competitor_data | jsonb | |
| refreshed_at | timestamp | |

### `listers`
| Column | Type | Notes |
|---|---|---|
| id | uuid (PK) | |
| name | text | |
| email | text | |
| created_at | timestamp | |

*(No auth system required for hackathon scope — a single demo lister
record is sufficient. See Section 8.)*

---

## 4. API Contracts

All endpoints return JSON. Base path: `/api/v1`.

### Customer-facing

**`POST /api/v1/chat/message`**
Request:
```json
{ "session_id": "string", "message": "string" }
```
Response:
```json
{
  "reply": "string",
  "filters": { "...IntentAgent output" },
  "listings": ["...array, if search was triggered"]
}
```

**`POST /api/v1/inquiries/send`**
Request:
```json
{ "listing_ids": ["string"], "session_id": "string" }
```
Response:
```json
{ "results": [{ "listing_id": "string", "status": "sent | failed" }] }
```

**`GET /api/v1/inquiries/:session_id`**
Response: array of inquiry objects with current status and latest
message, for polling/refreshing the chat UI.

**`GET /api/v1/conversation/:inquiry_id`**
Response: full message thread for one inquiry (powers Screen C2).

**`POST /api/v1/conversation/:inquiry_id/reply`**
Request: `{ "message": "string" }`
Response: `{ "status": "relayed | failed" }`
(Customer replying from the WhatsApp view, Screen C2.)

### Admin-facing

**`GET /api/v1/admin/dashboard/:lister_id`**
Response:
```json
{
  "summary": { "active_listings": 0, "inquiries_7d": 0, "avg_response_min": 0 },
  "market_fit": ["...per-listing comparison objects"],
  "competitor_watch": ["...feed items"],
  "inquiry_performance": ["...per-listing performance objects"]
}
```

**`GET /api/v1/admin/listing/:listing_id`**
Response: full detail object for Screen A2 (price history, comparison
table, inquiry log).

**`POST /api/v1/admin/inquiries/:inquiry_id/reply`**
Request: `{ "message": "string" }`
Response: `{ "status": "relayed | failed" }`
(Lister replying from Screen A3; this message becomes a `lister`
row in `messages` and triggers the Relay Agent back to the
customer.)

**`POST /api/v1/admin/seed-reply`** *(demo-only utility endpoint)*
Request: `{ "inquiry_id": "string", "message": "string" }`
Triggers a seeded reply immediately for live demo control, rather
than waiting on a timer. Remove or disable in any non-demo build.

---

## 5. Seeded / Mock Data for Demo

### 5.1 Pre-seeded listings
At least 6 realistic listings matching the example used throughout
the Screens document (DHA Phase 6, various bed counts and prices),
either from a real Olostep scrape run ahead of time or hand-seeded
if live scraping is unreliable during the demo window.

### 5.2 Pre-seeded competitor data
3–5 competitor listings with varied `created_at` and price values so
the Competitor Watch panel has believable "price dropped" / "new
listing" events to display.

### 5.3 Seeded replies table
A small table of canned lister replies mapped to specific listing
IDs, each with a configurable delay (e.g. "reply arrives 15 seconds
after inquiry is sent") so the demo reliably shows the WhatsApp
relay moment without depending on a real person.

---

## 6. Real-Time Updates

For the chat UI to show "reply received" live without a page
refresh, use one of:
- **WebSocket connection** (Socket.IO is the fastest to wire up given
  your Node background), or
- **Polling** every 3–5 seconds on `/api/v1/inquiries/:session_id`
  if WebSocket setup risks eating into build time

Polling is the safer choice for a 24-hour hackathon unless WebSocket
infrastructure is already familiar — it's less to debug under time
pressure.

---

## 7. Environment Variables

All secrets and keys live in a single `.env` file at the project
root, never committed to the repo. A `.env.example` file with the
same keys (blank values) should be committed instead, so the README
can tell contributors exactly what to fill in.

```env
# --- LLM Provider ---
GEMINI_API_KEY=
# Optional fallback / high-quality calls only, if available:
ANTHROPIC_API_KEY=

# --- Web Data ---
OLOSTEP_API_KEY=

# --- WhatsApp Relay ---
WHAPI_CLOUD_API_TOKEN=
WHAPI_CLOUD_CHANNEL_ID=

# --- Database ---
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# --- App Config ---
PORT=4000
NODE_ENV=development
DEMO_MODE=true
SEEDED_REPLY_DELAY_SECONDS=15
```

**Notes:**
- `DEMO_MODE=true` should gate any mocked behavior (seeded replies,
  mocked outreach) so the same codebase can later be flipped toward
  real integrations without a rewrite.
- `ANTHROPIC_API_KEY` is optional — only wire it in if console
  credits are confirmed available; the system must run fully on
  `GEMINI_API_KEY` alone.

---

## 8. Authentication (Hackathon Scope)

No full auth system is in scope. Use the simplest possible session
handling:
- **Customer side:** generate a random `session_id` (UUID) stored in
  browser localStorage/cookie on first visit — no login required.
- **Admin side:** a single hardcoded demo lister account (ID stored
  in `.env` or seeded directly in the `listers` table) — no login
  screen needed for the hackathon. A simple shared password gate is
  optional if the demo will be shown publicly before judging, but is
  not a product requirement.

---

## 9. Error Handling Standards

Every agent call should follow this pattern so errors surface
predictably to the frontend (see error states in the Screens
document):

```json
{
  "success": false,
  "error_code": "SEARCH_FAILED | OUTREACH_FAILED | RELAY_FAILED | LLM_ERROR",
  "message": "Human-readable message matching the Screens doc copy",
  "retryable": true
}
```

- Wrap every external API call (Olostep, Gemini, Whapi.Cloud) in a
  try/catch with one automatic retry before surfacing an error to
  the user.
- Log all failures server-side with enough context (which agent,
  which input) to debug quickly during the live event.

---

## 10. README.md — Required Content

The repository's `README.md` is part of the submission requirement
("A public GitHub repo with a README explaining how you used
Olostep"). It must include:

1. **Project name and one-line pitch** — Manzilo, the multi-agent
   rental assistant.
2. **The problem** — short paragraph, reusable from the project plan.
3. **How Olostep is used** — explicit, naming each agent that calls
   it and which tool (Search, Scrape, Crawl, Answer) it uses. This
   section is judged directly, so be specific rather than generic.
4. **Architecture diagram** — reuse the diagram in Section 1 of this
   spec.
5. **Tech stack list** — Next.js, Node/Express, Supabase, Gemini API,
   Whapi.Cloud, Olostep.
6. **Setup instructions** — clone, `npm install`, copy
   `.env.example` to `.env` and fill in keys, `npm run dev`.
7. **Demo video link** — added after recording.
8. **What's real vs. mocked** — a short, honest section stating that
   lister outreach and replies are simulated for the demo while
   search, market intelligence, and the WhatsApp relay to the
   customer are fully live — this transparency reads well to judges
   rather than appearing to overclaim.
9. **Team/author** — Muhammad Abdullah, solo build.

---

## 11. Build Order (Recommended Sequence)

1. Scaffold backend (Express app, `.env` loading, Supabase client)
2. Database schema migration (Section 3 tables)
3. Intent Agent + chat endpoint (`/chat/message`) — test with curl/Postman before any frontend exists
4. Sourcing Agent + Olostep integration — confirm real data comes back
5. Pre-filter + Ranking Agent
6. Seed demo listings and mock replies tables
7. Outreach Agent (mocked) + inquiry endpoints
8. Relay Agent + Whapi.Cloud integration — test a real WhatsApp message end to end before building more
9. Listener/Intake timer logic for seeded replies
10. Market Intel Agent + caching
11. Admin Digest Agent + dashboard endpoint
12. Frontend wiring (once Figma screens are ready) against the above endpoints
13. End-to-end run-through of the full demo script from the project plan
14. README finalization + demo video recording
