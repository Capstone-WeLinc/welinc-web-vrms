import { useWatch } from 'react-hook-form';
import { FormField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { cn } from '@/lib/utils';
import { FieldRow, FormSection } from '../../../components/shared/FormSection';
import { PRIORITY_DOT } from '../../../components/shared/priorityStyles';
import type { IssueCategory } from '../../../lib/api/knowledgeApi';
import type { KnowledgeComponent } from '../../../lib/api/knowledgeLookupsApi';
import { PRIORITY_OPTIONS } from '../../../lib/repairOptions';
import {
  NAME_LIMIT,
  SAFETY_LIMIT,
  SYMPTOMS_LIMIT,
  TEMPLATE_LIMIT,
  type EntryFormControl,
} from '../lib/entryFormSchema';

// A Select can't hold an empty value.
const NONE = 'none';

type TextName = 'symptoms' | 'descriptionTemplate' | 'safetyNotes';

/** "123 / 1000", red once over the limit. */
function CharCount({ control, name, limit }: { control: EntryFormControl; name: TextName; limit: number }) {
  const value = useWatch({ control, name }) ?? '';
  return (
    <p className={cn('-mt-3 self-end text-caption tabular-nums', value.length > limit ? 'text-destructive' : 'text-muted-foreground')}>
      {value.length} / {limit}
    </p>
  );
}

interface BasicsSectionProps {
  control: EntryFormControl;
  categories: IssueCategory[];
  /** Every component; the list shows the chosen system's own. Null while it can't be read. */
  components: KnowledgeComponent[] | null;
  /** A new system clears the component, which belongs to the old one. */
  onSystemChange: () => void;
}

export function BasicsSection({ control, categories, components, onSystemChange }: BasicsSectionProps) {
  const categoryId = useWatch({ control, name: 'categoryId' });
  const componentId = useWatch({ control, name: 'componentId' });
  const options = (components ?? []).filter((c) => c.categoryId === categoryId && (c.isActive || c.id === componentId));
  return (
    <FormSection title="Basics">
      <FormField
        control={control}
        name="name"
        label="Name"
        required
        description="What a mechanic would call it, like 'Brake pads worn'."
        render={({ field, controlProps }) => <Input {...field} {...controlProps} maxLength={NAME_LIMIT} className="h-11 text-base-input md:h-10 md:text-body" />}
      />
      <FieldRow>
        <FormField
          control={control}
          name="categoryId"
          label="System"
          required
          render={({ field, controlProps }) => (
            <Select
              name={field.name}
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                onSystemChange();
              }}
            >
              <SelectTrigger {...controlProps} ref={field.ref} onBlur={field.onBlur} className="h-11 w-full md:h-10">
                <SelectValue placeholder="Choose a system" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.isActive ? c.name : `${c.name} (inactive)`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {components && (
          <FormField
            control={control}
            name="componentId"
            label="Component"
            description="Optional."
            render={({ field, controlProps }) => (
              <Select name={field.name} value={field.value || NONE} onValueChange={(value) => field.onChange(value === NONE ? '' : value)}>
                <SelectTrigger {...controlProps} ref={field.ref} onBlur={field.onBlur} className="h-11 w-full md:h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {options.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.isActive ? c.name : `${c.name} (inactive)`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </FieldRow>
      <FieldRow>
        <FormField
          control={control}
          name="estimatedHours"
          label="Estimated hours"
          description="Shown until 3 repairs give a real number."
          render={({ field, controlProps }) => (
            <Input
              {...field}
              {...controlProps}
              type="number"
              inputMode="decimal"
              min={0.25}
              max={200}
              step={0.25}
              placeholder="For example 1.5"
              className="h-11 text-base-input tabular-nums md:h-10 md:text-body"
            />
          )}
        />
      </FieldRow>
      <FormField
        control={control}
        name="suggestedPriority"
        label="Suggested priority"
        required
        description="Raises the ticket's priority when this guide is picked."
        render={({ field, controlProps, labelId }) => (
          <ChoiceChipGroup
            id={controlProps.id}
            aria-labelledby={labelId}
            aria-describedby={controlProps['aria-describedby']}
            value={field.value}
            onValueChange={field.onChange}
            className="grid w-full grid-cols-2 sm:flex sm:w-fit"
          >
            {PRIORITY_OPTIONS.map((option) => (
              <ChoiceChip
                key={option.value}
                value={option.value}
                ref={option.value === field.value ? field.ref : undefined}
                onBlur={field.onBlur}
              >
                <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-full', PRIORITY_DOT[option.value])} />
                {option.label}
              </ChoiceChip>
            ))}
          </ChoiceChipGroup>
        )}
      />
    </FormSection>
  );
}

export function LooksLikeSection({ control }: { control: EntryFormControl }) {
  return (
    <FormSection title="What you see">
      <FormField
        control={control}
        name="symptoms"
        label="Symptoms"
        required
        description="What the driver or mechanic notices. Search matches these words."
        render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={4} className="text-base-input md:text-body" />}
      />
      <CharCount control={control} name="symptoms" limit={SYMPTOMS_LIMIT} />
      <FormField
        control={control}
        name="descriptionTemplate"
        label="Description template"
        description="Fills the issue description when picked in the repair form."
        render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={3} className="text-base-input md:text-body" />}
      />
      <CharCount control={control} name="descriptionTemplate" limit={TEMPLATE_LIMIT} />
    </FormSection>
  );
}

export function SafetySection({ control }: { control: EntryFormControl }) {
  return (
    <FormSection title="Safety">
      <FormField
        control={control}
        name="safetyNotes"
        label="Safety notes"
        description="Shown first on the guide and on the ticket, in a warning box."
        render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={3} className="text-base-input md:text-body" />}
      />
      <CharCount control={control} name="safetyNotes" limit={SAFETY_LIMIT} />
    </FormSection>
  );
}
