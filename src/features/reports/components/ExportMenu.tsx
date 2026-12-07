import { ChevronDown, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { ExportFormat } from '@/lib/api/reportsApi';
import { FORMAT_LABELS } from '../hooks/useReportExport';
import { exportBlocked } from '../lib/reports';

interface Props {
  /** Rows in the whole result; null while unknown */
  total: number | null;
  /** Nothing to export (empty or failed) */
  disabled: boolean;
  /** The format being prepared, if any */
  busy: ExportFormat | null;
  onExport: (format: ExportFormat) => void;
}

const FORMATS: ExportFormat[] = ['csv', 'xlsx', 'pdf'];

/** Spec 0041, AC-18 to AC-24: CSV, Excel and PDF; an item that can't run says why under its name. */
export function ExportMenu({ total, disabled, busy, onExport }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={disabled || total === null}>
          <Download aria-hidden="true" />
          Export
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-60">
        {FORMATS.map((format) => {
          const reason = total === null ? null : exportBlocked(format, total);
          const working = busy === format;
          return (
            <DropdownMenuItem key={format} disabled={!!reason || busy !== null} onSelect={() => onExport(format)} className="flex-col items-start gap-0.5">
              <span>{working ? `Preparing ${FORMAT_LABELS[format]}…` : FORMAT_LABELS[format]}</span>
              {reason && <span className="text-small whitespace-normal text-muted-strong">{reason}</span>}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
