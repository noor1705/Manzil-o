'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Send,
  Loader2,
  MapPin,
  Bed,
  Banknote,
  PawPrint,
  Sparkles,
  MessageSquare,
  SlidersHorizontal,
  History,
  X,
  Heart,
} from 'lucide-react';
import clsx from 'clsx';
import Link from 'next/link';
import TopBar from '@/components/ui/TopBar';
import MessageBubble from '@/components/chat/MessageBubble';
import PromptChips from '@/components/chat/PromptChips';
import ListingCard from '@/components/listing/ListingCard';
import LoadingDots from '@/components/ui/LoadingDots';
import Modal from '@/components/ui/Modal';
import Toast from '@/components/ui/Toast';
import { api, type Listing, type Inquiry, type Filters } from '@/lib/api';
import { getSessionId } from '@/lib/session';
import { useRequireAuth } from '@/lib/useRequireAuth';
import { sortListings, filterByBudget, SORT_OPTIONS, type SortKey } from '@/lib/filters';
import { useRecentSearches } from '@/lib/useRecentSearches';
import { useSavedListings } from '@/lib/useSavedListings';

interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  content: string;
  timestamp: string;
}

type SearchPhase = 'idle' | 'thinking' | 'searching' | 'slow' | 'done';

const CHIPS = [
  'Rent: 2 bed apartment in DHA Phase 6, under 80k/month',
  'Rent: 3 bed house near Gulberg, pet friendly',
  'Buy: 5 marla house in Bahria Town, under 2.5 crore',
];

