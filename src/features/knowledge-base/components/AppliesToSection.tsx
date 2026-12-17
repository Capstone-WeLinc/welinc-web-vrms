import { useState } from 'react';
import { useFormState, useWatch, type UseFormSetValue } from 'react-hook-form';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { FieldError } from '@/components/ui/field';
import { FormSection } from '../../../components/shared/FormSection';
import { getEntries, searchTrucks } from '../../../lib/api/knowledgeApi';
import { MAX_APPLIES, type EntryFormControl, type EntryFormInput } from '../lib/entryFormSchema';
import { coveredByModel } from '../lib/appliesTo';
import { useLoad } from '../hooks/useLoad';
import { PlateText } from '../../../components/shared/PlateText';
import { truckModelText } from '@/lib/utils/truckModel';

const fetchModels = () => getEntries({}).then((list) => list.truckModels);
const fetchTrucks = (key: string) => searchTrucks(key.slice('trucks:'.length));

function Picked({ label, onRemove, children }: { label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-2 py-1">
      <span className="min-w-0 text-body break-words text-foreground">{children}</span>
      <Button type="button" variant="ghost" size="icon-touch" className="shrink-0 text-muted-foreground hover:text-destructive" aria-label={`Remove ${label}`} onClick={onRemove}>
        <X aria-hidden="true" />
      </Button>
    </li>
  );
}

/** Truck models, then specific trucks folded under them; both empty means All trucks (spec 0044, AC-39). */
export function AppliesToSection({ control, setValue }: { control: EntryFormControl; setValue: UseFormSetValue<EntryFormInput> }) {
  const truckModels = useWatch({ control, name: 'truckModels' });
  const trucks = useWatch({ control, name: 'trucks' });
  const { errors } = useFormState({ control, name: ['truckModels', 'trucks'] });
  const [showTrucks, setShowTrucks] = useState(false);
  const [query, setQuery] = useState('');
  const models = useLoad('models', fetchModels, 'The truck models didn’t load.');
  const open = showTrucks || trucks.length > 0;
  const found = useLoad(open ? `trucks:${query.trim()}` : null, fetchTrucks, 'The trucks didn’t load.');

  const modelOptions = (models.data ?? []).filter((m) => !truckModels.some((p) => p.key === m.key)).map((m) => ({ value: m.key, label: truckModelText(m.label) }));
  const truckOptions = (found.data ?? []).filter((t) => !trucks.some((p) => p.vehicleId === t.vehicleId)).map((t) => ({ value: t.vehicleId, label: t.plate, description: truckModelText(t.model) }));
  const covered = coveredByModel(truckModels, trucks);

  return (
    <FormSection title="Applies to">
      <p className="text-body text-muted-foreground">Leave both empty if it applies to all trucks.</p>
      <div className="flex flex-col gap-2">
        <p className="text-caption font-medium text-muted-strong">Truck models</p>
        {truckModels.length > 0 && (
          <ul className="flex flex-col divide-y divide-divider">
            {truckModels.map((m) => (
              <Picked key={m.key} label={truckModelText(m.label)} onRemove={() => setValue('truckModels', truckModels.filter((p) => p.key !== m.key), { shouldDirty: true })}>
                {truckModelText(m.label)}
              </Picked>
            ))}
          </ul>
        )}
        <Combobox
          aria-label="Add a truck model"
          options={modelOptions}
          value=""
          placeholder="Add a truck model"
          searchPlaceholder="Search models"
          emptyText={models.state === 'error' ? 'The truck models didn’t load.' : 'No match found.'}
          disabled={truckModels.length >= MAX_APPLIES}
          onValueChange={(key) => {
            // The server's own label, not the shown one: saving splits the make back out of it
            const model = models.data?.find((m) => m.key === key);
            if (model) setValue('truckModels', [...truckModels, { key, label: model.label }], { shouldDirty: true });
          }}
        />
        {errors.truckModels?.message && <FieldError errors={[{ message: errors.truckModels.message }]} />}
      </div>

      {open ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption font-medium text-muted-strong">Specific trucks</p>
          <p className="text-caption text-muted-foreground">For a truck that differs from its model, like one with custom parts.</p>
          {trucks.length > 0 && (
            <ul className="flex flex-col divide-y divide-divider">
              {trucks.map((t) => (
                <Picked key={t.vehicleId} label={t.plate} onRemove={() => setValue('trucks', trucks.filter((p) => p.vehicleId !== t.vehicleId), { shouldDirty: true })}>
                  <PlateText plate={t.plate} /> <span className="text-muted-foreground">{truckModelText(t.model)}</span>
                </Picked>
              ))}
            </ul>
          )}
          {covered.map((c) => (
            <p key={c.plate} className="text-caption text-muted-foreground">
              {c.model} already covers {c.plate}
            </p>
          ))}
          <Combobox
            aria-label="Add a truck by plate"
            serverFiltered
            options={truckOptions}
            value=""
            placeholder="Add a truck by plate"
            searchPlaceholder="Search plates"
            emptyText={found.state === 'loading' ? 'Searching…' : found.state === 'error' ? 'The trucks didn’t load.' : 'No truck matches.'}
            disabled={trucks.length >= MAX_APPLIES}
            onSearchChange={setQuery}
            onValueChange={(id) => {
              const truck = found.data?.find((t) => t.vehicleId === id);
              if (truck) setValue('trucks', [...trucks, truck], { shouldDirty: true });
            }}
          />
          {errors.trucks?.message && <FieldError errors={[{ message: errors.trucks.message }]} />}
        </div>
      ) : (
        <Button type="button" variant="link" className="self-start px-0" onClick={() => setShowTrucks(true)}>
          Add specific trucks (optional)
        </Button>
      )}
    </FormSection>
  );
}
