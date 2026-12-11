import { useId, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useToast } from '../../../../context/toast';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import { setMechanicGarage, setPersonGarages, type GarageOption } from '../../../../lib/api/vrmsConfigApi';
import { canSeeEffect, canUndo, savedText, type GarageSave } from '../../lib/garageUndo';

/** Radix Select needs a non empty value for the No garage item. */
const NONE = 'none';

export type CurrentGarages = { worksAt: GarageOption | null | undefined; canSee: GarageOption[] | undefined };

interface GaragesSectionProps {
  authUserId: string;
  /** On the roster: Works at shows. */
  onRoster: boolean;
  /** Limited: Can see shows. */
  limited: boolean;
  /** Their home garage from the workload (null is none). */
  worksAt: GarageOption | null;
  canSee: GarageOption[];
  /** Every garage, for the editors; null until it loads. */
  garages: GarageOption[] | null;
  /** AC-23: why the block is read only, or null when it can be changed. `hidden` is no key: no reason, no Change. */
  readOnly: string | null | 'hidden';
  /** After a save or an Undo lands: refetches the people list and the workload. */
  onSaved: () => void;
  /** Reads the person's values fresh from the server, for Undo's check. */
  readCurrent: () => Promise<CurrentGarages | null>;
}

const names = (list: readonly GarageOption[]) => (list.length ? list.map((g) => g.name).join(', ') : 'No garage');

function Row({ label, value, warn, hint, action, children }: {
  label: string;
  value: string;
  warn: boolean;
  hint: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3">
      <span className="w-24 shrink-0 pt-0.5 text-small text-muted-foreground max-sm:w-full">{label}</span>
      {children ?? (
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={cn('text-body font-semibold', warn ? 'text-warning' : 'text-foreground')}>{value}</span>
          <span className="text-small text-muted-foreground">{hint}</span>
        </span>
      )}
      {!children && action && <span className="shrink-0">{action}</span>}
    </div>
  );
}

/**
 * Spec 0050, AC-22 and AC-23: compact Works at and Can see rows, each with Change, edited in place.
 * A save toasts with Undo, which writes the previous value back only while the server still
 * holds what this save wrote.
 */
export function GaragesSection({ authUserId, onRoster, limited, worksAt, canSee, garages, readOnly, onSaved, readCurrent }: GaragesSectionProps) {
  const { showToast } = useToast();
  const headingId = useId();
  const [editing, setEditing] = useState<'worksAt' | 'canSee' | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const canEdit = readOnly === null;
  const all = garages ?? [];

  const write = (save: GarageSave, value: GarageOption | null | GarageOption[]) =>
    save.field === 'worksAt'
      ? setMechanicGarage(authUserId, (value as GarageOption | null)?.id ?? null)
      : setPersonGarages(authUserId, (value as GarageOption[]).map((g) => g.id));

  const undo = async (save: GarageSave) => {
    const now = await readCurrent();
    if (!now || !canUndo(save, now)) {
      showToast('Changed since, so nothing was undone.', 'info');
      return;
    }
    try {
      await write(save, save.before);
      onSaved();
      const back = save.field === 'worksAt' ? (save.before ? save.before.name : 'No garage') : names(save.before);
      showToast(`${save.field === 'worksAt' ? 'Works at' : 'Can see'} is back to ${back}`);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t undo that.'), 'error');
    }
  };

  const commit = async (save: GarageSave) => {
    setSaving(true);
    try {
      await write(save, save.wrote);
      setEditing(null);
      onSaved();
      showToast(savedText(save), 'success', { action: { label: 'Undo', onClick: () => void undo(save) } });
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the garages.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const change = (field: 'worksAt' | 'canSee') =>
    canEdit && (
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto px-0 max-md:min-h-11"
        disabled={garages === null || saving}
        onClick={() => {
          setDraft(canSee.map((g) => g.id));
          setEditing(field);
        }}
      >
        Change
      </Button>
    );

  const draftGarages = all.filter((g) => draft.includes(g.id));
  const canSeeDirty = draft.length !== canSee.length || canSee.some((g) => !draft.includes(g.id));

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={headingId} className="text-body font-semibold text-foreground">
          Garages
        </h3>
        {readOnly && readOnly !== 'hidden' && <span className="text-small text-muted-foreground">{readOnly}</span>}
      </div>
      <div className="flex flex-col divide-y divide-divider rounded-xl border">
        {onRoster &&
          (editing === 'worksAt' ? (
            <Row label="Works at" value="" warn={false} hint="">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <Select
                  defaultOpen
                  value={worksAt?.id ?? NONE}
                  disabled={saving}
                  onValueChange={(value) => {
                    const next = all.find((g) => g.id === value) ?? null;
                    if ((next?.id ?? null) === (worksAt?.id ?? null)) setEditing(null);
                    else void commit({ field: 'worksAt', before: worksAt, wrote: next });
                  }}
                >
                  <SelectTrigger aria-label="Works at" className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>No garage</SelectItem>
                    {all.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </div>
            </Row>
          ) : (
            <Row
              label="Works at"
              value={worksAt?.name ?? 'No garage'}
              warn={!worksAt}
              hint={worksAt ? `New ${worksAt.name} tickets list them first when assigning.` : 'Set a garage so pickers list them first.'}
              action={change('worksAt')}
            />
          ))}
        {limited &&
          (editing === 'canSee' ? (
            <Row label="Can see" value="" warn={false} hint="">
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <div role="group" aria-label="Can see" className="flex flex-wrap gap-2">
                  {all.map((g) => {
                    const on = draft.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={on}
                        disabled={saving}
                        onClick={() => setDraft((d) => (on ? d.filter((id) => id !== g.id) : [...d, g.id]))}
                        className={cn(
                          'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-small font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11',
                          on ? 'border-transparent bg-info-bg text-primary' : 'border-input bg-card text-muted-strong hover:bg-accent',
                        )}
                      >
                        {on && <Check aria-hidden="true" className="size-4" />}
                        {g.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canSeeDirty && (
                    <Button type="button" size="sm" loading={saving} onClick={() => void commit({ field: 'canSee', before: canSee, wrote: draftGarages })}>
                      Save
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  {canSeeDirty && (
                    <span role="status" className="text-small text-muted-foreground">
                      {canSeeEffect(canSee, draftGarages)}
                    </span>
                  )}
                </div>
              </div>
            </Row>
          ) : (
            <Row
              label="Can see"
              value={names(canSee)}
              warn={canSee.length === 0}
              hint="Their ticket lists and dashboard show these garages."
              action={change('canSee')}
            />
          ))}
      </div>
    </section>
  );
}
