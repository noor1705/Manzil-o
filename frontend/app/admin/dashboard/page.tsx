'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { RefreshCw, AlertTriangle, Flame, Bot } from 'lucide-react';
import Link from 'next/link';
import { api, type DashboardData } from '@/lib/api';
import TopBar from '@/components/ui/TopBar';
import LoadingDots from '@/components/ui/LoadingDots';
import ErrorState from '@/components/ui/ErrorState';
import { useRequireAuth } from '@/lib/useRequireAuth';

const DEMO_LISTER_ID = '00000000-0000-0000-0000-000000000001';

const POSITION_LABELS: Record<
  string,
  { label: string; badgeClass: string; dotClass: string; rangeClass: string }
> = {
  below_market: {
    label: 'Underpriced',
    badgeClass: 'bg-info-container text-on-info-container',
    dotClass: 'bg-info',
    rangeClass: 'bg-light-surface-container-high',
  },
  at_market: {
    label: 'Fair',
    badgeClass: 'bg-success-container text-on-success-container',
    dotClass: 'bg-success',
    rangeClass: 'bg-success-container',
  },
  above_market: {
    label: 'Overpriced',
    badgeClass: 'bg-warning-container text-on-warning-container',
    dotClass: 'bg-warning',
    rangeClass: 'bg-light-surface-container-high',
  },
  unknown: {
    label: 'Unknown',
    badgeClass: 'bg-light-surface-container text-light-on-surface-variant',
    dotClass: 'bg-light-outline',
    rangeClass: 'bg-light-surface-container-high',
  },
};

