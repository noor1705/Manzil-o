# Manzilo — Screen Content Specification (Complete)

Full copy, buttons, states, modals, loading/error states, and chatbot
conversation flows across every screen needed for the demo. No
placeholders — every string here is ready to drop into the build.

**Screens covered:**
- C1 — Customer Chat & Search
- C2 — WhatsApp Conversation View (customer side)
- C3 — Listing Detail (customer side)
- A1 — Admin Dashboard (Lister Overview)
- A2 — Listing Detail (admin drill-down)
- A3 — Lister Reply / Compose (admin responding to an inquiry)

---

## Screen C1 — Customer Chat & Search

### Hero / Empty State (before first message)

**Headline:**
> Tell Manzilo what you're looking for.

**Subtext:**
> Describe it like you'd tell a friend — area, budget, bedrooms,
> anything that matters to you.

**Example prompt chips (clickable, pre-fill the input):**
- "2 bed apartment in DHA Phase 6, under 80k"
- "3 bed house near Gulberg, pet friendly"
- "Studio flat close to FAST university, under 40k"

**Input box placeholder text:**
> Type what you're looking for...

**Primary button:**
> Send (or paper-plane icon)

---

### Chatbot Conversation States

#### State 1 — Customer sends initial request

**Customer message (example):**
> "2 bed apartment in DHA phase 6, under 80k, pet friendly"

**Agent typing indicator text:**
> Manzilo is thinking...

**Agent confirmation reply:**
> Got it — here's what I'm searching for:
> 📍 Area: DHA Phase 6
> 🛏️ Bedrooms: 2
> 💰 Budget: Under PKR 80,000/month
> 🐾 Pet friendly: Yes
>
> Searching live listings now...

---

#### State 2 — Loading / searching

**Loading indicator text (replaces typing dots after ~2 seconds):**
> Checking Zameen and other listings for matches...

**If search takes longer than expected (>8 seconds):**
> Still searching — some listings are taking a moment to load.

---

#### State 3 — Results returned

**Agent reply:**
> Found 6 matches. Here are the top picks:

**Listing card content (repeatable block):**
- **Image placeholder:** gray box with house icon (no real photos in hackathon scope)
- **Title:** "2 Bed Apartment — DHA Phase 6, Block C"
- **Price:** "PKR 75,000/month"
- **Meta row:** "2 Bed · 1200 sq ft · Pet Friendly"
- **Source tag:** "via Zameen"
- **Status badge:** `Not contacted` (default state, gray)
- **Button 1:** "Contact this lister"
- **Button 2 (secondary/text link):** "View details" (routes to C3)

**Below the results list, persistent action bar:**
- **Button (primary, full width):** "Contact all matches"
- **Helper text under button:** "Manzilo will send your inquiry to all 6 listers and notify you the moment anyone replies."

---

#### State 4 — Customer taps "Contact this lister" (single card)

**Confirmation modal:**
- **Modal title:** "Send inquiry to this lister?"
- **Modal body:** "Manzilo will send a message on your behalf asking about availability, pricing, and viewing times for 2 Bed Apartment — DHA Phase 6, Block C."
- **Button (primary):** "Yes, send it"
- **Button (secondary):** "Cancel"

**After confirming:**
> ✅ Inquiry sent to this lister.

**Card status badge updates:**
`Not contacted` → `Inquiry sent` (badge turns blue)

---

#### State 5 — Customer taps "Contact all matches"

**Confirmation modal:**
- **Modal title:** "Send inquiries to all 6 listers?"
- **Modal body:** "Manzilo will message each lister on your behalf and notify you here and on WhatsApp as they respond."
- **Button (primary):** "Yes, contact all"
- **Button (secondary):** "Cancel"

**Agent reply after confirming:**
> Sending your inquiry to all 6 listers now. I'll message you here —
> and on WhatsApp — the moment someone replies.

**Status badges update across all cards:**
`Not contacted` → `Inquiry sent` (badge turns blue)

**Toast/inline notice:**
> ✅ Inquiries sent to 6 listers.

---

#### State 6 — A reply comes in (seeded for demo)

**Status badge on the specific card updates:**
`Inquiry sent` → `Reply received` (badge turns green)

**Agent chat message:**
> 🎉 DHA Phase 6, Block C just replied!
>
> "Yes, it's still available. Pet deposit is 20k extra. You can view
> it this weekend."
>
> I've sent this to your WhatsApp too.

**Inline button on this message:**
> "View full conversation" (routes to C2)

**Card updates to show:**
- **New section on card:** "Latest reply" with the message preview
- **Button changes from** "Contact this lister" **to** "View conversation"

---

#### State 7 — No reply yet (idle state, for cards without responses)

**Card status badge:** `Inquiry sent` (stays blue, no change)

