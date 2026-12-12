import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

/** The search box beside a section's heading. */
export function FindInput({ label, placeholder = label, value, onChange }: { label: string; /** What it searches, when the name alone doesn't say. */ placeholder?: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
      <Input type="search" aria-label={label} placeholder={placeholder} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} className="pl-9" />
    </div>
  );
}
