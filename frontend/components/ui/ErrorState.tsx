import { AlertCircle } from 'lucide-react';

interface Props {
  message?: string;
  onRetry?: () => void;
}

export default function ErrorState({
  message = 'Something went wrong. Check your connection and try again.',
  onRetry,
}: Props) {
  return (
    <div className="glass-panel flex flex-col items-center gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl text-center shadow-sm">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-error-container text-light-on-error-container">
        <AlertCircle size={22} />
      </div>
      <p className="max-w-md font-body text-body-lg text-pretty text-light-on-surface">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-light-primary-container"
        >
          Retry
        </button>
      )}
    </div>
  );
}