export default function ChatPage() {
  const { user, loading: authLoading } = useRequireAuth(['customer', 'dealer']);
  const [sessionId] = useState(() => getSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState<SearchPhase>('idle');
  const [listings, setListings] = useState<Listing[]>([]);
  const [inquiries, setInquiries] = useState<Map<string, Inquiry>>(new Map());
  const [filters, setFilters] = useState<Filters | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('relevance');
  const [budgetCap, setBudgetCap] = useState('');
  const { recent: recentSearches, remember: rememberSearch, clear: clearSearches } = useRecentSearches();
  const { savedIds, toggleSave } = useSavedListings();
  const [savedOnly, setSavedOnly] = useState(false);
  const [contactAllModal, setContactAllModal] = useState(false);
  const [contactingId, setContactingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLInputElement>(null);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, phase, listings.length]);

  const addAgentMessage = useCallback((content: string) => {
    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'agent',
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, msg]);
  }, []);

  const pollInquiries = useCallback(async () => {
    if (!sessionId) return;
    try {
      const data = await api.inquiries.list(sessionId);
      const map = new Map<string, Inquiry>();
      const newlyReplied: Inquiry[] = [];

      data.forEach((inq) => {
        const prev = inquiries.get(inq.listing.id);
        if ((!prev || prev.status !== 'replied') && inq.status === 'replied') {
          newlyReplied.push(inq);
        }
        map.set(inq.listing.id, inq);
      });

      setInquiries(map);

      newlyReplied.forEach((inq) => {
        const preview = inq.latest_message?.content?.substring(0, 120) || '';
        addAgentMessage(
          `${inq.listing.title} just replied!\n\n"${preview}${preview.length >= 120 ? '…' : ''}"\n\nI've sent this to your WhatsApp too.`
        );
      });
    } catch {
      /* non-fatal */
    }
  }, [sessionId, inquiries, addAgentMessage]);

  useEffect(() => {
    if (inquiries.size > 0) {
      pollRef.current = setInterval(pollInquiries, 4000);
    } else if (pollRef.current) {
      clearInterval(pollRef.current);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [inquiries.size, pollInquiries]);

  async function sendMessage(text: string) {
    if (!text.trim() || (phase !== 'idle' && phase !== 'done')) return;
    setInput('');
    rememberSearch(text);

    const userMsg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setPhase('thinking');

    slowTimerRef.current = setTimeout(() => setPhase('searching'), 2000);
    const extraSlowTimer = setTimeout(() => setPhase('slow'), 8000);

    try {
      const res = await api.chat.send(sessionId, text.trim());
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
      clearTimeout(extraSlowTimer);

      setFilters(res.filters);
      setListings(res.listings);
      addAgentMessage(res.reply);
      setPhase('done');
    } catch (err: unknown) {
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
      clearTimeout(extraSlowTimer);
      const isNet = err instanceof Error && err.message.toLowerCase().includes('network');
      addAgentMessage(
        isNet
          ? 'Something went wrong while searching. Please try again in a moment.'
          : "I'm having trouble reaching listings right now. You can try again in a moment, or refine your search."
      );
      setPhase('idle');
    }
  }

  async function contactListing(listing: Listing) {
    setContactingId(listing.id);
    try {
      const res = await api.inquiries.send(sessionId, [listing.id], [listing]);
      const ok = res.results.find((r) => r.listing_id === listing.id);
      if (ok?.status === 'sent') {
        const updated = await api.inquiries.list(sessionId);
        const map = new Map<string, Inquiry>();
        updated.forEach((i) => map.set(i.listing.id, i));
        setInquiries(map);
        addAgentMessage(`Inquiry sent to ${listing.title}.`);
        setToast({ message: 'Inquiry sent to this lister.', type: 'success' });
      } else {
        setToast({ message: 'Failed to send inquiry. Please retry.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Could not send inquiry right now.', type: 'error' });
    } finally {
      setContactingId(null);
    }
  }

  async function contactAll() {
    setContactAllModal(false);
    if (visibleListings.length === 0) return;
    addAgentMessage(
      `Sending your inquiry to all ${visibleListings.length} listers now. I'll message you here — and on WhatsApp — the moment someone replies.`
    );
    try {
      const ids = visibleListings.map((l) => l.id);
      const res = await api.inquiries.send(sessionId, ids, visibleListings);
      const sent = res.results.filter((r) => r.status === 'sent').length;
      const failed = res.results.length - sent;
      const updated = await api.inquiries.list(sessionId);
      const map = new Map<string, Inquiry>();
      updated.forEach((i) => map.set(i.listing.id, i));
      setInquiries(map);
      if (failed > 0) {
        setToast({
          message: `Sent to ${sent} of ${visibleListings.length} listers. ${failed} failed.`,
          type: 'error',
        });
        addAgentMessage(
          `I sent your inquiry to ${sent} out of ${visibleListings.length} listers. ${failed} didn't go through — you can retry individually.`
        );
      } else {
        setToast({ message: `Inquiries sent to ${sent} listers.`, type: 'success' });
      }
    } catch {
      setToast({ message: 'Could not send inquiries right now.', type: 'error' });
    }
  }

  const isIdle = phase === 'idle' || phase === 'done';
  const hasConversation = messages.length > 0;
  const hasListings = listings.length > 0;
  const visibleListings = useMemo(() => {
    let out = sortListings(listings, sortKey);
    out = filterByBudget(out, budgetCap ? Number(budgetCap) : null);
    if (savedOnly) out = out.filter((l) => savedIds.has(l.id));
    return out;
  }, [listings, sortKey, budgetCap, savedOnly, savedIds]);
  const budgetApplied = budgetCap !== '' && Number(budgetCap) > 0;
  const savedInResults = listings.filter((l) => savedIds.has(l.id)).length;

  const repliedInquiries = Array.from(inquiries.values()).filter((i) => i.status === 'replied');
  const hasFilterCriteria =
    filters && (filters.area || filters.bedrooms != null || filters.budget_max || filters.pet_friendly != null);

  if (authLoading) return null;

  return (
    <div className="min-h-screen flex flex-col luminous-bg">
      <TopBar variant="customer" />

      <main className="flex-1 flex flex-col">
        {!hasConversation ? (
          /* VIEW 1: Hero / Empty State */
          <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-gutter-lg py-section">
            <div className="flex w-full flex-col items-center gap-gutter-lg text-center">
              <div className="flex max-w-xl flex-col items-center gap-gutter-md">
                <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-balance text-light-on-surface">
                  Tell Manzilo what you&apos;re looking for.
                </h1>
                <p className="max-w-prose font-body text-body-lg text-pretty text-light-on-surface-variant">
                  Rent, buy, or sell — describe it like you&apos;d tell a friend. Area, budget, bedrooms, anything that matters to you.
                </p>
              </div>

              {/* Window-Framed Composer */}
              <div className="glass-panel w-full overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
                <div className="flex items-center justify-between border-b border-light-outline-variant bg-light-surface-container-low/80 px-gutter-md py-gutter-sm">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-light-outline-variant" />
                    <span className="h-2.5 w-2.5 rounded-full bg-light-outline-variant" />
                    <span className="h-2.5 w-2.5 rounded-full bg-light-outline-variant" />
                  </div>
                  <span className="font-mono text-label-md text-light-on-surface-variant">
                    manzilo.agent
                  </span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage(input);
                  }}
                  className="flex flex-col gap-gutter-md p-gutter-md"
                >
                  <label htmlFor="hero-input" className="sr-only">
                    Type what you&apos;re looking for
                  </label>
                  <input
                    id="hero-input"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type what you're looking for..."
                    disabled={!isIdle}
                    className="w-full border-0 bg-transparent px-gutter-xs py-gutter-sm font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0 disabled:opacity-50"
                  />
                  <div className="flex items-center justify-between gap-gutter-md border-t border-light-outline-variant pt-gutter-sm">
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      Searches live Lahore &amp; Pakistan listings — rent or sale
                    </span>
                    <button
                      type="submit"
                      disabled={!isIdle || !input.trim()}
                      aria-label="Send message"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-primary-container text-light-on-primary-container transition-colors duration-state-change hover:bg-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-40"
                    >
                      {!isIdle ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <Send size={18} />
                      )}
                    </button>
                  </div>
                </form>
              </div>

              <PromptChips chips={CHIPS} onSelect={(t) => setInput(t)} />
              {recentSearches.length > 0 && (
                <div className="flex w-full flex-col items-center gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant">
                      <History size={14} aria-hidden="true" />
                      Recent searches
                    </span>
                    <button
                      type="button"
                      onClick={clearSearches}
                      aria-label="Clear recent searches"
                      className="inline-flex items-center justify-center rounded-full border border-light-outline-variant p-1 text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex max-w-xl flex-wrap items-center justify-center gap-gutter-sm">
                    {recentSearches.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest/90 px-gutter-md py-gutter-sm text-left font-label text-label-md text-light-on-surface-variant backdrop-blur-sm transition-colors duration-state-change hover:border-light-primary hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      >
                        {q.length > 48 ? `${q.slice(0, 48)}…` : q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : (
          /* VIEW 2: Active Conversation & Results */
          <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-gutter-lg px-gutter-lg pt-gutter-lg pb-36">
            {/* Messages Thread */}
            <div className="flex flex-col gap-gutter-md">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  role={msg.role}
                  content={msg.content}
                  timestamp={msg.timestamp}
                />
              ))}

              {/* Extracted Search Criteria Card */}
              {hasFilterCriteria && (
                <div className="glass-panel flex max-w-xl flex-col gap-gutter-sm self-start rounded-lg border border-light-outline-variant p-gutter-md shadow-sm">
                  <p className="font-body text-body-md text-light-on-surface">
                    Active search criteria:
                  </p>
                  <ul className="grid grid-cols-1 gap-gutter-sm py-gutter-xs sm:grid-cols-2">
                    {filters?.listing_type && (
                      <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                        <Sparkles size={16} className="shrink-0 text-light-primary" />
                        <span>{filters.listing_type === 'sale' ? 'For Sale' : 'For Rent'}</span>
                      </li>
                    )}
                    {filters?.area && (
                      <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                        <MapPin size={16} className="shrink-0 text-light-primary" />
                        <span>Area: {filters.area}</span>
                      </li>
                    )}
                    {filters?.bedrooms != null && (
                      <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                        <Bed size={16} className="shrink-0 text-light-primary" />
                        <span>Bedrooms: {filters.bedrooms}</span>
                      </li>
                    )}
                    {filters?.budget_max != null && (
                      <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                        <Banknote size={16} className="shrink-0 text-light-primary" />
                        <span className="tabular-nums">
                          Budget: Under PKR {filters.budget_max.toLocaleString()}
                          {filters.listing_type !== 'sale' ? '/month' : ' total'}
                        </span>
                      </li>
                    )}
                    {filters?.pet_friendly != null && (
                      <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                        <PawPrint size={16} className="shrink-0 text-light-primary" />
                        <span>Pet friendly: {filters.pet_friendly ? 'Yes' : 'No'}</span>
                      </li>
                    )}
                  </ul>
                </div>
              )}

              {/* Loading Indicator */}
              {phase === 'thinking' && (
                <div className="self-start">
                  <LoadingDots text="Manzilo is thinking…" />
                </div>
              )}
              {phase === 'searching' && (
                <div className="self-start">
                  <LoadingDots text="Checking Zameen and other listings for matches…" />
                </div>
              )}
              {phase === 'slow' && (
                <div className="self-start">
                  <LoadingDots text="Still searching — some listings are taking a moment to load." />
                </div>
              )}
            </div>

            {/* Reply Received Highlights */}
            {repliedInquiries.map((inq) => (
              <div
                key={`reply-banner-${inq.id}`}
                className="glass-panel flex max-w-xl flex-col gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-md shadow-sm"
              >
                <div className="flex items-center gap-gutter-sm">
                  <Sparkles size={18} className="shrink-0 text-success" />
                  <p className="font-title text-title-md text-light-on-surface">
                    {inq.listing.title} replied!
                  </p>
                </div>
                {inq.latest_message && (
                  <blockquote className="border-l-2 border-light-outline-variant pl-gutter-md font-body text-body-md text-light-on-surface">
                    &ldquo;{inq.latest_message.content}&rdquo;
                  </blockquote>
                )}
                <p className="font-body text-body-md text-light-on-surface-variant">
                  I&apos;ve sent this to your WhatsApp too.
                </p>
                <div>
                  <Link
                    href={`/conversation/${inq.id}`}
                    className="inline-flex items-center justify-center gap-gutter-sm rounded-full bg-success-container px-gutter-md py-gutter-sm font-label text-label-lg text-on-success-container transition-colors duration-state-change hover:bg-light-surface-container-low"
                  >
                    <MessageSquare size={16} />
                    <span>View full conversation</span>
                  </Link>
                </div>
              </div>
            ))}

            {/* Matching Listings */}
            {hasListings && (
              <div className="flex flex-col gap-gutter-md">
                <div className="glass-panel flex flex-col gap-gutter-sm self-start rounded-lg border border-light-outline-variant px-gutter-md py-gutter-sm sm:flex-row sm:items-center sm:gap-gutter-md">
                  <p className="font-body text-body-md text-light-on-surface">
                    Found {budgetApplied ? `${visibleListings.length} of ${listings.length}` : listings.length}{' '}
                    {listings.length === 1 ? 'match' : 'matches'}:
                  </p>
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant">
                      <SlidersHorizontal size={14} aria-hidden="true" />
                      <label htmlFor="sort-select" className="sr-only">
                        Sort matches
                      </label>
                      <select
                        id="sort-select"
                        value={sortKey}
                        onChange={(e) => setSortKey(e.target.value as SortKey)}
                        className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                      >
                        {SORT_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </span>
                    <label htmlFor="budget-cap" className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant">
                      Under PKR
                      <input
                        id="budget-cap"
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={budgetCap}
                        onChange={(e) => setBudgetCap(e.target.value)}
                        placeholder="any"
                        className="w-24 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-mono text-mono-md tabular-nums text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                    {savedInResults > 0 && (
                      <button
                        type="button"
                        onClick={() => setSavedOnly((v) => !v)}
                        aria-pressed={savedOnly}
                        className={clsx(
                          'inline-flex items-center gap-gutter-xs rounded-full border px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary',
                          savedOnly
                            ? 'border-light-primary bg-light-primary-container text-light-on-primary-container'
                            : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-light-primary hover:text-light-on-surface'
                        )}
                      >
                        <Heart size={13} aria-hidden="true" className={savedOnly ? 'fill-current' : undefined} />
                        Saved only ({savedInResults})
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-md">
                  {visibleListings.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      inquiry={inquiries.get(listing.id)}
                      onContact={contactListing}
                      contactLoading={contactingId === listing.id}
                      saved={savedIds.has(listing.id)}
                      onToggleSave={toggleSave}
                    />
                  ))}
                </div>

                {/* Persistent Contact-All Bar */}
                <div className="glass-panel flex flex-col items-center gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-md shadow-sm">
                  <button
                    type="button"
                    onClick={() => setContactAllModal(true)}
                    disabled={visibleListings.length === 0 || visibleListings.every((l) => !!inquiries.get(l.id))}
                    className="inline-flex w-full items-center justify-center gap-gutter-sm rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary disabled:opacity-40"
                  >
                    Contact all {budgetApplied ? 'shown ' : ''}matches
                  </button>
                  <p className="text-center font-body text-body-md text-light-on-surface-variant">
                    Manzilo will send your inquiry to all {visibleListings.length} listers and notify you the moment anyone replies.
                  </p>
                </div>
              </div>
            )}

            {/* Empty Search Results (State 7) */}
            {phase === 'done' && !hasListings && (
              <div className="glass-panel flex max-w-xl flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
                <p className="font-body text-body-md text-light-on-surface">
                  I couldn&apos;t find anything matching all of that right now. Want me to widen the search? For example, I could include nearby areas or adjust the budget slightly.
                </p>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => sendMessage('Widen the search to nearby areas')}
                    className="inline-flex items-center rounded-full bg-info-container px-gutter-md py-gutter-sm font-label text-label-md text-on-info-container transition-colors duration-state-change hover:bg-light-secondary-container"
                  >
                    Widen the area
                  </button>
                  <button
                    type="button"
                    onClick={() => sendMessage('Increase my budget by 10%')}
                    className="inline-flex items-center rounded-full bg-info-container px-gutter-md py-gutter-sm font-label text-label-md text-on-info-container transition-colors duration-state-change hover:bg-light-secondary-container"
                  >
                    Increase budget by 10%
                  </button>
                  <button
                    type="button"
                    onClick={() => composerRef.current?.focus()}
                    className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low"
                  >
                    Let me adjust it myself
                  </button>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </section>
        )}
      </main>

      {/* Fixed Bottom Composer when conversation is active */}
      {hasConversation && (
        <footer className="fixed inset-x-0 bottom-0 z-20 glass-header border-t border-light-outline-variant">
          <div className="mx-auto max-w-3xl px-gutter-lg py-gutter-md">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-gutter-sm rounded-full border border-light-outline-variant bg-light-surface-container-low/90 py-gutter-xs pl-gutter-md pr-gutter-xs"
            >
              <label htmlFor="bottom-chat-input" className="sr-only">
                Type a message
              </label>
              <input
                ref={composerRef}
                id="bottom-chat-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                disabled={!isIdle}
                className="flex-1 border-0 bg-transparent font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!isIdle || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-primary-container text-light-on-primary-container transition-colors duration-state-change hover:bg-light-primary disabled:opacity-40"
              >
                {!isIdle ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Send size={16} />
                )}
              </button>
            </form>
          </div>
        </footer>
      )}

      {contactAllModal && (
        <Modal
          title={`Send inquiries to all ${visibleListings.length} listers?`}
          body="Manzilo will message each lister on your behalf and notify you here and on WhatsApp as they respond."
          confirmLabel="Yes, contact all"
          onConfirm={contactAll}
          onCancel={() => setContactAllModal(false)}
        />
      )}

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