**If customer clicks a card still waiting:**
> Still waiting to hear back from this lister. I'll let you know
> the moment they respond.

---

#### State 8 — Customer refines search mid-conversation

**Customer message (example):**
> "Actually make it under 70k"

**Agent reply:**
> Updating your budget to under PKR 70,000/month. Re-checking
> matches...

(Agent re-runs search with updated filter, returns to State 3 with
new results — does not restart the whole conversation.)

---

#### State 9 — No matches found (edge case)

**Agent reply:**
> I couldn't find anything matching all of that right now. Want me
> to widen the search? For example, I could include nearby areas or
> raise the budget slightly.

**Buttons:**
- "Widen the area"
- "Increase budget by 10%"
- "Let me adjust it myself" (returns focus to input box)

---

#### State 10 — Error: search/scrape failed

**Agent reply (shown if Olostep call fails or times out):**
> Something went wrong while searching. Let me try that again.

**Automatic retry indicator:**
> Retrying...

**If retry also fails:**
> I'm having trouble reaching listings right now. You can try again
> in a moment, or refine your search.

**Button:**
> "Try again"

---

#### State 11 — Error: outreach failed to send

**Agent reply (shown if the Outreach step fails for one or more listers):**
> I sent your inquiry to 5 out of 6 listers. One didn't go through —
> I'll keep trying in the background.

**Affected card status badge:** `Send failed` (badge turns red)

**Button on affected card:**
> "Retry sending"

---

### Persistent UI Elements (always visible on C1)

**Top bar:**
- **Logo/wordmark:** "Manzilo"
- **Right-side link:** "Lister login" (routes to admin dashboard)

**Bottom input bar (always present):**
- Input box with placeholder: "Type a message..."
- Send button (paper-plane icon)

---

## Screen C2 — WhatsApp Conversation View (Customer Side)

**Purpose:** Shows the customer the relayed conversation thread with
a specific lister, mirroring what they'd see on actual WhatsApp, but
inside the app for demo clarity (since judges may not have a live
phone handy to show on screen).

### Header

**Back link:** "← Back to search"

**Header title:** "2 Bed Apartment — DHA Phase 6, Block C"
**Header subtext:** "Relayed via WhatsApp"

**Status badge (top right):** `Active conversation`

---

### Loading State

**Shown while thread is first opened:**
> Loading conversation...

---

### Conversation Thread Content

**System message (small, centered, gray):**
> Manzilo sent your inquiry on your behalf · Today, 1:42 PM

