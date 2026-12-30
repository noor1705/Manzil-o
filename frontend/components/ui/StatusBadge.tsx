import clsx from 'clsx';

type Status = 'not_contacted' | 'sent' | 'replied' | 'failed' | 'active' | 'pending';

const MAP: Record<Status, { label: string; className: string }> = {
  not_contacted: {
    label: 'Not contacted',
    className: 'bg-light-surface-container text-light-on-surface-variant',
  },
  sent: {
    label: 'Inquiry sent',
    className: 'bg-info-container text-on-info-container',
  },
  replied: {
    label: 'Reply received',
    className: 'bg-success-container text-on-success-container',
  },
  failed: {
    label: 'Send failed',
    className: 'bg-light-error-container text-light-on-error-container',
  },
  active: {
    label: 'Active',
    className: 'bg-success-container text-on-success-container',
  },
  pending: {
    label: 'Pending',
    className: 'bg-warning-container text-on-warning-container',
  },
};

export default function StatusBadge({ status, label }: { status: string; label?: string }) {
  const cfg = MAP[status as Status] ?? {
    label: status,
    className: 'bg-light-surface-container text-light-on-surface-variant',
  };
  return (
    <span
      role="status"
      className={clsx(
        'inline-flex shrink-0 items-center rounded-full px-gutter-sm py-gutter-xs',
        cfg.className
      )}
    >
      <span className="font-label text-label-md">{label ?? cfg.label}</span>
    </span>
  );
}
