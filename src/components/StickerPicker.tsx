const STICKERS = ['✨', '🔥', '🌿', '☕', '🎯', '💪', '🎉', '😴', '💛', '🚀', '📚', '✅'];

interface StickerPickerProps {
  current?: string;
  onSelect: (sticker: string | undefined) => void;
  onClose: () => void;
}

export function StickerPicker({ current, onSelect, onClose }: StickerPickerProps) {
  return (
    <div
      className="animate-k-fade-up absolute right-0 top-7 z-30 w-[184px] rounded-xl border border-border bg-surface p-2 shadow-popover"
      onMouseLeave={onClose}
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted">
          Day sticker
        </span>
        {current && (
          <button
            type="button"
            onClick={() => {
              onSelect(undefined);
              onClose();
            }}
            className="text-[10px] text-muted transition hover:text-text"
          >
            Clear
          </button>
        )}
      </div>
      <div className="grid grid-cols-6 gap-1">
        {STICKERS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => {
              onSelect(emoji === current ? undefined : emoji);
              onClose();
            }}
            className={`flex h-6 w-6 items-center justify-center rounded-md text-sm transition hover:bg-surface-2 ${
              emoji === current ? 'bg-accent-soft ring-1 ring-accent' : ''
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
