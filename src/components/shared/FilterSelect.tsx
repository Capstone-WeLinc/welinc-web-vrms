import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface FilterSelectProps {
  /** Shown inside the control before the value: "Status: All". */
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onValueChange: (value: string) => void;
  /** The control's width. */
  className?: string;
}

/** List board r1: a filter that names itself ("Status: All"), so a filter row is one line. */
export function FilterSelect({ label, value, options, onValueChange, className }: FilterSelectProps) {
  const id = useId();
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id} className={cn('w-full', className)}>
          <span className="flex min-w-0 items-center gap-1.5">
            <span aria-hidden="true" className="text-muted-foreground">
              {label}:
            </span>
            <span className="truncate">
              <SelectValue />
            </span>
          </span>
        </SelectTrigger>
        {/* A name can run to 100 characters; it wraps in a popup no wider than a phone. */}
        <SelectContent className="max-w-sm">
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
