import { useState } from 'react';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { Frequency } from '@/lib/api/reportsApi';
import { clockWords, DAY_SHORT, LAST_DAY, ordinal, WEEK_ORDER, WEEKDAYS, type ScheduleChoice } from '../lib/reports';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const MONTH_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The times people pick most: start of shift, noon, end of shift */
const QUICK_TIMES = ['07:00', '12:00', '17:00'];
/** Every half hour of the day, for any other time */
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

const sameDays = (a: number[], b: number[]) => a.length === b.length && b.every((d) => a.includes(d));

interface Props {
  frequency: Frequency;
  value: ScheduleChoice;
  onChange: (value: ScheduleChoice) => void;
  /** Keeps ids unique when two dialogs could exist */
  idPrefix?: string;
}

/**
 * Which days a schedule sends and at what time. Daily: every day, weekdays, or any days you pick.
 * Weekly: one or more days. Monthly: a day 1 to 28 or the last day, from a grid. Yearly: the time only.
 * The time: three common times as chips, or any half hour from a list.
 */
export function ScheduleWhen({ frequency, value, onChange, idPrefix = 'schedule' }: Props) {
  const set = (change: Partial<ScheduleChoice>) => onChange({ ...value, ...change });
  const preset = value.days.length === 0 || sameDays(value.days, EVERY_DAY) ? 'every' : sameDays(value.days, WEEKDAYS) ? 'weekdays' : 'pick';
  const [picking, setPicking] = useState(preset === 'pick');
  const dailyMode = picking ? 'pick' : preset;

  // Empty days means the cadence's default: every day for daily, Mondays for weekly
  const shownDays = value.days.length ? value.days : frequency === 'DAILY' ? EVERY_DAY : [1];
  const toggleDay = (day: number) => {
    const has = shownDays.includes(day);
    // At least one day stays on
    if (has && shownDays.length === 1) return;
    set({ days: has ? shownDays.filter((d) => d !== day) : [...shownDays, day].sort((a, b) => a - b) });
  };

  const dayToggles = (
    <div role="group" aria-label="Which days" className="flex flex-wrap gap-2">
      {WEEK_ORDER.map((day) => {
        const on = shownDays.includes(day);
        return (
          // A ChoiceChip outside a group: each day toggles on its own
          <ChoiceChip
            key={day}
            value={String(day)}
            aria-pressed={on}
            data-state={on ? 'on' : 'off'}
            aria-label={DAY_NAMES[day]}
            className="min-w-12 px-3"
            onClick={() => toggleDay(day)}
          >
            {DAY_SHORT[day]}
          </ChoiceChip>
        );
      })}
    </div>
  );

  const quick = QUICK_TIMES.includes(value.sendTime) ? value.sendTime : 'other';

  return (
    <div className="flex flex-col gap-4">
      {frequency === 'DAILY' && (
        <div className="flex flex-col gap-2">
          <ChoiceChipGroup
            aria-label="Which days"
            value={dailyMode}
            onValueChange={(v) => {
              if (!v) return;
              setPicking(v === 'pick');
              if (v === 'every') set({ days: EVERY_DAY });
              if (v === 'weekdays') set({ days: WEEKDAYS });
              if (v === 'pick' && preset === 'every') set({ days: WEEKDAYS });
            }}
          >
            <ChoiceChip value="every">Every day</ChoiceChip>
            <ChoiceChip value="weekdays">Weekdays</ChoiceChip>
            <ChoiceChip value="pick">Pick days</ChoiceChip>
          </ChoiceChipGroup>
          {dailyMode === 'pick' && dayToggles}
        </div>
      )}
      {frequency === 'WEEKLY' && dayToggles}
      {frequency === 'MONTHLY' && (
        <div className="flex flex-col gap-2">
          <span id={`${idPrefix}-month-day`} className="text-body font-medium">
            Day of the month
          </span>
          <div role="radiogroup" aria-labelledby={`${idPrefix}-month-day`} className="grid max-w-sm grid-cols-7 gap-1">
            {[...MONTH_DAYS, LAST_DAY].map((d) => {
              const on = (value.monthDay ?? 1) === d;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={d === LAST_DAY ? 'The last day' : `The ${ordinal(d)}`}
                  onClick={() => set({ monthDay: d })}
                  className={cn(
                    'h-11 rounded-md border text-body tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    d === LAST_DAY && 'col-span-7',
                    on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
                  )}
                >
                  {d === LAST_DAY ? 'Last day of the month' : d}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label id={`${idPrefix}-time-label`}>Send at</Label>
        <div className="flex flex-wrap items-center gap-2">
          <ChoiceChipGroup
            aria-labelledby={`${idPrefix}-time-label`}
            value={quick}
            onValueChange={(v) => v && v !== 'other' && set({ sendTime: v })}
          >
            {QUICK_TIMES.map((t) => (
              <ChoiceChip key={t} value={t}>
                {clockWords(t)}
              </ChoiceChip>
            ))}
          </ChoiceChipGroup>
          <Select value={value.sendTime} onValueChange={(v) => set({ sendTime: v })}>
            <SelectTrigger id={`${idPrefix}-time`} aria-label="Other time" className={cn('w-36 tabular-nums', quick === 'other' && 'border-primary')}>
              <SelectValue placeholder="Other time">{quick === 'other' ? clockWords(value.sendTime) : 'Other time'}</SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {(HALF_HOURS.includes(value.sendTime) ? HALF_HOURS : [...HALF_HOURS, value.sendTime].sort()).map((t) => (
                <SelectItem key={t} value={t}>
                  {clockWords(t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span id={`${idPrefix}-time-help`} className="text-small text-muted-foreground">
          Philippine time
        </span>
      </div>
    </div>
  );
}
