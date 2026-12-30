import { type LucideIcon } from 'lucide-react';

interface Props {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export default function EmptyState({ icon: Icon, title, description, action }: Props) {
  return (
    <div className="glass-panel flex flex-col items-center justify-center gap-gutter-md rounded-lg border border-light-outline-variant p-gutter-xl text-center shadow-sm">
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface-variant">
          <Icon className="h-6 w-6" strokeWidth={1.75} />
        </div>
      )}
      <p className="font-title text-title-md text-light-on-surface">{title}</p>
      {description && (
        <p className="max-w-md font-body text-body-md text-pretty text-light-on-surface-variant">
          {description}
        </p>
      )}
      {action}
    </div>
  );
}
