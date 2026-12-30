'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function Modal({
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/40 backdrop-blur-xs p-gutter-lg"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        ref={ref}
        onClick={(e) => e.stopPropagation()}
        className="glass-panel flex w-full max-w-md flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg shadow-lg"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded-full p-1 text-light-on-surface-variant transition-colors hover:bg-light-surface-container-low hover:text-light-on-surface"
          >
            <X size={16} />
          </button>
        </div>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">{body}</p>
        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-low"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
