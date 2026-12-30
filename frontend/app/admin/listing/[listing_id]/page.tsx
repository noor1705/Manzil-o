'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Clock, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { api, type ListingDetail } from '@/lib/api';
import TopBar from '@/components/ui/TopBar';
import LoadingDots from '@/components/ui/LoadingDots';
import StatusBadge from '@/components/ui/StatusBadge';

export default function AdminListingDetailPage() {
  const { listing_id } = useParams<{ listing_id: string }>();
  const [data, setData] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin
      .listing(listing_id)
      .then(setData)
      .catch(() => setError('Could not load listing data.'))
      .finally(() => setLoading(false));
  }, [listing_id]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col luminous-bg">
        <TopBar variant="dealer" />
        <div className="flex flex-1 items-center justify-center p-gutter-lg">
          <LoadingDots text="Loading listing data…" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col luminous-bg">
        <TopBar variant="dealer" />
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-gutter-lg py-gutter-xl">
          <section className="glass-panel flex w-full max-w-md flex-col items-center gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl text-center shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-error-container text-light-on-error-container">
              <AlertCircle size={22} />
            </div>
            <p className="font-body text-body-lg text-light-on-surface">
              {error || 'Listing not found.'}
            </p>
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container"
            >
              Back to dashboard
            </Link>
          </section>
        </main>
      </div>
    );
  }

  const l = data.listing;
  const isSale = l.listing_type === 'sale';
  const mi = data.market_intel;
  const summaryParts: string[] = [];
  if (l.bedrooms != null) summaryParts.push(`${l.bedrooms} Bed`);
  if (l.size_sqft) summaryParts.push(`${l.size_sqft.toLocaleString()} sq ft`);
  if (!isSale && l.pet_friendly === true) summaryParts.push('Pet Friendly');

  // Prepare SVG price chart geometry when at least 2 price history points exist
  const phPoints = data.price_history ?? [];
  const hasChart = phPoints.length >= 2;
  const minPrice = hasChart ? Math.min(...phPoints.map((p) => p.price)) : 0;
  const maxPrice = hasChart ? Math.max(...phPoints.map((p) => p.price)) : 0;
  const padMin = hasChart ? Math.max(0, minPrice - 10000) : 0;
  const padMax = hasChart ? maxPrice + 10000 : 100000;
  const midPrice = Math.round((padMin + padMax) / 2);

  const svgCoords = phPoints.map((p, idx) => {
    const x =
      phPoints.length === 1 ? 194 : 72 + (idx * (316 - 72)) / Math.max(1, phPoints.length - 1);
    const ratio = padMax === padMin ? 0.5 : (p.price - padMin) / (padMax - padMin);
    const y = 112 - ratio * (112 - 24);
    return { x, y, date: p.date, price: p.price };
  });

  return (
    <div className="min-h-screen flex flex-col luminous-bg">
      <TopBar variant="dealer" />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-gutter-xl px-gutter-lg py-gutter-xl">
        {/* Contextual Listing Header */}
        <section className="flex flex-col gap-gutter-md">
          <div>
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary hover:underline"
            >
              <span aria-hidden="true">←</span>
              <span>Back to Dashboard</span>
            </Link>
          </div>

          <div className="glass-panel flex flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm md:flex-row md:items-center">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-balance text-light-on-surface">
                  {l.title}
                </h1>
                <StatusBadge status="active" />
              </div>
              {summaryParts.length > 0 && (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {summaryParts.join(' · ')}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-col gap-gutter-xs md:items-end">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {isSale ? 'Asking Price' : 'Asking Rent'}
              </span>
              <p className="font-mono text-headline-md tabular-nums text-light-on-surface">
                PKR {l.price.toLocaleString()}{isSale ? '' : '/month'}
              </p>
            </div>
          </div>
        </section>

        {/* Grid: Price History (Left 5 cols) + Competitor Comparison (Right 7 cols) */}
        <div className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-12">
          {/* Price History */}
          <section className="glass-panel flex flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm lg:col-span-5">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Price History
              </h2>
              <span className="font-mono text-label-md tabular-nums text-light-on-surface-variant">
                Last 30 days
              </span>
            </header>

            {!hasChart ? (
              <div className="flex flex-1 items-center justify-center py-gutter-lg">
                <p className="text-center font-body text-body-md text-light-on-surface-variant">
                  No price history yet — check back after your first week live.
                </p>
              </div>
            ) : (
              <>
                <div className="w-full py-gutter-md">
                  <svg
                    viewBox="0 0 360 150"
                    className="h-40 w-full overflow-visible"
                    role="img"
                    aria-label="Price history line chart"
                  >
                    <line
                      x1="48"
                      y1="24"
                      x2="340"
                      y2="24"
                      className="text-light-outline-variant"
                      stroke="currentColor"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1="48"
                      y1="68"
                      x2="340"
                      y2="68"
                      className="text-light-outline-variant"
                      stroke="currentColor"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1="48"
                      y1="112"
                      x2="340"
                      y2="112"
                      className="text-light-outline-variant"
                      stroke="currentColor"
                      strokeWidth="1"
                    />

                    <text x="0" y="28" className="fill-light-on-surface-variant font-mono text-label-md">
                      {Math.round(padMax / 1000)}k
                    </text>
                    <text x="0" y="72" className="fill-light-on-surface-variant font-mono text-label-md">
                      {Math.round(midPrice / 1000)}k
                    </text>
                    <text x="0" y="116" className="fill-light-on-surface-variant font-mono text-label-md">
                      {Math.round(padMin / 1000)}k
                    </text>

                    <polyline
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-light-primary"
                      points={svgCoords.map((c) => `${c.x},${c.y}`).join(' ')}
                    />

                    {svgCoords.map((c, idx) => (
                      <g key={idx}>
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r="5"
                          className="fill-light-primary stroke-light-surface-container-lowest"
                          strokeWidth="2"
                        />
                        {(idx === 0 || idx === svgCoords.length - 1 || idx === Math.floor(svgCoords.length / 2)) && (
                          <text
                            x={c.x - 16}
                            y="136"
                            className="fill-light-on-surface-variant font-body text-label-md"
                          >
                            {new Date(c.date).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </text>
                        )}
                      </g>
                    ))}
                  </svg>
                </div>

                <p className="border-t border-light-outline-variant pt-gutter-sm font-body text-body-md text-light-on-surface-variant">
                  {minPrice === maxPrice
                    ? 'Your price has stayed steady over the last 30 days.'
                    : `Price ranged between PKR ${minPrice.toLocaleString()} and PKR ${maxPrice.toLocaleString()}.`}
                </p>
              </>
            )}
          </section>

          {/* Competitor Comparison */}
          <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm lg:col-span-7">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                How You Compare
              </h2>
              <span className="font-label text-label-md text-light-on-surface-variant">
                Nearby in {mi?.area || l.area}
              </span>
            </header>

            {mi ? (
              <>
                {mi.summary_text && (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {mi.summary_text}
                  </p>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-light-outline-variant">
                        <th className="py-gutter-sm pr-gutter-md font-label text-label-md text-light-on-surface-variant">
                          Listing
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                          Source
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                          Price
                        </th>
                        <th className="py-gutter-sm pl-gutter-md text-right font-label text-label-md text-light-on-surface-variant">
                          Beds
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      <tr className="bg-light-surface-container-low/80">
                        <td className="py-gutter-md pr-gutter-md font-title text-body-md text-light-on-surface">
                          <strong>{l.title} (Yours)</strong>
                        </td>
                        <td className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface-variant">
                          Your Listing
                        </td>
                        <td className="px-gutter-md py-gutter-md font-mono text-mono-md tabular-nums text-light-on-surface">
                          PKR {l.price.toLocaleString()}
                        </td>
                        <td className="py-gutter-md pl-gutter-md text-right font-body text-body-md tabular-nums text-light-on-surface">
                          {l.bedrooms ?? '—'}
                        </td>
                      </tr>
                      {mi.competitor_listings?.slice(0, 4).map((comp) => (
                        <tr key={comp.id}>
                          <td className="max-w-[200px] truncate py-gutter-md pr-gutter-md font-body text-body-md text-light-on-surface">
                            {comp.title}
                          </td>
                          <td className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface-variant">
                            {comp.source_site}
                          </td>
                          <td className="px-gutter-md py-gutter-md font-mono text-mono-md tabular-nums text-light-on-surface">
                            PKR {comp.price.toLocaleString()}
                          </td>
                          <td className="py-gutter-md pl-gutter-md text-right font-body text-body-md tabular-nums text-light-on-surface">
                            {comp.bedrooms ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="border-t border-light-outline-variant pt-gutter-sm font-body text-body-md tabular-nums text-light-on-surface-variant">
                  Market range: PKR {mi.price_range.min.toLocaleString()} –{' '}
                  {mi.price_range.max.toLocaleString()}{isSale ? '' : '/mo'}
                </p>
              </>
            ) : (
              <p className="py-gutter-lg font-body text-body-md text-light-on-surface-variant">
                Market comparison data is currently being gathered for this listing.
              </p>
            )}
          </section>
        </div>

        {/* Section: Inquiry Log */}
        <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface">Inquiries</h2>
            <span className="font-label text-label-md tabular-nums text-light-on-surface-variant">
              {data.inquiries.length} {data.inquiries.length === 1 ? 'inquiry' : 'inquiries'}
            </span>
          </header>

          {data.inquiries.length === 0 ? (
            <p className="py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
              No inquiries on this listing yet.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {data.inquiries.map((inq, i) => {
                const isReplied = inq.status === 'replied';
                return (
                  <div
                    key={inq.id}
                    className="glass-subcard flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant p-gutter-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                      <div className="flex flex-wrap items-center gap-gutter-md">
                        <span className="font-title text-title-md tabular-nums text-light-on-surface">
                          Customer #{100 + i}
                        </span>
                        <span className="font-body text-body-md tabular-nums text-light-on-surface-variant">
                          {new Date(inq.sent_at).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}{' '}
                          at{' '}
                          {new Date(inq.sent_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <StatusBadge
                          status={isReplied ? 'replied' : 'pending'}
                          label={isReplied ? 'Replied' : 'Pending'}
                        />
                      </div>

                      <Link
                        href={`/admin/reply/${inq.id}`}
                        className={
                          isReplied
                            ? 'inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low'
                            : 'inline-flex items-center justify-center rounded-full bg-light-primary px-gutter-md py-gutter-xs font-label text-label-md text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container'
                        }
                      >
                        {isReplied ? 'View conversation' : 'Reply'}
                      </Link>
                    </div>

                    {!isReplied && (
                      <div className="flex items-center gap-gutter-sm rounded-md bg-warning-container px-gutter-sm py-gutter-xs text-on-warning-container">
                        <Clock size={16} className="shrink-0" aria-hidden="true" />
                        <span className="font-label text-label-md">
                          No response yet — consider replying soon
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
