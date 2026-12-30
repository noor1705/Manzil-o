'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, Inbox, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { api, type ConversationDetail } from '@/lib/api';
import TopBar from '@/components/ui/TopBar';
import LoadingDots from '@/components/ui/LoadingDots';
import StatusBadge from '@/components/ui/StatusBadge';
import Toast from '@/components/ui/Toast';

const QUICK_REPLIES = [
  {
    label: 'Yes, still available',
    text: "Yes, it's still available. You can view it this weekend.",
  },
  {
    label: 'No longer available',
    text: 'Sorry, this listing is no longer available.',
  },
  {
    label: 'Please share your contact number',
    text: 'Could you please share your contact number and preferred move-in date?',
  },
];

export default function AdminReplyPage() {
  const { inquiry_id } = useParams<{ inquiry_id: string }>();
  const [data, setData] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const d = await api.conversation.get(inquiry_id);
    setData(d);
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
    return () => {
      active = false;
    };
  }, [inquiry_id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [data]);

  async function sendReply() {
    if (!reply.trim() || sending) return;
    setSending(true);
    setSendError(false);
    try {
      await api.admin.reply(inquiry_id, reply.trim());
      setSent(true);
      setReply('');
      await load();
      setToast({
        message: 'Reply sent. The customer has been notified on WhatsApp.',
        type: 'success',
      });
    } catch {
      setSendError(true);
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
        <TopBar variant="dealer" />
        <div className="flex flex-1 items-center justify-center p-gutter-lg">
          <LoadingDots text="Loading conversation…" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col luminous-bg">
        <TopBar variant="dealer" />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-gutter-lg py-gutter-xl">
          <section className="glass-panel flex w-full flex-col items-center gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl text-center shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface-variant">
              <Inbox size={22} />
            </div>
            <p className="max-w-md font-body text-body-lg text-pretty text-light-on-surface">
              {error}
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

  const messages = data?.messages ?? [];
  const listerMessages = messages.filter((m) => m.sender === 'lister');
  const incomingMessages = messages.filter((m) => m.sender === 'customer' || m.sender === 'system');
  const isReplied = sent || data?.inquiry?.status === 'replied' || listerMessages.length > 0;

  return (
    <div className="min-h-screen flex flex-col luminous-bg">
      <TopBar variant="dealer" />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-gutter-lg px-gutter-lg py-gutter-xl">
        {/* Back Link */}
        <div>
          <Link
            href={
              data?.listing?.id ? `/admin/listing/${data.listing.id}` : '/admin/dashboard'
            }
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary hover:underline"
          >
            <span aria-hidden="true">←</span>
            <span>Back to listing</span>
          </Link>
        </div>

        {/* Header Card */}
        <section className="glass-panel flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg tabular-nums text-light-on-surface">
              Reply to Customer
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Re: {data?.listing?.title}
            </p>
          </div>

          <StatusBadge
            status={isReplied ? 'replied' : 'pending'}
            label={isReplied ? 'Replied' : 'Pending'}
          />
        </section>

        {/* Conversation Thread */}
        <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
          {incomingMessages.map((msg) => (
            <div key={msg.id} className="flex flex-col items-start gap-gutter-xs">
              <div className="flex max-w-lg flex-col gap-gutter-xs rounded-lg border border-light-outline-variant bg-light-surface-container-low/90 px-gutter-md py-gutter-sm">
                <p className="whitespace-pre-wrap font-body text-body-md text-pretty text-light-on-surface">
                  {msg.content}
                </p>
                <span className="self-end font-mono text-label-md tabular-nums text-light-on-surface-variant">
                  {new Date(msg.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <span className="font-body text-label-md text-light-on-surface-variant">
                Sent via Manzilo
              </span>
            </div>
          ))}

          {listerMessages.map((msg) => (
            <div key={msg.id} className="flex flex-col items-end gap-gutter-xs">
              <div className="flex max-w-lg flex-col gap-gutter-xs rounded-lg bg-light-primary px-gutter-md py-gutter-sm text-light-on-primary shadow-sm">
                <p className="whitespace-pre-wrap font-body text-body-md text-pretty">
                  {msg.content}
                </p>
                <span className="self-end font-mono text-label-md tabular-nums text-light-on-primary/80">
                  {new Date(msg.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </div>
          ))}

          {sent && (
            <div className="flex items-center gap-gutter-sm rounded-md bg-success-container px-gutter-md py-gutter-sm text-on-success-container">
              <CheckCircle2 size={18} className="shrink-0 text-success" aria-hidden="true" />
              <span className="font-label text-label-lg">
                Reply sent. The customer has been notified on WhatsApp.
              </span>
            </div>
          )}

          {sendError && (
            <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container">
              <div className="flex items-center gap-gutter-sm">
                <AlertCircle size={18} className="shrink-0" aria-hidden="true" />
                <span className="font-body text-body-md">
                  Your reply couldn&apos;t be sent. Check your connection and try again.
                </span>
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

        {/* Reply Compose Area */}
        <section className="glass-panel flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm">
          {/* Quick-reply suggestion chips */}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {QUICK_REPLIES.map((qr) => (
              <button
                key={qr.label}
                type="button"
                onClick={() => {
                  setReply(qr.text);
                  textareaRef.current?.focus();
                }}
                className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface transition-colors duration-state-change hover:border-light-primary hover:bg-light-surface-container-low"
              >
                {qr.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendReply();
            }}
            className="flex flex-col gap-gutter-md"
          >
            <label htmlFor="a3-reply-textarea" className="sr-only">
              Type your reply
            </label>
            <textarea
              ref={textareaRef}
              id="a3-reply-textarea"
              rows={3}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Type your reply..."
              disabled={sending}
              className="w-full rounded-md border border-light-outline-variant bg-light-surface/80 px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary disabled:opacity-50"
            />

            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Your reply will be sent to the customer via WhatsApp automatically.
              </p>

              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container disabled:opacity-40"
              >
                {sending && <Loader2 size={16} className="animate-spin" />}
                <span>{sending ? 'Sending…' : 'Send reply'}</span>
              </button>
            </div>
          </form>
        </section>
      </main>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
