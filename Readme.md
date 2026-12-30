
# Manzilo

A multi-agent real estate marketplace system, built for **Agents at
Work: 24-Hour AI Hackathon with Olostep**.

---

## The Problem

Real estate marketplaces compete on the breadth and accuracy of their
listings — but most have little to no real-time visibility into what
competing platforms are doing. Price changes, new listings, and
shifting market conditions are typically discovered manually, after
the fact, if at all. Meanwhile, renters and buyers are left manually
messaging multiple listers one by one and waiting for replies with no
way to track responses in one place.

Manzilo addresses both sides: it gives a real estate business
continuous market intelligence, and it gives customers an assistant
that can search, reach out, and relay responses on their behalf.

---

## What Manzilo Does

- **Finds and tracks live listings** across the market in real time,
  not from a static or one-time dataset
- **Watches competitor activity** — price changes, new listings, and
  market shifts across competing platforms — so a business always
  knows where it stands
- **Automates customer outreach**, contacting listers on a renter's
  or buyer's behalf and relaying replies directly to WhatsApp, so no
  one has to sit and refresh a page waiting for a response
- **Surfaces market sentiment and lead signals** from forums and
  public discussion, giving a business insight into what customers
  are actually frustrated by, beyond just pricing data
- **Separates customer and dealer roles** with real authentication,
  so each side only ever sees its own data

Manzilo is built as a real estate marketplace layer that a business
could sit on top of to get intelligence its competitors largely
gather by hand, if at all.

---

## How Olostep Is Used

Olostep is the live web data backbone of the system. Search discovers current listings matching a customer's criteria, and discovers competitor listings for market comparison. Scrape pulls clean, structured data — price, bedrooms, size, availability — from individual listing pages. Crawl discovers and pulls listings across a competitor site at scale, enabling ongoing market comparison rather than one-off checks. Batch lets the system pull and process many listing pages in a single run, which powers the scheduled competitor tracking and pricing updates. Answer is used to turn raw scraped listing content directly into structured, usable data for the dashboard and customer-facing results.

Without Olostep, this system would either need to be built against a
real estate API that doesn't exist for this market, or would have
needed hand-rolled scraping infrastructure built from scratch —
something that would have consumed most of the 24-hour build window
on its own. Olostep made it possible to spend the hackathon building
the actual product, not fighting with raw web access.

---

## Why This Matters for a Real Business

A real estate marketplace's competitive edge increasingly isn't just
"more listings" — it's knowing the market better and faster than
competing platforms. Manzilo demonstrates what that looks like in
practice: a system that watches the market continuously, acts on a
customer's behalf, and turns scattered web data into decisions a
business can actually use.

---


## Tech Stack

- **Frontend:** Next.js
- **Backend:** Node.js / Express
- **Database:** Supabase (Postgres)
- **Web data:** Olostep
- **Base LLM:** Gemini API (free tier)
- **WhatsApp relay:** Whapi.Cloud

---

## Getting Started

### 1. Clone the repo

```bash
git clone <your-repo-url>
cd manzilo
```

### 2. Install dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 3. Set up your environment variables

**This project does not ship with any working API keys.** Every key
in this project must be your own. Copy the example file and fill in
real, working credentials for each service before running anything:

```bash
cd backend
cp .env.example .env
```

Then open `.env` and replace every placeholder with your own real
key. See the full key list and where to get each one in the
[Environment Variables](#environment-variables) section below.

**Nothing will work with the placeholder values left in `.env`.**
The app will either fail to start or silently fall back to seeded
demo data if a key is missing — this is expected behavior, not a bug,
but it means you won't see live data until your own keys are in
place.

### 4. Run the app

```bash
# Terminal 1 — backend
cd backend
npm run dev
# Should print: "Manzilo API running on port 4000"

# Terminal 2 — frontend
cd frontend
npm run dev
# Should print: "Ready on http://localhost:3000"
```

Open `http://localhost:3000` in your browser.

---

## Deployment — Docker Hub + Kubernetes + CI/CD

The frontend ships as a standalone Next.js Docker image and deploys to a
Kubernetes namespace (`manzilo`) with rolling updates. Pushing a git tag
(`v1.0.0`, `v1.1.0`, `v1.2.0`) triggers GitHub Actions, which builds the
image, pushes it to Docker Hub, and performs the rolling update in the
cluster. Full Linux runbook: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
Docker Hub hosting guide (accounts, repos, tokens, pushing every release
tag, private-repository pulls): [`docs/DOCKER_HUB.md`](docs/DOCKER_HUB.md).

---

## Two-person workflow, Compose stack, and Kubernetes guide

The complete semester runbook — branch model (`feat/chat`, `feat/auth`),
merge-conflict resolution, every Git/GitHub command used on this repo, the
GitHub Actions pipelines, the multi-container Docker Compose stack, and the
Kubernetes deployment walkthrough for Linux and Windows — lives in
[`docs/SEMESTER-GUIDE.md`](docs/SEMESTER-GUIDE.md).

Local multi-container stack (no cluster needed):

```bash
docker compose build
docker compose up -d
curl http://localhost:8080/health   # backend through the nginx proxy
```

---

## Environment Variables

All configuration lives in `backend/.env`, created from
`backend/.env.example`. **Never commit your real `.env` file** — only
`.env.example` (with blank/placeholder values) belongs in the repo.

| Variable | What it's for | Where to get it |
|---|---|---|
| `GEMINI_API_KEY` | Base LLM calls (Intent parsing, ranking, summaries) | [Google AI Studio](https://aistudio.google.com) — free tier, no card required |
| `ANTHROPIC_API_KEY` | Optional — higher-quality calls if you have console credits | [Anthropic Console](https://console.anthropic.com) |
| `OLOSTEP_API_KEY` | All live web data: search, scrape, crawl, monitors | [Olostep Dashboard](https://olostep.com) — hackathon participants: use promo code shared at the event for free credits |
| `WHAPI_CLOUD_API_TOKEN` | WhatsApp message relay | [Whapi.Cloud](https://whapi.cloud) — free sandbox, no card required |
| `WHAPI_CLOUD_CHANNEL_ID` | Your WhatsApp sandbox channel ID | Generated when you set up your Whapi.Cloud sandbox |
| `SUPABASE_URL` | Database connection | Your [Supabase](https://supabase.com) project settings |
| `SUPABASE_ANON_KEY` | Public-facing database key | Your Supabase project settings |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side database key (keep secret) | Your Supabase project settings |
| `PORT` | Backend server port | Defaults to `4000` — change only if that port is in use |
| `NODE_ENV` | `development` or `production` | Set to `development` for local runs |
| `DEMO_MODE` | Enables seeded fallback data when real keys are missing | Set to `true` for demo/hackathon use, `false` for a production deployment |
| `SEEDED_REPLY_DELAY_SECONDS` | How long seeded demo replies take to "arrive" | Defaults to `15` — lower it for faster testing |

**Every key above must be a real, working credential you obtain
yourself.** This repo intentionally ships with no live keys, for
obvious security reasons — `.env.example` only shows the shape of
what's needed, never a working value.

---

## Project Structure

```
manzilo/
├── backend/
│   ├── src/
│   │   ├── agents/        # Intent, Sourcing, Outreach, Listener, Relay, Market Intel, Digest
│   │   ├── auth/          # JWT + RBAC middleware
│   │   ├── guardrails/    # Prompt injection detection
│   │   └── store/         # Database access + seeded demo data
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── pages/             # Customer chat, dealer dashboard, listing detail, reply screens
│   └── package.json
└── README.md
```

---

## Team

Built solo by Muhammad Abdullah for Agents at Work, December 2026.


