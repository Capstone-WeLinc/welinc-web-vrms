import { AlertCircle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** A read that failed, with a retry for that read only. */
export function ListError({ message, retrying, onRetry }: { message: string; retrying?: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-destructive">
      <span className="flex items-center gap-1.5">
        <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
        {message}
      </span>
      <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" loading={retrying} onClick={onRetry}>
        {!retrying && <RotateCw aria-hidden="true" />}
        Try again
      </Button>
    </div>
  );
}
