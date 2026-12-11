import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { AuditQuery } from '../../../lib/api/auditApi';
import { useRangeCount } from '../hooks/useRangeCount';
import {
  exportBlocked,
  exportParams,
  FORMAT_CHOICES,
  hasNarrowing,
  rowsWords,
  SCOPE_CHOICES,
  type AuditExportFormat,
  type AuditExportScope,
} from '../lib/auditExport';

interface AuditExportMenuProps {
  /** The list's query: every filter, the dates and the garage. */
  filtered: AuditQuery;
  /** What the list shows now; null while it loads. */
  filteredCount: number | null;
  exporting: boolean;
  onExport: (params: AuditQuery) => void;
}

/** QA: Export opens a small menu: the file (CSV or PDF), what goes in it, and how many changes. */
export function AuditExportMenu({ filtered, filteredCount, exporting, onExport }: AuditExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<AuditExportFormat>('csv');
  const [picked, setScope] = useState<AuditExportScope>('filtered');
  const narrowed = hasNarrowing(filtered);
  // With no filter beyond the dates the two choices are the same rows
  const scope: AuditExportScope = narrowed ? picked : 'filtered';
  const range = useRangeCount(exportParams('range', filtered, format), open && scope === 'range');
  const rows = scope === 'filtered' ? filteredCount : range.count;
  const blocked = exportBlocked(rows, format);
  const help = FORMAT_CHOICES.find((c) => c.value === format)?.help;

  const go = () => {
    onExport(exportParams(scope, filtered, format));
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={exporting} aria-busy={exporting || undefined}>
          {exporting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
          Export
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-4 p-4">
        <div className="flex flex-col gap-2">
          <p className="text-small font-semibold text-foreground">File</p>
          <ChoiceChipGroup aria-label="File" value={format} onValueChange={(v) => setFormat(v as AuditExportFormat)}>
            {FORMAT_CHOICES.map((choice) => (
              <ChoiceChip key={choice.value} value={choice.value}>
                {choice.label}
              </ChoiceChip>
            ))}
          </ChoiceChipGroup>
          <p className="text-small text-muted-foreground">{help}</p>
        </div>

        {narrowed && (
          <div className="flex flex-col gap-2">
            <p className="text-small font-semibold text-foreground">What to export</p>
            <ChoiceChipGroup aria-label="What to export" value={scope} onValueChange={(v) => setScope(v as AuditExportScope)} className="flex-col items-stretch">
              {SCOPE_CHOICES.map((choice) => (
                <ChoiceChip key={choice.value} value={choice.value}>
                  {choice.label}
                </ChoiceChip>
              ))}
            </ChoiceChipGroup>
          </div>
        )}

        <div role="status" className="text-small">
          {rows !== null ? (
            <p className="font-medium text-foreground tabular-nums">{rowsWords(rows)} will be exported</p>
          ) : range.failed ? (
            <p className="text-destructive">The count didn’t load. You can still export.</p>
          ) : (
            <p className="text-muted-foreground">Counting…</p>
          )}
          {blocked && <p className="mt-1 text-muted-foreground">{blocked}</p>}
        </div>

        <Button onClick={go} disabled={!!blocked || (rows === null && !range.failed) || exporting}>
          <Download aria-hidden="true" />
          Export {format.toUpperCase()}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
