'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Clock, Send, Loader2, MessageSquare, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { api, type ConversationDetail } from '@/lib/api';
import TopBar from '@/components/ui/TopBar';
import LoadingDots from '@/components/ui/LoadingDots';
import StatusBadge from '@/components/ui/StatusBadge';
import Toast from '@/components/ui/Toast';

export default function ConversationPage() {
  const { inquiry_id } = useParams<{ inquiry_id: string }>();
  const router = useRouter();
  const [data, setData] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [relayError, setRelayError] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api.conversation.get(inquiry_id);
      setData(d);
      setError('');
    } catch {
      setError("This inquiry couldn't be found. It may have been removed or already answered.");
    } finally {
      setLoading(false);
    }
  }, [inquiry_id]);

  useEffect(() => {
    let active = true;
    api.conversation
      .get(inquiry_id)
      .then((d) => {
        if (active) {
          setData(d);
          setError('');
        }
      })
      .catch(() => {
        if (active) {
          setError(
            "This inquiry couldn't be found. It may have been removed or already answered."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    pollRef.current = setInterval(() => {
      void load();
    }, 5000);
    return () => {
      active = false;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [inquiry_id, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [data?.messages]);

  async function sendReply() {
    if (!reply.trim() || sending) return;
    setSending(true);
    setRelayError(false);
    try {
      await api.conversation.reply(inquiry_id, reply.trim());
      setReply('');
      await load();
      setToast({ message: 'Reply sent via WhatsApp.', type: 'success' });
    } catch {
      setRelayError(true);
      setToast({
        message: "Your reply couldn't be sent. Check your connection and try again.",
        type: 'error',
      });
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col luminous-bg">
        <TopBar variant="customer" />
        <div className="flex flex-1 items-center justify-center p-gutter-lg">
          <LoadingDots text="Loading conversation…" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col luminous-bg">
        <TopBar variant="customer" />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-gutter-lg py-gutter-xl">
          <section className="glass-panel flex w-full flex-col items-center gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl text-center shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-error-container text-light-on-error-container">
              <AlertCircle size={22} />
            </div>
            <p className="max-w-md font-body text-body-lg text-pretty text-light-on-surface">
              {error}
            </p>
            <button
              type="button"
              onClick={() => router.push('/chat')}
              className="inline-flex items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container"
            >
              Back to search
            </button>
          </section>
        </main>
      </div>
    );
  }

  const messages = data?.messages ?? [];
  const noReply = messages.filter((m) => m.sender !== 'system').length <= 1;

  return (
    <div className="min-h-screen flex flex-col luminous-bg">
      <TopBar variant="customer" />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-gutter-lg px-gutter-lg pt-gutter-lg pb-36">
        {/* Contextual Thread Header */}
        <section className="flex flex-col gap-gutter-md">
          <div>
            <Link
              href="/chat"
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary hover:underline"
            >
              <span aria-hidden="true">←</span>
              <span>Back to search</span>
            </Link>
          </div>

          <div className="glass-panel flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-md shadow-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                {data?.listing?.title}
              </h1>
              <div className="flex items-center gap-gutter-xs text-light-on-surface-variant">
                <MessageSquare size={15} className="text-success" aria-hidden="true" />
                <span className="font-body text-body-md">Relayed via WhatsApp</span>
              </div>
            </div>

            <StatusBadge status="active" label="Active conversation" />
          </div>
        </section>

        {/* Thread */}
        {noReply && messages.length === 0 ? (
          <section className="glass-panel flex flex-col items-center gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl text-center shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface-variant">
              <Clock size={22} />
            </div>
            <p className="max-w-md font-body text-body-md text-pretty text-light-on-surface">
              No reply yet. Manzilo sent your inquiry and is waiting to hear back. You&apos;ll be notified here and on WhatsApp the moment they respond.
            </p>
          </section>
        ) : (
          <section className="flex flex-col gap-gutter-md">
            {messages.map((msg) => {
              if (msg.sender === 'system') {
                return (
                  <p
                    key={msg.id}
                    className="text-center font-body text-label-md tabular-nums text-light-on-surface-variant"
                  >
                    {msg.content}
                  </p>
                );
              }
              const isOutgoing = msg.sender === 'customer';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-gutter-xs ${isOutgoing ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`flex max-w-lg flex-col gap-gutter-xs rounded-lg px-gutter-md py-gutter-sm shadow-sm ${
                      isOutgoing
                        ? 'bg-light-primary text-light-on-primary'
                        : 'glass-panel border border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    <p className="whitespace-pre-wrap font-body text-body-md text-pretty">
                      {msg.content}
                    </p>
                    <span
                      className={`self-end font-mono text-label-md tabular-nums ${
                        isOutgoing ? 'text-light-on-primary/80' : 'text-light-on-surface-variant'
                      }`}
                    >
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  {isOutgoing && (
                    <span className="font-body text-label-md text-light-on-surface-variant">
                      Sent by Manzilo on your behalf
                    </span>
                  )}
                </div>
              );
            })}

            {noReply && (
              <div className="glass-panel mt-gutter-sm flex flex-col items-center gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-lg text-center shadow-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface-variant">
                  <Clock size={18} />
                </div>
                <p className="max-w-md font-body text-body-md text-pretty text-light-on-surface-variant">
                  No reply yet — Manzilo is waiting to hear back and will notify you on WhatsApp the moment they respond.
                </p>
              </div>
            )}

            {relayError && (
              <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-light-error bg-light-error-container p-gutter-md">
                <div className="flex items-center gap-gutter-sm text-light-on-error-container">
                  <AlertCircle size={18} className="shrink-0" />
                  <p className="font-body text-body-md">
                    This message couldn&apos;t be delivered. Check your connection and try again.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={sendReply}
                  className="inline-flex items-center justify-center rounded-full bg-light-error px-gutter-md py-gutter-xs font-label text-label-md text-light-on-error"
                >
                  Retry
                </button>
              </div>
            )}

            <div ref={bottomRef} />
          </section>
        )}
      </main>

      {/* Bottom Reply Input */}
      <footer className="fixed inset-x-0 bottom-0 z-20 glass-header border-t border-light-outline-variant">
        <div className="mx-auto flex max-w-3xl flex-col gap-gutter-xs px-gutter-lg py-gutter-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendReply();
            }}
            className="flex items-center gap-gutter-sm rounded-full border border-light-outline-variant bg-light-surface-container-low/90 py-gutter-xs pl-gutter-md pr-gutter-xs"
          >
            <label htmlFor="c2-reply-input" className="sr-only">
              Type a reply to send via WhatsApp
            </label>
            <input
              id="c2-reply-input"
              type="text"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Type a reply to send via WhatsApp..."
              disabled={sending}
              className="flex-1 border-0 bg-transparent font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={sending || !reply.trim()}
              aria-label="Send reply"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-primary-container text-light-on-primary-container transition-colors duration-state-change hover:bg-light-primary disabled:opacity-40"
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
          <p className="text-center font-body text-label-md text-light-on-surface-variant">
            Your reply will be sent directly to the lister on WhatsApp.
          </p>
        </div>
      </footer>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
