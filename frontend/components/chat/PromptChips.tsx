interface Props {
  chips: string[];
  onSelect: (text: string) => void;
}

export default function PromptChips({ chips, onSelect }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
      {chips.map((chip) => (
        <button
          key={chip}
          type="button"
          onClick={() => onSelect(chip)}
          className="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest/90 px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface backdrop-blur-sm transition-colors duration-state-change hover:border-light-primary hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          {chip}
        </button>
      ))}
    </div>
  );
}
