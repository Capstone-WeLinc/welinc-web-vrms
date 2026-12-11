const KEY = 'inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-card px-1 text-caption font-semibold text-foreground';

/** Spec 0050, AC-9: "↑ ↓ move · Enter open", from 768px up on a fine pointer only. */
export function KeyboardHint() {
  return (
    <span aria-hidden="true" className="hidden items-center gap-1.5 text-caption text-muted-foreground md:pointer-fine:inline-flex">
      <kbd className={KEY}>↑</kbd>
      <kbd className={KEY}>↓</kbd>
      move
      <kbd className={KEY}>Enter</kbd>
      open
    </span>
  );
}
