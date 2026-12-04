import { Calendar, Clock, Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import type { ExportFormat, ReportInfo } from '@/lib/api/reportsApi';
import { useCan } from '@/lib/permissions/usePermissions';
import { FORMAT_LABELS } from '../hooks/useReportExport';
import { useReportSample } from '../hooks/useReportSample';
import { DATE_BASIS, emptyText, exportBlocked, formatCell } from '../lib/reports';
import { FavoriteButton } from './FavoriteButton';
import { REPORT_ICONS } from './reportIcons';
import { ReportSample } from './ReportSample';

const FORMATS: ExportFormat[] = ['csv', 'xlsx', 'pdf'];

interface Props {
  report: ReportInfo;
  favorite: boolean;
  onToggleFavorite: () => void;
  busy: string | null;
  onExport: (format: ExportFormat) => void;
}

export function ReportPanel({ report, favorite, onToggleFavorite, busy, onExport }: Props) {
  const { data, error, retry } = useReportSample(report.key);
  const canExport = useCan('reports.export');
  const Icon = REPORT_ICONS[report.key];
  const BasisIcon = report.dateBasis === 'none' ? Clock : Calendar;
  const headline = data?.summary[0];
  const mine = busy?.startsWith(`${report.key}:`) ? (busy.split(':')[1] as ExportFormat) : null;

  return (
    <div className="flex min-h-full flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary">
          {Icon && <Icon aria-hidden="true" className="size-5 text-primary" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-heading text-foreground">{report.title}</h2>
          <p className="mt-1 inline-flex items-center gap-1.5 text-caption text-muted-foreground">
            <BasisIcon aria-hidden="true" className="size-3.5" />
            {DATE_BASIS[report.dateBasis]}
          </p>
        </div>
        <FavoriteButton title={report.title} on={favorite} onToggle={onToggleFavorite} />
      </div>
      <p className="text-body text-muted-foreground">{report.description}</p>

      {error ? (
        <ErrorState kind="tile" subject="list" message={error} onRetry={retry} />
      ) : !data ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-28" />
        </div>
      ) : (
        <>
          {headline && (
            <p className="flex items-baseline gap-2.5 rounded-xl bg-muted px-4 py-3">
              <b className="text-title text-foreground tabular-nums">{formatCell(headline.value, headline.type) || 'None'}</b>
              <span className="text-body text-muted-foreground">{headline.label}</span>
            </p>
          )}
          <h3 className="text-caption font-semibold text-muted-foreground">What it looks like</h3>
          {data.rows.length > 0 ? <ReportSample data={data} /> : <p className="text-body text-muted-foreground">{emptyText(report.key)}</p>}
        </>
      )}

      <div className="mt-auto flex gap-2 pt-2">
        <Button asChild className="flex-1">
          <Link to={`/reports/${report.key}`}>Open report</Link>
        </Button>
        {canExport && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={!data || busy !== null}>
                <Download aria-hidden="true" className="size-4" />
                {mine ? `Preparing ${FORMAT_LABELS[mine]}…` : 'Export'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-w-72">
              {FORMATS.map((format) => {
                const blocked = exportBlocked(format, data?.total ?? 0);
                return (
                  <DropdownMenuItem key={format} disabled={blocked !== null} onSelect={() => onExport(format)}>
                    <span className="flex flex-col">
                      {FORMAT_LABELS[format]}
                      {blocked && <span className="text-caption">{blocked}</span>}
                    </span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
