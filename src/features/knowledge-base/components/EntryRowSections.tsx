import { useState } from 'react';
import { Controller, useFieldArray, useFormState, type UseFormSetValue } from 'react-hook-form';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  EMPTY_PART_ROW,
  MAX_PARTS,
  MAX_STEPS,
  PART_LIMIT,
  PART_NUMBER_LIMIT,
  STEP_LIMIT,
  type EntryFormControl,
  type EntryFormInput,
} from '../lib/entryFormSchema';
import { SortableRows, type RowInputProps } from './SortableRows';

interface SectionProps {
  control: EntryFormControl;
  setValue: UseFormSetValue<EntryFormInput>;
}

// Borderless until hovered or focused, like the ticket's Edit steps rows.
const BORDERLESS = 'h-11 border-transparent bg-transparent text-base-input shadow-none hover:border-input md:text-body';

function Cell({ control, name, label, maxLength, className, input, inputMode, placeholder }: {
  control: EntryFormControl;
  name: `steps.${number}.text` | `parts.${number}.${'text' | 'quantity' | 'partNumber' | 'cost'}`;
  label: string;
  maxLength: number;
  className?: string;
  input?: RowInputProps;
  inputMode?: 'numeric' | 'decimal';
  placeholder?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <div className={className}>
          <Input
            {...field}
            {...input}
            value={field.value ?? ''}
            aria-label={label}
            aria-invalid={fieldState.invalid || undefined}
            maxLength={maxLength}
            inputMode={inputMode}
            placeholder={placeholder}
            autoComplete="off"
            className={BORDERLESS}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </div>
      )}
    />
  );
}

export function StepsSection({ control, setValue, highlight }: SectionProps & { highlight?: number | null }) {
  const { fields, insert, remove, move } = useFieldArray({ control, name: 'steps' });
  // Kept by row id, so the tint follows the step when rows move.
  const [highlightId] = useState(() => (highlight == null ? undefined : fields[highlight]?.id));
  const { errors } = useFormState({ control, name: 'steps' });
  return (
    <SortableRows
      title="Fix steps"
      noun="step"
      highlightId={highlightId}
      ids={fields.map((f) => f.id)}
      max={MAX_STEPS}
      minRows={1}
      listError={errors.steps?.message ?? errors.steps?.root?.message}
      onInsert={(index, texts) => insert(index, texts.map((text) => ({ text })), { focusIndex: index + texts.length - 1 })}
      onRemove={remove}
      onMove={move}
      onFill={(index, text) => setValue(`steps.${index}.text`, text, { shouldDirty: true })}
    >
      {(index, input) => <Cell control={control} name={`steps.${index}.text`} label={`Step ${index + 1}`} maxLength={STEP_LIMIT} input={input} />}
    </SortableRows>
  );
}

export function PartsSection({ control, setValue }: SectionProps) {
  const { fields, insert, remove, move } = useFieldArray({ control, name: 'parts' });
  const { errors } = useFormState({ control, name: 'parts' });
  return (
    <SortableRows
      title="Typical parts"
      noun="part"
      ids={fields.map((f) => f.id)}
      max={MAX_PARTS}
      minRows={0}
      emptyText="No parts yet. Add the ones this fix usually needs."
      listError={errors.parts?.message ?? errors.parts?.root?.message}
      onInsert={(index, texts) =>
        insert(index, texts.map((text) => ({ ...EMPTY_PART_ROW, text })), { focusName: `parts.${index + texts.length - 1}.text` })
      }
      onRemove={remove}
      onMove={move}
      onFill={(index, text) => setValue(`parts.${index}.text`, text, { shouldDirty: true })}
    >
      {(index, input) => (
        <div className="flex flex-wrap gap-1">
          <Cell control={control} name={`parts.${index}.text`} label={`Part ${index + 1} name`} placeholder="Part name" maxLength={PART_LIMIT} input={input} className="basis-full" />
          <Cell control={control} name={`parts.${index}.quantity`} label={`Part ${index + 1} quantity`} placeholder="Qty" maxLength={2} inputMode="numeric" className="w-16" />
          <Cell control={control} name={`parts.${index}.partNumber`} label={`Part ${index + 1} number`} placeholder="Part number" maxLength={PART_NUMBER_LIMIT} className="min-w-0 flex-1" />
          <Cell control={control} name={`parts.${index}.cost`} label={`Part ${index + 1} estimated unit cost in pesos`} placeholder="₱ each" maxLength={10} inputMode="decimal" className="w-28" />
        </div>
      )}
    </SortableRows>
  );
}
