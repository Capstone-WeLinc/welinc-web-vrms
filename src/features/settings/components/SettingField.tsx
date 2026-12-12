import { useId, useState, type ReactNode } from 'react';
import { AlertCircle, ChevronDown, Info, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fieldDisabled, fieldFocusWithin, fieldRest } from '@/components/ui/field-styles';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { PriorityBadge } from '../../../components/shared/PriorityBadge';
import type { Setting } from '../../../lib/api/settingsApi';
import { detailsFor, helpFor } from '../lib/settingHelp';
import { duePriority } from '../lib/settingGroups';
import { defaultText, isCustom, pendingChanges, rangeText, shownText, thresholdError, unitLabel, type ThresholdEdit, type ThresholdEdits } from '../lib/thresholds';

type OnEdit = (edit: ThresholdEdit | undefined) => void;

/** Shows when the value is not the default, with the way back. */
function ResetButton({ setting, onEdit, className }: { setting: Setting; onEdit: OnEdit; className?: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn('h-11 gap-1 px-2 text-caption text-primary has-[>svg]:px-2 md:h-7', className)}
      onClick={() => onEdit(setting.isDefault ? undefined : { kind: 'reset' })}
    >
      <RotateCcw aria-hidden="true" className="size-3.5" />
      Reset
      <span className="sr-only">{` ${setting.label}${setting.type === 'url' ? '' : ` to ${defaultText(setting)}`}`}</span>
    </Button>
  );
}

/** The Example button and what it opens. */
function Example({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((was) => !was)}
        className="h-11 gap-1 px-2.5 text-caption md:h-7"
      >
        Example<span className="sr-only">{` for ${name}`}</span>
        <ChevronDown aria-hidden="true" className={cn('size-3.5 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </Button>
      {open && (
        <div id={id} className="mt-2 flex max-w-prose flex-col gap-1 rounded-lg bg-muted px-3 py-2 text-small text-pretty text-foreground">
          {children}
        </div>
      )}
    </div>
  );
}

/** The box, its unit, the caption under it and its error. */
function ValueBox({
  setting,
  edit,
  onEdit,
  inputId,
  helpId,
  warning,
  align = 'end',
}: {
  setting: Setting;
  edit: ThresholdEdit | undefined;
  onEdit: OnEdit;
  inputId: string;
  helpId: string;
  warning?: string | null;
  align?: 'start' | 'end';
}) {
  const unitId = useId();
  const captionId = useId();
  const errorId = useId();
  const error = edit?.kind === 'value' ? thresholdError(setting, edit.text) : null;
  const pending = pendingChanges([setting], edit ? { [setting.key]: edit } : {}).length > 0;
  const unit = setting.type === 'int' ? unitLabel(setting.unit) : '';
  const range = rangeText(setting);
  const describedBy = [unit && unitId, helpId, error ? errorId : captionId].filter(Boolean).join(' ');

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div
        className={cn(
          fieldRest,
          fieldFocusWithin,
          'flex h-11 w-full overflow-hidden md:h-10',
          pending && 'border-primary ring-3 ring-info-bg',
          error && 'border-error focus-within:border-error focus-within:inset-ring-error',
        )}
      >
        <input
          id={inputId}
          data-anchor-focus
          type={setting.type === 'url' ? 'url' : setting.type === 'time' ? 'time' : 'text'}
          inputMode={setting.type === 'int' ? 'numeric' : undefined}
          step={setting.type === 'time' ? (setting.step ?? 5) * 60 : undefined}
          placeholder={setting.type === 'url' ? 'https://' : undefined}
          value={shownText(setting, edit)}
          onChange={(event) => onEdit({ kind: 'value', text: event.target.value })}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full min-w-0 flex-1 bg-transparent px-3 text-foreground outline-none',
            fieldDisabled,
            setting.type !== 'url' && 'font-medium tabular-nums',
            setting.type === 'int' && 'text-right',
          )}
        />
        {unit && (
          <span id={unitId} className="flex shrink-0 items-center border-l border-border bg-muted px-2.5 text-small text-muted-foreground">
            {unit}
          </span>
        )}
      </div>
      {!error && (
        <p id={captionId} className={cn('text-caption font-normal text-muted-foreground tabular-nums', align === 'end' && 'md:text-right', setting.type === 'url' && 'wrap-anywhere')}>
          <span className={cn(range && 'whitespace-nowrap')}>
            Default {defaultText(setting)}
            {range && ' ·'}
          </span>
          {range && (
            <>
              {' '}
              <span className="whitespace-nowrap">{range}</span>
            </>
          )}
        </p>
      )}
      {error && (
        <p id={errorId} className="flex items-start gap-1.5 text-caption text-destructive">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {setting.type === 'int' && range ? `Enter ${range}` : error}
        </p>
      )}
      {!error && warning && (
        <p className="flex items-start gap-1.5 text-caption text-warning-text">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {warning}
        </p>
      )}
    </div>
  );
}

