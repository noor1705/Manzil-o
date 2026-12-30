export default function LoadingDots({ text = 'Manzilo is thinking…' }: { text?: string }) {
  return (
    <div className="glass-panel inline-flex items-center gap-gutter-sm rounded-lg border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface-variant">
      <span>{text}</span>
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-light-primary"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </span>
    </div>
  );
}
