# Manzilo — Product Requirements Document

**Name origin:** "Manzil" (منزل) — Farsi/Urdu for *home, destination,
dwelling* — merged with an "-o" ending for a brandable, Latin-script
pronunciation: **Man-zee-lo**.

**Built for:** Agents at Work — 24-Hour AI Hackathon with Olostep
**Scope note:** This PRD covers only the screens essential to the
hackathon demo. No settings pages, onboarding flows, auth screens,
profile editing, or anything that doesn't directly support the demo
story is included.

---

## 1. Product Summary

Manzilo is a multi-agent rental assistant. On the customer side, it
finds matching listings, contacts multiple listers automatically, and
relays replies over WhatsApp. On the admin/lister side, it shows
market fit, competitor pricing, and inquiry performance.

Two user types, two screen sets:
- **Customer** — chat-based, one primary screen
- **Lister/Admin** — dashboard-based, one primary screen plus one
  detail view

---

## 2. Customer Side

### Screen C1 — Chat & Search

**Purpose:** The entire customer experience lives here. This is the
single most important screen in the whole product for the demo.

**Layout:**
- Left/top: chat thread with the agent
- Right/below (revealed after a search): a results panel of matched
  listings as cards

**Elements:**
| Element | Behavior |
|---|---|
| Message input box | Customer types a natural-language request (e.g. "2 bed in DHA phase 6, under 80k") |
| Send button | Submits message to Intent Agent |
| Agent typing indicator | Shows while Sourcing Agent is fetching listings |
| Listing card | Shows photo placeholder, title, price, area, bed count, source (Zameen) |
| "Contact this lister" button (per card) | Triggers Outreach Agent for that single listing |
| "Contact all matches" button | Triggers Outreach Agent for every card currently shown |
| Inline status tag on card | Changes from `Not contacted` → `Inquiry sent` → `Reply received` as state updates |
| "View on WhatsApp" link | Appears once a reply is relayed, deep-links/explains where to check WhatsApp |
| Agent reply bubble | Shows parsed filters back to the customer for confirmation before searching (e.g. "Got it — DHA Phase 6, 2 bed, under PKR 80,000/mo. Searching now.") |

**Essential for demo:** Yes — this is screen #1 of the whole pitch.

---

## 3. Admin / Lister Side

### Screen A1 — Dashboard (Overview)

**Purpose:** The lister logs in and immediately sees market fit,
competitor pricing, and inquiry performance without digging.

**Layout:** A top summary strip, then three panel sections below.

**Elements:**

**Top summary strip:**
| Element | Behavior |
|---|---|
| Total active listings | Static count |
| Total inquiries (7 days) | Count, pulled from shared data store |
| Average response time | Computed value, with a comparison tag like "Faster than 68% of the market" |

**Panel: Market Fit**
| Element | Behavior |
|---|---|
| Per-listing price comparison bar | Shows this listing's price against the market median for comparable units |
| Pricing flag badge | "Overpriced" / "Fair" / "Underpriced" label per listing |
| Suggested price range | Small text under each listing, e.g. "Market range: PKR 72k–85k" |

**Panel: Competitor Watch**
| Element | Behavior |
|---|---|
| Competitor listing feed | List of comparable listings from other agencies in the same area, pulled via Market Intel Agent |
| Change indicator | Tags like "Price dropped", "New listing", "Delisted" |
| Most active competitor tag | Highlights which competing agency/lister is posting most |

**Panel: Inquiry Performance**
| Element | Behavior |
|---|---|
| Inquiry count per listing | Bar or number per listing |
| Response rate | % of inquiries this lister actually replied to |
| "Needs attention" flag | Marks listings with inquiries but no reply yet |

**Essential for demo:** Yes — this is screen #2 of the pitch, shown
right after the customer-side flow to prove the system is two-sided.

---

### Screen A2 — Listing Detail (Admin)

**Purpose:** Drill-down from the dashboard into one listing, to show
depth without needing a second full screen design.

**Elements:**
| Element | Behavior |
|---|---|
| Listing summary header | Title, price, area, bed count |
| Price history mini-chart | Simple line showing this listing's price over time (even if only 2–3 points for the demo) |
| Competitor comparison table | 3–5 comparable listings side by side with price and key specs |
| Inquiry log | List of inquiries received, with status (contacted, replied, pending) |

**Essential for demo:** Optional — include only if build time allows
after C1 and A1 are solid and working end to end. This screen
strengthens the "polish" judging criterion but is not required to
tell the core story.

---

## 4. Explicitly Out of Scope for This PRD

These are real product needs but are **not** part of the hackathon
build and should not be designed or built:

- User authentication / login screens
- Lister onboarding / listing creation flow
- Settings or profile pages
- Payment or billing screens
- Notification preference screens
- Mobile app (web-responsive is enough)
- Multi-language support

---

## 5. Feature-to-Agent Mapping (for reference while building UI)

| Screen | Feature | Agent(s) behind it |
|---|---|---|
| C1 | Parsing customer request | Intent Agent |
| C1 | Listing results | Sourcing Agent |
| C1 | Contact lister buttons | Outreach Agent |
| C1 | Reply status + WhatsApp relay | Listener Agent, Relay Agent |
| A1 | Market fit panel | Market Intel Agent |
| A1 | Competitor watch panel | Market Intel Agent |
| A1 | Inquiry performance panel | Admin Digest Agent |
| A2 | Price history, comparison table | Market Intel Agent |
| A2 | Inquiry log | Admin Digest Agent |

---

## 6. Demo Flow Mapped to Screens

1. Start on **C1** — customer types a request, agent parses it,
   listings appear, "Contact all matches" is clicked
2. Status tags update live, a reply comes in (seeded), WhatsApp
   message fires
3. Cut to **A1** — show the same activity reflected from the
   lister's side: inquiry performance panel updates, market fit and
   competitor panels already populated from the Market Intel Agent
   running independently
4. Optional: drill into **A2** for one listing to show depth
