import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { getGarages, setPersonGarages, type GarageOption } from '../../../lib/api/vrmsConfigApi';
import { sameIds, toggleId, type GaragesFieldMode } from '../lib/garagesHandled';

interface PersonGaragesFieldProps {
  authUserId: string;
  mode: Exclude<GaragesFieldMode, 'hidden'>;
  /** The saved garages. */
  garages: GarageOption[];
  onChanged: () => void;
}

const HINT = 'Home garage is where a mechanic works. This is which garages’ repairs they see and handle.';

/**
 * Spec 0046, AC-7 and AC-9: the garages a limited person handles, saved with the button. Apart
 * from Home garage (spec 0040): changing one never changes the other. Mounted per person.
 */
export function PersonGaragesField({ authUserId, mode, garages, onChanged }: PersonGaragesFieldProps) {
  const id = useId();
  const { showToast } = useToast();
  const [all, setAll] = useState<GarageOption[]>([]);
  const [saved, setSaved] = useState<GarageOption[]>(garages);
  const [ids, setIds] = useState<string[]>(garages.map((g) => g.id));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode !== 'edit') return;
    let cancelled = false;
    getGarages().then(
      (rows) => {
        if (!cancelled) setAll(rows);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [mode]);

  // A garage they already handle stays listed even when it has since been switched off
  const options = [...all, ...saved.filter((s) => !all.some((g) => g.id === s.id))].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
  const dirty = !sameIds(ids, saved.map((g) => g.id));

  const save = async () => {
    setSaving(true);
    try {
      const next = await setPersonGarages(authUserId, ids);
      setSaved(next);
      setIds(next.map((g) => g.id));
      showToast('Garages saved', 'success');
      onChanged();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the garages.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'view') {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-body font-medium">Garages they handle</p>
        <p className={saved.length === 0 ? 'text-body text-warning' : 'text-body'}>
          {saved.length === 0 ? 'No garage' : saved.map((g) => g.name).join(', ')}
        </p>
        <p className="text-caption text-muted-foreground">{HINT}</p>
      </div>
    );
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-body font-medium">Garages they handle</legend>
      <div className="flex flex-col gap-2">
        {options.map((g) => (
          <label key={g.id} htmlFor={`${id}-${g.id}`} className="flex items-center gap-2 text-body">
            <Checkbox
              id={`${id}-${g.id}`}
              checked={ids.includes(g.id)}
              disabled={saving}
              onCheckedChange={(on) => setIds((current) => toggleId(current, g.id, on === true))}
            />
            {g.name}
          </label>
        ))}
      </div>
      <p className="text-caption text-muted-foreground">{HINT}</p>
      <div>
        <Button variant="outline" onClick={() => void save()} disabled={!dirty || saving}>
          Save garages
        </Button>
      </div>
    </fieldset>
  );
}