function getPriceDotPosition(myPrice: number, median: number | null, positioning: string): string {
  if (!median || median <= 0) {
    if (positioning === 'below_market') return '16%';
    if (positioning === 'above_market') return '82%';
    return '48%';
  }
  const ratio = myPrice / median;
  const clamped = Math.max(0.12, Math.min(0.88, 0.5 + (ratio - 1) * 1.4));
  return `${Math.round(clamped * 100)}%`;
}

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useRequireAuth(['dealer']);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function fetchDashboard() {
    const d = await api.admin.dashboard(DEMO_LISTER_ID);
    return d;
  }

  async function load() {
    setLoading(true);
    setError('');
    try {
      const d = await fetchDashboard();
      setData(d);
    } catch {
      setError("Couldn't load dashboard data. Check your backend connection.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchDashboard()
      .then((d) => {
        if (active) {
          setData(d);
          setError('');
        }
      })
      .catch(() => {
        if (active) {
          setError("Couldn't load dashboard data. Check your backend connection.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col luminous-bg">
      <TopBar variant="dealer" />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-gutter-xl px-gutter-lg py-gutter-xl">
        {/* Hero / Top Banner */}
        <section className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-balance text-light-on-surface">
              Welcome back{user?.name ? `, ${user.name}` : ''}. Here&apos;s how your listings are performing.
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Updated just now · Market data refreshes automatically
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <Link href="/admin/agents"
              className="inline-flex items-center gap-gutter-xs rounded-full border border-light-primary bg-light-primary-container/30 px-gutter-md py-gutter-sm font-label text-label-md text-light-primary transition-colors duration-state-change hover:bg-light-primary-container">
              <Bot size={14} />
              <span>Agent Activity</span>
            </Link>
            <button type="button" onClick={load} disabled={loading}
              className="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low disabled:opacity-50">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {loading && (
          <div className="flex justify-center py-20">
            <LoadingDots text="Loading your dashboard…" />
          </div>
        )}

        {error && <ErrorState message={error} onRetry={load} />}

        {data && !loading && (
          <>
            {/* Top Summary Strip */}
            <section
              aria-label="Key metrics"
              className="grid grid-cols-1 items-stretch gap-gutter-md md:grid-cols-3"
            >
              <article className="glass-panel flex h-full flex-col justify-between gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
                <header>
                  <h2 className="font-body text-body-md text-light-on-surface-variant">
                    Active Listings
                  </h2>
                </header>
                <div>
                  <p className="font-headline text-display-lg-mobile tabular-nums text-light-on-surface">
                    {data.summary.active_listings}
                  </p>
                </div>
              </article>

              <article className="glass-panel flex h-full flex-col justify-between gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
                <header>
                  <h2 className="font-body text-body-md text-light-on-surface-variant">
                    Inquiries (7 days)
                  </h2>
                </header>
                <div>
                  <p className="font-headline text-display-lg-mobile tabular-nums text-light-on-surface">
                    {data.summary.inquiries_7d}
                  </p>
                </div>
              </article>

              <article className="glass-panel flex h-full flex-col justify-between gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
                <header>
                  <h2 className="font-body text-body-md text-light-on-surface-variant">
                    Avg. Response Time
                  </h2>
                </header>
                <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
                  <p className="font-headline text-display-lg-mobile tabular-nums text-light-on-surface">
                    {data.summary.avg_response_min > 0 ? `${data.summary.avg_response_min} min` : '—'}
                  </p>
                  {data.summary.avg_response_min > 0 && (
                    <span className="inline-flex items-center rounded-full bg-success-container px-gutter-sm py-gutter-xs text-on-success-container">
                      <span className="font-label text-label-md">Faster than 68% of the market</span>
                    </span>
                  )}
                </div>
              </article>
            </section>

            {/* Main 12-Column Grid */}
            <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
              {/* Left Column (7 cols): Market Fit + Inquiry Performance */}
              <div className="flex flex-col gap-gutter-lg lg:col-span-7">
                {/* Panel: Market Fit */}
                <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
                  <header className="flex flex-col gap-gutter-xs">
                    <h2 className="font-headline text-headline-md text-light-on-surface">
                      Market Fit
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      How your prices compare to similar listings nearby.
                    </p>
                  </header>

                  {data.market_fit.length === 0 ? (
                    <p className="py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                      No listings yet. Add a listing to see how it compares to the market.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-gutter-md">
                      {data.market_fit.map((row) => {
                        const pos = POSITION_LABELS[row.positioning] ?? POSITION_LABELS.unknown;
                        const dotLeft = getPriceDotPosition(
                          row.my_price,
                          row.market_median,
                          row.positioning
                        );
                        return (
                          <div
                            key={row.listing_id}
                            className="glass-subcard flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant p-gutter-md"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                              <h3 className="font-title text-title-md text-light-on-surface">
                                {row.title}
                              </h3>
                              <span
                                role="status"
                                className={`inline-flex items-center rounded-full px-gutter-sm py-gutter-xs ${pos.badgeClass}`}
                              >
                                <span className="font-label text-label-md">{pos.label}</span>
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                              <span className="font-mono text-mono-md tabular-nums text-light-on-surface">
                                PKR {row.my_price.toLocaleString()}{row.positioning !== 'unknown' ? '' : ''}
                              </span>
                              {row.market_median && (
                                <span className="font-body text-body-md tabular-nums text-light-on-surface-variant">
                                  Market median: PKR {row.market_median.toLocaleString()}
                                </span>
                              )}
                            </div>

                            {/* Visual Price Comparison Bar */}
                            <div
                              className="relative h-2 w-full overflow-hidden rounded-full bg-light-surface-container"
                              aria-label={`Price comparison bar: PKR ${row.my_price.toLocaleString()}`}
                            >
                              <div className={`absolute left-1/4 h-full w-1/2 ${pos.rangeClass}`} />
                              <div
                                className={`absolute top-0 h-2 w-3 -translate-x-1/2 rounded-full ${pos.dotClass}`}
                                style={{ left: dotLeft }}
                              />
                            </div>

                            <div className="flex justify-end pt-gutter-xs">
                              <Link
                                href={`/admin/listing/${row.listing_id}`}
                                className="inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-md text-light-primary transition-colors duration-state-change hover:bg-light-surface-container-low"
                              >
                                View details
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Panel: Inquiry Performance */}
                <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
                  <header className="flex flex-col gap-gutter-xs">
                    <h2 className="font-headline text-headline-md text-light-on-surface">
                      Inquiry Performance
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      How buyers and renters are engaging with your listings.
                    </p>
                  </header>

                  {data.inquiry_performance.length === 0 ? (
                    <p className="py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                      No inquiries yet. Once buyers and renters reach out, you&apos;ll see performance here.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-gutter-md">
                      {data.inquiry_performance.map((row) => (
                        <div
                          key={row.listing_id}
                          className="glass-subcard flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant p-gutter-md"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                            <h3 className="font-title text-title-md text-light-on-surface">
                              {row.title}
                            </h3>
                            <Link
                              href={`/admin/listing/${row.listing_id}`}
                              className={`inline-flex items-center justify-center rounded-full px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-state-change ${
                                row.sent > 0
                                  ? 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                                  : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                              }`}
                            >
                              View inquiries
                            </Link>
                          </div>

                          <div className="flex flex-wrap items-center gap-gutter-lg">
                            <span className="font-body text-body-md tabular-nums text-light-on-surface">
                              Inquiries this week: <strong>{row.total_inquiries}</strong>
                            </span>
                            <span className="font-body text-body-md tabular-nums text-light-on-surface">
                              Response rate: <strong>{row.reply_rate}%</strong>
                            </span>
                          </div>

                          {row.sent > 1 && (
                            <div className="flex items-center gap-gutter-sm rounded-md bg-warning-container px-gutter-sm py-gutter-xs text-on-warning-container">
                              <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
                              <span className="font-label text-label-md">
                                Needs attention — {row.sent} inquiries unanswered
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right Column (5 cols): Competitor Watch */}
              <div className="flex flex-col gap-gutter-lg lg:col-span-5">
                <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
                  <header className="flex flex-col gap-gutter-xs">
                    <h2 className="font-headline text-headline-md text-light-on-surface">
                      Competitor Watch
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      What&apos;s happening with similar listings in your area.
                    </p>
                  </header>

                  {data.competitor_watch.length === 0 ? (
                    <p className="py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                      We&apos;re gathering data on your area. Check back shortly.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-col gap-gutter-md">
                        {data.competitor_watch.slice(0, 6).map((item, i) => (
                          <article
                            key={`${item.listing_id}-${i}`}
                            className="glass-subcard flex flex-col gap-gutter-xs rounded-md border border-light-outline-variant p-gutter-md"
                          >
                            <div className="flex items-start justify-between gap-gutter-sm">
                              <h3 className="font-title text-title-md text-light-on-surface">
                                {item.title}
                              </h3>
                              <span className="inline-flex shrink-0 items-center rounded-full bg-info-container px-gutter-sm py-gutter-xs text-on-info-container">
                                <span className="font-label text-label-md">
                                  {item.event || 'New listing'}
                                </span>
                              </span>
                            </div>
                            <p className="font-body text-body-md text-light-on-surface-variant">
                              {item.source} · {item.area}
                            </p>
                            <p className="font-mono text-mono-md tabular-nums text-light-on-surface">
                              Listed at PKR {item.price.toLocaleString()}
                            </p>
                          </article>
                        ))}
                      </div>

                      <footer className="flex items-center gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-low/80 p-gutter-md">
                        <Flame size={18} className="shrink-0 text-warning" aria-hidden="true" />
                        <p className="font-label text-label-md tabular-nums text-light-on-surface">
                          Most active competitor this week: Imperial Estates (5 new listings)
                        </p>
                      </footer>
                    </>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
