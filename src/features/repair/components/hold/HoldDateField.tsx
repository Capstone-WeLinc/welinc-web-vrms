import { useId } from 'react';
import { Clock } from 'lucide-react';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Input } from '@/components/ui/input';
import { CustomCalendarPopover } from '../../new-ticket/CustomCalendarPopover';
import { toManilaDayAndTime } from '../../new-ticket/logic';
import { holdQuickPicks } from '../../lib/hold';

const NO_TRIPS: ReadonlySet<string> = new Set();

export interface HoldDateValue {
  /** Asia/Manila YYYY-MM-DD, or ''. */
  day: string;
  /** HH:mm, 24 hour. */
  time: string;
}

interface HoldDateFieldProps {
  label: string;
  now: Date;
  value: HoldDateValue;
  onChange: (value: HoldDateValue) => void;
  error: string | null;
}

/**
 * Spec 0049, AC-17: when work can go on. Two quick picks (Tomorrow 08:00, In 3 days 08:00), or a
 * day from the calendar of spec 0048 and a time, all Asia/Manila.
 */
export function HoldDateField({ label, now, value, onChange, error }: HoldDateFieldProps) {
  const labelId = useId();
  const errorId = useId();
  const picks = holdQuickPicks(now).map((pick) => ({ ...pick, ...toManilaDayAndTime(pick.at) }));
  const picked = picks.find((p) => p.day === value.day && p.time === value.time);
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <span id={labelId} className="text-body font-medium">
        {label} <span aria-hidden="true" className="text-destructive">*</span>
      </span>
      <ChoiceChipGroup
        aria-label="Quick picks"
        value={picked?.label ?? ''}
        onValueChange={(chosen) => {
          const pick = picks.find((p) => p.label === chosen);
          if (pick) onChange({ day: pick.day, time: pick.time });
        }}
        className="flex flex-wrap gap-2"
      >
        {picks.map((pick) => (
          <ChoiceChip key={pick.label} value={pick.label}>
            {pick.label}
          </ChoiceChip>
        ))}
      </ChoiceChipGroup>
      <div className="flex flex-wrap items-center gap-2.5">
        <CustomCalendarPopover now={now} value={value.day} tripDays={NO_TRIPS} onChange={(day) => onChange({ ...value, day })} />
        <div className="relative">
          <Clock aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={value.time}
            onChange={(e) => onChange({ ...value, time: e.target.value })}
            placeholder="08:00"
            inputMode="numeric"
            maxLength={5}
            aria-label="Time, 24 hour"
            aria-invalid={error !== null || undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-11 w-24 pl-8 text-base-input tabular-nums md:h-9 md:text-small"
          />
        </div>
      </div>
      {error && (
        <p id={errorId} className="text-caption text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