/** One setting: its name and one line of help, with the field or switch beside it (below it on a narrow card). */
export function SettingRow({
  setting,
  edit,
  onEdit,
  warning,
  hideHelp = false,
}: {
  setting: Setting;
  edit: ThresholdEdit | undefined;
  onEdit: OnEdit;
  warning?: string | null;
  /** The group's line already says it, as with the notification switches. */
  hideHelp?: boolean;
}) {
  const inputId = useId();
  const helpId = useId();
  const custom = isCustom(setting, edit);
  const toggle = setting.type === 'boolean';
  const details = hideHelp ? [] : detailsFor(setting);

  return (
    <div
      id={setting.key}
      className={cn('flex scroll-mt-20 gap-x-6 gap-y-3 border-t border-divider px-4 py-3.5 md:px-5', toggle ? 'items-start justify-between' : 'flex-col @lg:flex-row @lg:items-start')}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Label htmlFor={inputId} className="leading-normal">
            {setting.label}
          </Label>
          {custom && <Badge>Changed</Badge>}
          {custom && !toggle && <ResetButton setting={setting} onEdit={onEdit} className="-my-1" />}
        </div>
        <p id={helpId} className="mt-0.5 text-small text-pretty text-muted-foreground">
          {!hideHelp && `${helpFor(setting)} `}
          {toggle && `Default ${defaultText(setting)}.`}
        </p>
        {details.length > 0 && (
          <Example name={setting.label}>
            {details.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </Example>
        )}
      </div>
      {toggle ? (
        <Switch
          id={inputId}
          data-anchor-focus
          size="touch"
          checked={shownText(setting, edit) === 'true'}
          onCheckedChange={(on) => {
            const next = String(on);
            onEdit(next === String(setting.value) ? undefined : { kind: 'value', text: next });
          }}
          aria-describedby={helpId}
        />
      ) : (
        <div className={cn('w-full shrink-0', setting.type === 'url' ? '@lg:w-72' : '@lg:w-44')}>
          <ValueBox setting={setting} edit={edit} onEdit={onEdit} inputId={inputId} helpId={helpId} warning={warning} />
        </div>
      )}
    </div>
  );
}

function DueField({ setting, edit, onEdit, helpId }: { setting: Setting; edit: ThresholdEdit | undefined; onEdit: OnEdit; helpId: string }) {
  const inputId = useId();
  const priority = duePriority(setting.key);
  return (
    <div id={setting.key} className="flex min-w-0 scroll-mt-20 flex-col gap-1.5">
      <div className="flex h-11 items-center justify-between gap-1 md:h-7">
        <Label htmlFor={inputId} className="leading-normal">
          {priority === 'Critical' ? <PriorityBadge priority="CRITICAL" /> : priority}
          <span className="sr-only">{' repairs are due within'}</span>
        </Label>
        {isCustom(setting, edit) && <ResetButton setting={setting} onEdit={onEdit} className="-mr-2" />}
      </div>
      <ValueBox setting={setting} edit={edit} onEdit={onEdit} inputId={inputId} helpId={helpId} align="start" />
    </div>
  );
}

/** The due times side by side, one per priority. */
export function DueTimesRow({ settings, edits, onEdit }: { settings: Setting[]; edits: ThresholdEdits; onEdit: (key: string, edit: ThresholdEdit | undefined) => void }) {
  const helpId = useId();
  const examples = settings.flatMap((s) => detailsFor(s));
  return (
    <div className="border-t border-divider px-4 py-3.5 md:px-5">
      <p className="text-body font-medium text-foreground">Due within</p>
      <p id={helpId} className="mt-0.5 text-small text-pretty text-muted-foreground">
        Time from when a ticket is created until it is due. Longer when its issues usually take longer.
      </p>
      {examples.length > 0 && (
        <Example name="due times">
          {examples.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Example>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3 @xl:grid-cols-4">
        {settings.map((setting) => (
          <DueField key={setting.key} setting={setting} edit={edits[setting.key]} onEdit={(edit) => onEdit(setting.key, edit)} helpId={helpId} />
        ))}
      </div>
    </div>
  );
}
