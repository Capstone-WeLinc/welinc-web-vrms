import { useEffect, useId, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { getGarages, setMechanicGarage, type GarageOption } from '../../../lib/api/vrmsConfigApi';

/** Radix Select needs a non empty value for the item. */
const NONE = 'none';

interface MechanicGarageFieldProps {
  authUserId: string;
  /** The saved home garage. */
  garage: GarageOption | null;
  /** Spec 0046, AC-9: needs `team.garages.manage`; read only without it. */
  canEdit: boolean;
  onChanged: () => void;
}

/** Spec 0040, AC-4: a mechanic's home garage, saved as it is picked. Mounted per person. */
export function MechanicGarageField({ authUserId, garage, canEdit, onChanged }: MechanicGarageFieldProps) {
  const id = useId();
  const { showToast } = useToast();
  const [garages, setGarages] = useState<GarageOption[]>([]);
  const [picked, setPicked] = useState<GarageOption | null>(null);
  const [cleared, setCleared] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = cleared ? null : (picked ?? garage);

  useEffect(() => {
    if (!canEdit) return;
    let cancelled = false;
    getGarages().then(
      (rows) => {
        if (!cancelled) setGarages(rows);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [canEdit]);

  const options = current && !garages.some((g) => g.id === current.id) ? [...garages, current] : garages;

  const save = async (value: string) => {
    const next = options.find((g) => g.id === value) ?? null;
    setSaving(true);
    try {
      await setMechanicGarage(authUserId, next?.id ?? null);
      setPicked(next);
      setCleared(next === null);
      showToast('Garage saved', 'success');
      onChanged();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the garage.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!canEdit) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-body font-medium">Home garage</p>
        <p className="text-body">{current?.name ?? 'No garage set'}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body font-medium">
        Home garage
      </label>
      <Select value={current?.id ?? NONE} onValueChange={(value) => void save(value)} disabled={saving}>
        <SelectTrigger id={id} className="w-full sm:w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>No garage set</SelectItem>
          {options.map((g) => (
            <SelectItem key={g.id} value={g.id}>
              {g.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-caption text-muted-foreground">Pickers list a ticket’s garage first. Anyone can still be assigned.</p>
    </div>
  );
}
