'use client';
import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import clsx from 'clsx';

interface Props {
  message: string;
  type?: 'success' | 'error';
  onClose: () => void;
  duration?: number;
}

export default function Toast({ message, type = 'success', onClose, duration = 3500 }: Props) {
  useEffect(() => {
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [onClose, duration]);

  return (
    <div
      role="status"
      className={clsx(
        'fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-gutter-sm rounded-lg border px-gutter-md py-gutter-sm shadow-lg backdrop-blur-md',
        type === 'success'
          ? 'border-success/20 bg-success-container/95 text-on-success-container'
          : 'border-light-error/30 bg-light-error-container/95 text-light-on-error-container'
      )}
    >
      {type === 'success' ? (
        <CheckCircle2 size={18} className="shrink-0 text-success" />
      ) : (
        <AlertCircle size={18} className="shrink-0 text-light-error" />
      )}
      <span className="flex-1 font-label text-label-lg">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="shrink-0 rounded-full p-1 opacity-70 transition-opacity hover:opacity-100"
      >
        <X size={14} />
      </button>
    </div>
  );
}
