import type { Control } from 'react-hook-form';
import { useWatch } from 'react-hook-form';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Callout } from '../../../components/shared/Callout';
import type { EntryFormInput, EntryFormValues } from '../lib/entryFormSchema';
import { truckModelText } from '@/lib/utils/truckModel';

interface PreviewSheetProps {
  control: Control<EntryFormInput, unknown, EntryFormValues>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** What a mechanic will read, from what is typed now (spec 0044, AC-41). No costs. */
export function PreviewSheet({ control, open, onOpenChange }: PreviewSheetProps) {
  const values = useWatch({ control });
  const steps = (values.steps ?? []).map((s) => s.text?.trim()).filter(Boolean);
  const parts = (values.parts ?? []).filter((p) => p.text?.trim());
  const applies = [...(values.truckModels ?? []).map((m) => truckModelText(m.label)), ...(values.trucks ?? []).map((t) => t.plate)].join(', ');
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="pr-14">
          <SheetTitle>{values.name?.trim() || 'Untitled guide'}</SheetTitle>
          <SheetDescription>Preview of the mechanic’s view</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4 pb-6 text-body">
          {values.safetyNotes?.trim() && <Callout tone="warning">{values.safetyNotes.trim()}</Callout>}
          <section>
            <h3 className="mb-2 text-group">Fix steps</h3>
            <ol className="list-decimal divide-y divide-divider pl-5">
              {steps.map((step, i) => (
                <li key={i} className="py-2">
                  {step}
                </li>
              ))}
            </ol>
          </section>
          {parts.length > 0 && (
            <section>
              <h3 className="mb-2 text-group">Typical parts</h3>
              <ul className="divide-y divide-divider">
                {parts.map((part, i) => (
                  <li key={i} className="flex justify-between gap-3 py-2">
                    <span>
                      {part.text} {part.partNumber && <span className="font-mono text-caption text-muted-foreground">{part.partNumber}</span>}
                    </span>
                    <span className="tabular-nums">×{part.quantity}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h3 className="mb-2 text-group">What you see</h3>
            <p className="whitespace-pre-wrap">{values.symptoms}</p>
          </section>
          <section>
            <h3 className="mb-2 text-group">Applies to</h3>
            <p>{applies || 'All trucks'}</p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
