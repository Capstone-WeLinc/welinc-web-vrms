import { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { fieldControl } from '@/components/ui/field-styles';
import { cn } from '@/lib/utils';
import { formatIsoDate, formatNearDay } from '@/lib/utils/format';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export interface CustomCalendarPopoverProps {
  now: Date;
  /** Asia/Manila YYYY-MM-DD, or ''. */
  value: string;
  /** Set of Asia/Manila YYYY-MM-DD strings that have a BMS trip. */
  tripDays: ReadonlySet<string>;
  onChange: (isoDay: string) => void;
}

function parseYm(isoDay: string): { year: number; month: number } {
  const [y, m] = isoDay.split('-').map(Number);
  return { year: y, month: m - 1 };
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function toIsoDay(year: number, monthIndex: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function CustomCalendarPopover({ now, value, tripDays, onChange }: CustomCalendarPopoverProps) {
  const todayIso = formatIsoDate(now);
  const todayYm = parseYm(todayIso);
  const initialYm = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseYm(value) : todayYm;

  const [open, setOpen] = useState(false);
  const [viewYm, setViewYm] = useState(initialYm);

  const canGoPrev = viewYm.year > todayYm.year || (viewYm.year === todayYm.year && viewYm.month > todayYm.month);

  const cells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYm.year, viewYm.month, 1)).getUTCDay();
    // Monday-first grid: Mon=0 .. Sun=6
    const leadingBlanks = (firstWeekday + 6) % 7;
    const total = daysInMonth(viewYm.year, viewYm.month);
    const items: ({ day: number; iso: string; past: boolean; isToday: boolean; hasTrip: boolean } | null)[] = [];
    for (let i = 0; i < leadingBlanks; i += 1) items.push(null);
    for (let d = 1; d <= total; d += 1) {
      const iso = toIsoDay(viewYm.year, viewYm.month, d);
      items.push({
        day: d,
        iso,
        past: iso < todayIso,
        isToday: iso === todayIso,
        hasTrip: tripDays.has(iso),
      });
    }
    return items;
  }, [todayIso, tripDays, viewYm.month, viewYm.year]);

  const displayLabel = value && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? formatNearDay(`${value}T12:00:00+08:00`, now)
    : 'Pick a day';

  const shiftMonth = (delta: number) => {
    setViewYm((prev) => {
      let nextMonth = prev.month + delta;
      let nextYear = prev.year;
      if (nextMonth < 0) {
        nextMonth = 11;
        nextYear -= 1;
      } else if (nextMonth > 11) {
        nextMonth = 0;
        nextYear += 1;
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setViewYm(value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseYm(value) : todayYm);
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Due day"
          className={cn(
            fieldControl,
            'inline-flex h-11 w-40 items-center gap-2 px-2.5 text-left text-small tabular-nums md:h-9',
          )}
        >
          <Calendar aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="flex-1 truncate">{displayLabel}</span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-72 p-3" aria-label="Pick the due day">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            disabled={!canGoPrev}
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="text-small font-semibold text-foreground">
            {MONTH_NAMES[viewYm.month]} {viewYm.year}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((wd) => (
            <span key={wd} className="py-1 text-center text-caption text-muted-foreground">
              {wd}
            </span>
          ))}
          {cells.map((cell, idx) => {
            if (!cell) return <span key={`blank-${idx}`} aria-hidden="true" />;
            const selected = cell.iso === value;
            return (
              <button
                key={cell.iso}
                type="button"
                disabled={cell.past}
                onClick={() => {
                  onChange(cell.iso);
                  setOpen(false);
                }}
                aria-label={`${formatNearDay(`${cell.iso}T12:00:00+08:00`, now)}${cell.hasTrip ? ', BMS trip' : ''}`}
                aria-pressed={selected}
                className={cn(
                  'flex h-9 flex-col items-center justify-center rounded-md text-caption tabular-nums transition-colors outline-none',
                  'focus-visible:ring-2 focus-visible:ring-ring',
                  cell.past
                    ? 'cursor-not-allowed bg-transparent text-muted-foreground opacity-40'
                    : selected
                      ? 'bg-primary font-semibold text-primary-foreground'
                      : 'bg-background text-foreground hover:bg-info-bg',
                  cell.isToday && !selected && 'ring-1 ring-primary ring-inset',
                )}
              >
                <span className="leading-none">{cell.day}</span>
                {cell.hasTrip && (
                  <Truck
                    aria-hidden="true"
                    className={cn('mt-0.5 size-3', selected ? 'text-primary-foreground' : 'text-primary')}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 border-t border-divider pt-2 text-caption text-muted-foreground">
          {tripDays.size > 0 ? (
            <>
              <Truck aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
              <span>marks a BMS trip day</span>
            </>
          ) : (
            <span>No BMS trips booked</span>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
