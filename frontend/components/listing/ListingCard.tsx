'use client';
import { useState } from 'react';
import { Home, Tag, Heart, Link2, Check } from 'lucide-react';
import Link from 'next/link';
import clsx from 'clsx';
import StatusBadge from '@/components/ui/StatusBadge';
import Modal from '@/components/ui/Modal';
import type { Listing, Inquiry } from '@/lib/api';

interface Props {
  listing: Listing;
  inquiry?: Inquiry | null;
  onContact: (listing: Listing) => void;
  contactLoading?: boolean;
  saved?: boolean;
  onToggleSave?: (listingId: string) => void;
}

export default function ListingCard({ listing, inquiry, onContact, contactLoading, saved = false, onToggleSave }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const isSale = listing.listing_type === 'sale';

  const status = !inquiry
    ? 'not_contacted'
    : inquiry.status === 'replied'
      ? 'replied'
      : inquiry.status === 'failed'
        ? 'failed'
        : 'sent';

  const handleContactClick = () => {
    if (status === 'replied') return;
    if (status === 'sent') return;
    setShowModal(true);
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/listing/${listing.id}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — no-op */
    }
  };
  const metaParts: string[] = [];
  if (listing.bedrooms != null) metaParts.push(`${listing.bedrooms} Bed`);
  if (listing.size_sqft) metaParts.push(`${listing.size_sqft.toLocaleString()} sq ft`);
  if (!isSale && listing.pet_friendly === true) metaParts.push('Pet Friendly');
  metaParts.push(`via ${listing.source_site}`);

  const priceLabel = isSale
    ? `PKR ${listing.price.toLocaleString()}`
    : `PKR ${listing.price.toLocaleString()}/month`;

  const contactModalBody = isSale
    ? `Manzilo will send a message on your behalf asking about the sale price, title status, and viewing times for ${listing.title}.`
    : `Manzilo will send a message on your behalf asking about availability, pricing, and viewing times for ${listing.title}.`;

  return (
    <>
      <article className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md shadow-sm transition-shadow duration-state-change hover:shadow-md">
        <div className="flex flex-col gap-gutter-md sm:flex-row">
          {/* Property Image Placeholder */}
          <div
            className="flex h-24 w-full shrink-0 items-center justify-center rounded-md bg-light-surface-container text-light-on-surface-variant sm:w-28"
            aria-label="Property image placeholder"
          >
            <Home className="h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
          </div>

          <div className="flex flex-1 min-w-0 flex-col gap-gutter-xs">
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  {isSale && (
                    <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-tertiary-container px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-tertiary-container">
                      <Tag size={12} aria-hidden="true" />
                      For Sale
                    </span>
                  )}
                  {!isSale && (
                    <span className="inline-flex items-center rounded-full bg-info-container px-gutter-sm py-gutter-xs font-label text-label-md text-on-info-container">
                      For Rent
                    </span>
                  )}
                </div>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {listing.title}
                </h3>
              </div>
              <StatusBadge status={status} />
            </div>

            <p className="font-mono text-mono-md tabular-nums text-light-on-surface">
              {priceLabel}
            </p>

            <p className="font-body text-body-md text-light-on-surface-variant">
              {metaParts.join(' · ')}
            </p>
            <div className="mt-gutter-xs flex flex-wrap items-center gap-gutter-sm">
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(listing.id)}
                  aria-pressed={saved}
                  aria-label={saved ? 'Remove from saved listings' : 'Save this listing'}
                  className={clsx(
                    'inline-flex items-center gap-gutter-xs rounded-full border px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary',
                    saved
                      ? 'border-light-primary bg-light-primary-container text-light-on-primary-container'
                      : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-light-primary hover:text-light-on-surface'
                  )}
                >
                  <Heart size={13} aria-hidden="true" className={saved ? 'fill-current' : undefined} />
                  {saved ? 'Saved' : 'Save'}
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyLink}
                aria-label="Copy a link to this listing"
                className="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change hover:border-light-primary hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                {copied ? <Check size={13} aria-hidden="true" /> : <Link2 size={13} aria-hidden="true" />}
                {copied ? 'Link copied' : 'Share'}
              </button>
            </div>
          </div>
        </div>

        {/* Latest Reply Preview */}
        {inquiry?.latest_message && inquiry.status === 'replied' && (
          <div className="flex flex-col gap-gutter-xs rounded-md bg-success-container p-gutter-sm">
            <span className="font-label text-label-md text-on-success-container">Latest reply</span>
            <p className="font-body text-body-md text-on-success-container">
              &ldquo;{inquiry.latest_message.content.substring(0, 120)}
              {inquiry.latest_message.content.length > 120 ? '…' : ''}&rdquo;
            </p>
          </div>
        )}

        {/* Actions Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-light-outline-variant pt-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-md">
            {(status === 'not_contacted' || status === 'failed') && (
              <button
                type="button"
                onClick={handleContactClick}
                disabled={contactLoading}
                className={clsx(
                  'inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary',
                  contactLoading
                    ? 'cursor-not-allowed bg-light-surface-container text-light-on-surface-variant'
                    : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                )}
              >
                {contactLoading
                  ? 'Sending…'
                  : status === 'failed'
                    ? 'Retry inquiry'
                    : isSale
                      ? 'Contact seller'
                      : 'Contact this lister'}
              </button>
            )}

            {status === 'sent' && (
              <span className="inline-flex items-center justify-center rounded-full bg-info-container px-gutter-md py-gutter-sm font-label text-label-lg text-on-info-container">
                Inquiry sent
              </span>
            )}

            {status === 'replied' && inquiry?.id && (
              <Link
                href={`/conversation/${inquiry.id}`}
                className="inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container"
              >
                View conversation
              </Link>
            )}

            <Link
              href={`/listing/${listing.id}`}
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary hover:underline"
            >
              <span>View details</span>
            </Link>
          </div>
        </footer>
      </article>

      {showModal && (
        <Modal
          title={isSale ? 'Send inquiry to this seller?' : 'Send inquiry to this lister?'}
          body={contactModalBody}
          confirmLabel="Yes, send it"
          onConfirm={() => {
            setShowModal(false);
            onContact(listing);
          }}
          onCancel={() => setShowModal(false)}
        />
      )}
    </>
  );
}
