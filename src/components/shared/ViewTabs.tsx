import { cn } from '@/lib/utils';

export interface ViewTab {
  value: string;
  label: string;
  /** Left out when the server sends none. */
  count?: number;
  /** The count waits on the viewer (design.md, Hot): solid red when above 0. */
  hot?: boolean;
  /** What the count says to a screen reader: "3 waiting for sign off". */
  countLabel?: string;
}

interface ViewTabsProps {
  'aria-label': string;
  tabs: ViewTab[];
  /** The view on now; none presses no tab (a filter replaced the view). */
  value: string | null;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * Views of one list as underline tabs (design.md, Tabs: the picked one in `foreground` with a 2px
 * navy underline, the rest `muted-strong`), from Samuel's feedback (Dec 2026) that the segmented
 * strip read as cluttered. A count is plain muted text; only a hot count above 0 is a red bubble,
 * and a 0 shows nothing (its screen reader text stays). 44px tall; scrolls sideways when it
 * overflows. A `role="group"` of buttons with `aria-pressed`, like the segmented control it
 * replaces, because there are no tab panels: the list below is the same list, filtered.
 */
export function ViewTabs({ tabs, value, onChange, className, ...props }: ViewTabsProps) {
  if (tabs.length === 0) return null;
  return (
    <div
      role="group"
      aria-label={props['aria-label']}
      className={cn('flex max-w-full gap-6 overflow-x-auto border-b border-divider [scrollbar-width:none]', className)}
    >
      {tabs.map((tab) => {
        const on = tab.value === value;
        const hot = !!tab.hot && !!tab.count;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(tab.value)}
            className={cn(
              'relative inline-flex h-11 shrink-0 items-center gap-2 rounded-md text-body whitespace-nowrap outline-none',
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              'after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary',
              on ? 'font-semibold text-foreground after:opacity-100' : 'font-medium text-muted-strong after:opacity-0 hover:text-foreground',
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <>
                {tab.count > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'text-caption tabular-nums',
                      hot
                        ? 'min-w-5 rounded-full bg-destructive px-1.5 text-center font-semibold text-destructive-foreground'
                        : 'font-medium text-muted-foreground',
                    )}
                  >
                    {tab.count > 99 ? '99+' : tab.count}
                  </span>
                )}
                {tab.countLabel && <span className="sr-only">, {tab.countLabel}</span>}
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