**Outgoing message bubble (sent by Manzilo on customer's behalf):**
> "Hi, I'm interested in the 2 bed apartment in DHA Phase 6, Block C.
> Is it still available? What's included in the rent, and can I
> arrange a viewing?"
**Timestamp:** "1:42 PM"
**Sent-by tag (small, under bubble):** "Sent by Manzilo on your behalf"

**Incoming message bubble (from lister):**
> "Yes, it's still available. Pet deposit is 20k extra. You can view
> it this weekend."
**Timestamp:** "2:03 PM"

**System message:**
> Manzilo notified you of this reply on WhatsApp and in the app.

---

### Empty State (no reply yet)

**Shown instead of thread content when no reply has arrived:**
> No reply yet. Manzilo sent your inquiry and is waiting to hear
> back. You'll be notified here and on WhatsApp the moment they
> respond.

**Illustration/icon placeholder:** clock icon

---

### Reply Input (customer can continue the conversation)

**Input placeholder:**
> Type a reply to send via WhatsApp...

**Send button:** paper-plane icon

**Helper text under input:**
> Your reply will be sent directly to the lister on WhatsApp.

---

### Error State

**Shown if the relay fails to deliver a customer reply:**
> This message couldn't be delivered. Check your connection and try
> again.

**Button:**
> "Retry"

---

## Screen C3 — Listing Detail (Customer Side)

**Purpose:** Full detail view of a single listing, reached by
tapping "View details" from a card on C1.

### Header

**Back link:** "← Back to results"

**Title:** "2 Bed Apartment — DHA Phase 6, Block C"
**Price:** "PKR 75,000/month"
**Meta row:** "2 Bed · 1200 sq ft · Pet Friendly"
**Source tag:** "Listed on Zameen"

---

### Image Section

**Placeholder:** gray gallery block with house icon (no real photos
in hackathon scope)
**Caption:** "Photos not available in this preview"

---

### Details Section

**Section header:** "Details"

**Content rows:**
- "Bedrooms: 2"
- "Size: 1200 sq ft"
- "Pets allowed: Yes"
- "Furnished: No"
- "Available from: Immediately"

---

### Status Section

**Section header:** "Your Inquiry"

**If not yet contacted:**
- **Status text:** "You haven't contacted this lister yet."
- **Button (primary):** "Contact this lister"

**If inquiry sent, no reply:**
- **Status text:** "Inquiry sent — waiting for a reply."
- **Button (secondary):** "View conversation" (routes to C2, empty state)

**If reply received:**
- **Status text:** "Lister replied 21 minutes ago."
- **Button (primary):** "View conversation" (routes to C2 with thread)

---

### Loading State

**Shown while listing data loads:**
> Loading listing details...

---

### Error State

**Shown if the listing can no longer be found/fetched:**
> This listing may no longer be available. It might have been
> taken down or updated.

**Button:**
> "Back to results"

---

## Screen A1 — Admin Dashboard (Lister Overview)

### Hero / Top Banner

**Headline:**
> Welcome back. Here's how your listings are performing.

**Subtext (small, under headline):**
> Updated just now · Market data refreshes automatically

---

### Loading State (initial dashboard load)

**Shown across all panels while first fetch happens:**
> Loading your dashboard...

(Each panel shows a skeleton/placeholder block individually rather
than blocking the whole page.)

---

### Top Summary Strip (three stat cards side by side)

**Card 1:**
- **Label:** "Active Listings"
- **Value:** "4"

**Card 2:**
- **Label:** "Inquiries (7 days)"
- **Value:** "23"

**Card 3:**
- **Label:** "Avg. Response Time"
- **Value:** "38 min"
- **Comparison tag (small, colored):** "Faster than 68% of the market"

---

### Panel: Market Fit

**Panel header:** "Market Fit"
**Panel subtext:** "How your prices compare to similar listings nearby."

**Per-listing row content:**
- **Listing name:** "2 Bed Apartment — DHA Phase 6, Block C"
- **Your price:** "PKR 75,000/mo"
- **Comparison bar:** visual bar showing your price vs. market median
- **Pricing flag badge:** one of:
  - `Fair` (green)
  - `Overpriced` (orange)
  - `Underpriced` (blue)
- **Suggested range text:** "Market range: PKR 72,000–85,000/mo"
- **Button:** "View details" (links to A2)

**Empty state:**
> No listings yet. Add a listing to see how it compares to the
> market.

**Error state (market data fetch failed):**
> Couldn't load market comparison data right now.
**Button:** "Retry"

---

### Panel: Competitor Watch

**Panel header:** "Competitor Watch"
**Panel subtext:** "What's happening with similar listings in your area."

**Feed item content (repeatable):**
- **Competitor listing name:** "3 Bed House — DHA Phase 6, Block D"
- **Agency name:** "Imperial Estates"
- **Change tag (colored badge):** one of:
  - `Price dropped` (red/orange)
  - `New listing` (blue)
  - `Delisted` (gray)
- **Detail line:** "Price dropped from PKR 95,000 to PKR 88,000"
- **Timestamp:** "2 hours ago"

**Panel footer:**
- **Callout box:** "🔥 Most active competitor this week: Imperial Estates (5 new listings)"

**Empty state:**
> We're gathering data on your area. Check back shortly.

**Error state:**
> Couldn't load competitor data right now.
**Button:** "Retry"

---

### Panel: Inquiry Performance

**Panel header:** "Inquiry Performance"
**Panel subtext:** "How buyers are engaging with your listings."

**Per-listing row content:**
- **Listing name:** "2 Bed Apartment — DHA Phase 6, Block C"
- **Inquiries this week:** "8"
- **Response rate:** "75%"
- **Flag (if applicable):** "⚠️ Needs attention — 2 inquiries unanswered"
- **Button:** "View inquiries" (links to A2)

**Empty state:**
> No inquiries yet. Once buyers reach out, you'll see performance
> here.

---

## Screen A2 — Listing Detail (Admin Drill-Down)

### Header

**Back link:** "← Back to Dashboard"

**Listing title:** "2 Bed Apartment — DHA Phase 6, Block C"
**Price:** "PKR 75,000/month"
**Meta row:** "2 Bed · 1200 sq ft · Pet Friendly"
**Status badge:** `Active`

---

### Loading State

> Loading listing data...

---

### Section: Price History

**Section header:** "Price History"
**Chart:** simple line chart, 2–3 data points is enough for the demo
**Caption under chart:** "Your price has stayed steady over the last 30 days."

**Empty state (brand-new listing, no history yet):**
> No price history yet — check back after your first week live.

---

### Section: Competitor Comparison

**Section header:** "How You Compare"

**Table columns:** Listing | Agency | Price | Beds | Distance

**Example rows:**
| Listing | Agency | Price | Beds | Distance |
|---|---|---|---|---|
| 2 Bed — Block D | Imperial Estates | PKR 78,000 | 2 | 0.4 km |
| 2 Bed — Block B | Falcon Realty | PKR 70,000 | 2 | 0.6 km |
| 3 Bed — Block C | Imperial Estates | PKR 95,000 | 3 | 0.2 km |

**Empty state:**
> No comparable listings found nearby yet.

---

### Section: Inquiry Log

**Section header:** "Inquiries"

**Per-row content:**
- **Customer identifier:** "Customer #104" (anonymized for demo)
- **Date/time:** "Today, 2:14 PM"
- **Status badge:** `Replied` / `Pending`
- **Button:** "Reply" (routes to A3) or "View conversation" if already replied

**Row with pending flag:**
- **Status badge:** `Pending` (orange)
- **Inline note:** "No response in 3 hours — consider replying soon"

**Empty state:**
> No inquiries on this listing yet.

---

## Screen A3 — Lister Reply / Compose (Admin Responding to an Inquiry)

**Purpose:** Where the lister actually replies to a customer inquiry.
This is the other half of the C2 conversation — what the lister
sees and types from their side.

### Header

**Back link:** "← Back to listing"

**Header title:** "Reply to Customer #104"
**Header subtext:** "Re: 2 Bed Apartment — DHA Phase 6, Block C"

---

### Conversation Thread (lister's view, mirrors C2)

**Incoming message bubble (from customer, relayed by Manzilo):**
> "Hi, I'm interested in the 2 bed apartment in DHA Phase 6, Block C.
> Is it still available? What's included in the rent, and can I
> arrange a viewing?"
**Timestamp:** "1:42 PM"
**Sent-via tag:** "Sent via Manzilo"

---

### Reply Compose Area

**Input placeholder:**
> Type your reply...

**Quick-reply suggestion chips (optional, speeds up demo):**
- "Yes, still available"
- "No longer available"
- "Ask for more details"

**Primary button:**
> "Send reply"

**Helper text under input:**
> Your reply will be sent to the customer via WhatsApp automatically.

---

### Confirmation State (after sending)

**Inline confirmation:**
> ✅ Reply sent. The customer has been notified on WhatsApp.

**Thread updates to show the lister's own message appended:**
> "Yes, it's still available. Pet deposit is 20k extra. You can view
> it this weekend."
**Timestamp:** "2:03 PM"

---

### Loading State

**Shown while reply is sending:**
> Sending...

---

### Error State

**Shown if the reply fails to relay:**
> Your reply couldn't be sent. Check your connection and try again.

**Button:**
> "Retry"

---

### Empty State (no inquiry selected / direct link broken)

**Shown if A3 is reached without a valid inquiry context:**
> This inquiry couldn't be found. It may have been removed or
> already answered.

**Button:**
> "Back to dashboard"

---

## Shared Microcopy Reference

Use these exact strings wherever the relevant state appears, so copy
stays consistent across screens.

| Situation | Copy |
|---|---|
| Agent is processing | "Manzilo is thinking..." |
| Search in progress | "Checking Zameen and other listings for matches..." |
| Search returned results | "Found {n} matches. Here are the top picks:" |
| Inquiry sent confirmation (single) | "✅ Inquiry sent to this lister." |
| Inquiry sent confirmation (bulk) | "Sending your inquiry to all {n} listers now." |
| Reply received | "🎉 {Listing name} just replied!" |
| WhatsApp relay confirmation | "I've sent this to your WhatsApp too." |
| No matches found | "I couldn't find anything matching all of that right now." |
| Search/scrape error | "Something went wrong while searching. Let me try that again." |
| Outreach partial failure | "I sent your inquiry to {sent} out of {total} listers." |
| Lister dashboard greeting | "Welcome back. Here's how your listings are performing." |
| Pricing fair | "Fair" |
| Pricing high | "Overpriced" |
| Pricing low | "Underpriced" |
| Inquiry needs attention | "⚠️ Needs attention — {n} inquiries unanswered" |
| Generic retry button | "Retry" / "Try again" |
| Generic loading | "Loading..." |
| Generic network error | "Something went wrong. Check your connection and try again." |

---

## Screen Flow Map

```
C1 (Chat & Search)
 ├─ "View details" on a card ──────────► C3 (Listing Detail)
 │                                          └─ "View conversation" ──► C2 (WhatsApp View)
 ├─ "Contact this lister" ─────► confirm modal ─► status update (stays on C1)
 ├─ "Contact all matches" ─────► confirm modal ─► status update (stays on C1)
 └─ "View full conversation" on reply message ──► C2 (WhatsApp View)

A1 (Admin Dashboard)
 ├─ "View details" (Market Fit panel) ──────► A2 (Listing Detail)
 ├─ "View inquiries" (Inquiry Performance) ──► A2 (Listing Detail)
 └─ "Lister login" link from C1 ─────────────► A1

A2 (Listing Detail - Admin)
 └─ "Reply" on an inquiry row ──────────────► A3 (Reply/Compose)

A3 (Reply/Compose)
 └─ "Send reply" ──► confirmation ──► relayed to customer's C2 thread
```
