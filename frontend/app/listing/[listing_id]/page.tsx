'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Home, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { api, type ListingDetail, type Inquiry } from '@/lib/api';
import { getSessionId } from '@/lib/session';
import TopBar from '@/components/ui/TopBar';
import LoadingDots from '@/components/ui/LoadingDots';
import Toast from '@/components/ui/Toast';

export default function ListingDetailPage() {
  const { listing_id } = useParams<{ listing_id: string }>();
  const [sessionId] = useState(() => getSessionId());
  const [data, setData] = useState<ListingDetail | null>(null);
  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contacting, setContacting] = useState(false);
  const [repliedMinutesAgo, setRepliedMinutesAgo] = useState<number | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [detail, inquiries] = await Promise.all([
          api.admin.listing(listing_id),
          api.inquiries.list(sessionId),
        ]);
        setData(detail);
        const match = inquiries.find((i) => i.listing.id === listing_id) ?? null;
        setInquiry(match);
        if (match?.sent_at) {
          setRepliedMinutesAgo(
            Math.max(1, Math.round((Date.now() - new Date(match.sent_at).getTime()) / 60000))
          );
        }
      } catch {
        setError('This listing may no longer be available. It might have been taken down or updated.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [listing_id, sessionId]);

  async function handleContact() {
    if (!data) return;
    setContacting(true);
    try {
      await api.inquiries.send(sessionId, [listing_id], [data.listing]);
      const inquiries = await api.inquiries.list(sessionId);
      setInquiry(inquiries.find((i) => i.listing.id === listing_id) ?? null);
      setToast({ message: 'Inquiry sent to this lister.', type: 'success' });
    } catch {
      setToast({ message: 'Failed to send inquiry.', type: 'error' });
    } finally {
      setContacting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col luminous-bg">
        <TopBar variant="customer" />
        <div className="flex flex-1 items-center justify-center p-gutter-lg">
          <LoadingDots text="Loading listing details…" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col luminous-bg">
        <TopBar variant="customer" />
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-gutter-lg px-gutter-lg py-gutter-xl">
          <div>
            <Link
              href="/chat"
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary hover:underline"
            >
              <span aria-hidden="true">←</span>
              <span>Back to results</span>
            </Link>
          </div>
          <section className="glass-panel flex flex-col items-center gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl text-center shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-error-container text-light-on-error-container">
              <AlertCircle size={22} />
            </div>
            <p className="max-w-md font-body text-body-lg text-pretty text-light-on-surface">
              {error || 'This listing may no longer be available.'}
            </p>
            <Link
              href="/chat"
              className="inline-flex items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container"
            >
              Back to results
            </Link>
          </section>
        </main>
      </div>
    );
  }

  const l = data.listing;
  const isSale = l.listing_type === 'sale';
  const status = !inquiry ? 'none' : inquiry.status === 'replied' ? 'replied' : 'sent';
  const summaryParts: string[] = [];
  if (l.bedrooms != null) summaryParts.push(`${l.bedrooms} Bed`);
  if (l.size_sqft) summaryParts.push(`${l.size_sqft.toLocaleString()} sq ft`);
  if (!isSale && l.pet_friendly === true) summaryParts.push('Pet Friendly');

  return (
    <div className="min-h-screen flex flex-col luminous-bg">
      <TopBar variant="customer" />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-gutter-lg px-gutter-lg py-gutter-xl">
        {/* Back Link */}
        <div>
          <Link
            href="/chat"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary hover:underline"
          >
            <span aria-hidden="true">←</span>
            <span>Back to results</span>
          </Link>
        </div>

        {/* Header Card */}
        <section className="glass-panel flex flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm md:flex-row md:items-center">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-balance text-light-on-surface">
              {l.title}
            </h1>
            {summaryParts.length > 0 && (
              <p className="font-body text-body-md text-light-on-surface-variant">
                {summaryParts.join(' · ')}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-gutter-xs md:items-end">
            <p className="font-mono text-headline-md tabular-nums text-light-on-surface">
              PKR {l.price.toLocaleString()}{isSale ? '' : '/month'}
            </p>
            <span className="inline-flex items-center rounded-full bg-light-surface-container px-gutter-sm py-gutter-xs text-light-on-surface-variant">
              <span className="font-label text-label-md">Listed on {l.source_site}</span>
            </span>
          </div>
        </section>

        {/* Image Gallery Placeholder */}
        <section className="glass-panel flex flex-col gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-md shadow-sm">
          <div
            className="flex h-64 w-full flex-col items-center justify-center gap-gutter-sm rounded-md bg-light-surface-container text-light-on-surface-variant"
            aria-label="Property gallery placeholder"
          >
            <Home className="h-10 w-10" strokeWidth={1.5} aria-hidden="true" />
            <span className="font-body text-body-md">Photos not available in this preview</span>
          </div>
        </section>

        {/* Two-Column Grid: Details + Your Inquiry */}
        <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-12">
          {/* Details Section */}
          <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm md:col-span-7">
            <h2 className="font-headline text-headline-md text-light-on-surface">Details</h2>
            <dl className="divide-y divide-light-outline-variant">
              <div className="flex items-center justify-between gap-gutter-md py-gutter-sm">
                <dt className="font-body text-body-md text-light-on-surface-variant">Bedrooms</dt>
                <dd className="font-title text-body-md tabular-nums text-light-on-surface">
                  {l.bedrooms ?? 'N/A'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-gutter-md py-gutter-sm">
                <dt className="font-body text-body-md text-light-on-surface-variant">Size</dt>
                <dd className="font-title text-body-md tabular-nums text-light-on-surface">
                  {l.size_sqft ? `${l.size_sqft.toLocaleString()} sq ft` : 'N/A'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-gutter-md py-gutter-sm">
                <dt className="font-body text-body-md text-light-on-surface-variant">
                  Pets allowed
                </dt>
                <dd className="font-title text-body-md text-light-on-surface">
                  {isSale ? 'N/A' : l.pet_friendly === true ? 'Yes' : l.pet_friendly === false ? 'No' : 'Ask lister'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-gutter-md py-gutter-sm">
                <dt className="font-body text-body-md text-light-on-surface-variant">Area</dt>
                <dd className="font-title text-body-md text-light-on-surface">{l.area}</dd>
              </div>
            </dl>
          </section>

          {/* Your Inquiry Section */}
          <section className="glass-panel flex flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm md:col-span-5">
            <div className="flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface">Your Inquiry</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {status === 'none' && "You haven't contacted this lister yet."}
                {status === 'sent' && 'Inquiry sent — waiting for a reply.'}
                {status === 'replied' &&
                  `Lister replied ${
                    repliedMinutesAgo != null ? `${repliedMinutesAgo} minutes ago.` : 'recently.'
                  }`}
              </p>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {status === 'none' && (
                <button
                  type="button"
                  onClick={handleContact}
                  disabled={contacting}
                  className="inline-flex w-full items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container disabled:opacity-50"
                >
                  {contacting ? 'Sending…' : 'Contact this lister'}
                </button>
              )}
              {status === 'sent' && inquiry?.id && (
                <Link
                  href={`/conversation/${inquiry.id}`}
                  className="inline-flex w-full items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low"
                >
                  View conversation
                </Link>
              )}
              {status === 'replied' && inquiry?.id && (
                <Link
                  href={`/conversation/${inquiry.id}`}
                  className="inline-flex w-full items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container"
                >
                  View conversation
                </Link>
              )}
            </div>
          </section>
        </div>
      </main>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
