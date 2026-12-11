import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Frequency } from '@/lib/api/reportsApi';
import { DAY_SHORT, LAST_DAY, ordinal, WEEK_ORDER, WEEKDAYS, type ScheduleChoice } from '../lib/reports';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const MONTH_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface Props {
  frequency: Frequency;
  value: ScheduleChoice;
  onChange: (value: ScheduleChoice) => void;
  /** Keeps ids unique when two dialogs could exist */
  idPrefix?: string;
}

/**
 * QA Dec 2026: which days a schedule sends and at what time. Daily: every day or weekdays.
 * Weekly: one or more days. Monthly: a day 1 to 28 or the last day. Yearly: the time only.
 */
export function ScheduleWhen({ frequency, value, onChange, idPrefix = 'schedule' }: Props) {
  const set = (change: Partial<ScheduleChoice>) => onChange({ ...value, ...change });
  const weekdaysOnly = value.days.length === 5 && WEEKDAYS.every((d) => value.days.includes(d));

  const toggleDay = (day: number) => {
    const has = value.days.includes(day);
    set({
      days: has ? value.days.filter((d) => d !== day) : [...value.days, day].sort((a, b) => a - b),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {frequency === 'DAILY' && (
        <ChoiceChipGroup
          aria-label="Which days"
          value={weekdaysOnly ? 'weekdays' : 'every'}
          onValueChange={(v) => set({ days: v === 'weekdays' ? WEEKDAYS : EVERY_DAY })}
        >
          <ChoiceChip value="every">Every day</ChoiceChip>
          <ChoiceChip value="weekdays">Weekdays only</ChoiceChip>
        </ChoiceChipGroup>
      )}
      {frequency === 'WEEKLY' && (
        <div role="group" aria-label="Which days" className="flex flex-wrap gap-2">
          {WEEK_ORDER.map((day) => {
            const on = value.days.includes(day);
            return (
              // A ChoiceChip outside a group: each day toggles on its own
              <ChoiceChip
                key={day}
                value={String(day)}
                aria-pressed={on}
                data-state={on ? 'on' : 'off'}
                aria-label={DAY_NAMES[day]}
                className="px-3"
                onClick={() => toggleDay(day)}
              >
                {DAY_SHORT[day]}
              </ChoiceChip>
            );
          })}
        </div>
      )}
      {frequency === 'MONTHLY' && (
        <div className="flex items-center gap-3">
          <Label htmlFor={`${idPrefix}-month-day`}>Day of the month</Label>
          <Select value={String(value.monthDay ?? 1)} onValueChange={(v) => set({ monthDay: Number(v) })}>
            <SelectTrigger id={`${idPrefix}-month-day`} className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTH_DAYS.map((d) => (
                <SelectItem key={d} value={String(d)}>
                  The {ordinal(d)}
                </SelectItem>
              ))}
              <SelectItem value={String(LAST_DAY)}>The last day</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="flex items-center gap-3">
        <Label htmlFor={`${idPrefix}-time`}>Send at</Label>
        <Input
          id={`${idPrefix}-time`}
          type="time"
          step={300}
          value={value.sendTime}
          onChange={(event) => set({ sendTime: event.target.value })}
          aria-describedby={`${idPrefix}-time-help`}
          className="w-32 tabular-nums"
        />
        <span id={`${idPrefix}-time-help`} className="text-small text-muted-foreground">
          Philippine time
        </span>
      </div>
    </div>
  );
}
