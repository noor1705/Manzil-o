import clsx from 'clsx';

interface Props {
  role: 'user' | 'agent';
  content: string;
  timestamp?: string;
}

export default function MessageBubble({ role, content, timestamp }: Props) {
  const isUser = role === 'user';

  return (
    <div className={clsx('flex flex-col gap-gutter-xs', isUser ? 'items-end' : 'items-start')}>
      <div
        className={clsx(
          'max-w-xl rounded-lg px-gutter-md py-gutter-sm font-body text-body-md whitespace-pre-wrap shadow-sm',
          isUser
            ? 'bg-light-primary text-light-on-primary'
            : 'glass-panel border border-light-outline-variant text-light-on-surface'
        )}
      >
        <p className="text-pretty">{content}</p>
        {timestamp && (
          <p
            className={clsx(
              'mt-gutter-xs text-right font-mono text-label-sm tabular-nums',
              isUser ? 'text-light-on-primary/80' : 'text-light-on-surface-variant'
            )}
          >
            {timestamp}
          </p>
        )}
      </div>
    </div>
  );
}
