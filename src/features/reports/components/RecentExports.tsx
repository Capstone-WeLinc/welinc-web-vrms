import { Download } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ExportFormat, RecentExport } from '@/lib/api/reportsApi';
import { cn } from '@/lib/utils';
import { FORMAT_LABELS } from '../hooks/useReportExport';
import { failureReason } from '../lib/reports';

const when = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Manila' });

interface Props {
  exports: RecentExport[] | null;
  error: string;
  onRetry: () => void;
  busy: string | null;
  onAgain: (item: RecentExport, format: ExportFormat) => void;
}

export function RecentExports({ exports, error, onRetry, busy, onAgain }: Props) {
  if (error) return <ErrorState kind="tile" subject="list" message={error} onRetry={onRetry} />;
  if (!exports) return <Skeleton className="m-2 h-24" />;
  if (exports.length === 0) return <EmptyState icon={Download} title="Nothing exported yet" />;
  return (
    <ul className="divide-y divide-border">
      {exports.map((item) => {
        const reason = failureReason(item.outcome);
        const useExcel = item.outcome === 'failed: PDF_TOO_MANY_ROWS';
        const format = useExcel ? 'xlsx' : item.format;
        return (
          <li key={item.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <span
              className={cn(
                'w-14 shrink-0 rounded-full py-0.5 text-center text-caption font-semibold',
                reason ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-secondary-foreground',
              )}
            >
              {FORMAT_LABELS[item.format]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-semibold text-foreground">{item.title}</span>
              <span className={cn('block text-small', reason ? 'text-destructive' : 'text-muted-foreground')}>
                {when.format(new Date(item.createdAt))}
                {', '}
                {reason ?? `${(item.rows ?? 0).toLocaleString('en-US')} ${item.rows === 1 ? 'row' : 'rows'}`}
              </span>
            </span>
            {item.query !== null && (
              <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => onAgain(item, format)}>
                {busy === item.id ? `Preparing ${FORMAT_LABELS[format]}…` : useExcel ? 'Use Excel' : 'Export again'}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
