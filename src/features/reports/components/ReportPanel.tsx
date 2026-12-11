import { Calendar, Clock, Download, FileText, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import type { ExportFormat, ReportInfo, SavedReport } from '@/lib/api/reportsApi';
import { readyReportPath } from '../../garages/pickerLogic';
import { useCan } from '@/lib/permissions/usePermissions';
import { FORMAT_LABELS } from '../hooks/useReportExport';
import { useReportSample } from '../hooks/useReportSample';
import { DATE_BASIS, emptyText, exportBlocked, formatCell } from '../lib/reports';
import { FavoriteButton } from './FavoriteButton';
import { REPORT_ICONS } from './reportIcons';
import { ReportSample } from './ReportSample';
import { ScheduledChip } from './ScheduledChip';

const FORMATS: ExportFormat[] = ['csv', 'xlsx', 'pdf'];

interface Props {
  report: ReportInfo;
  favorite: boolean;
  onToggleFavorite: () => void;
  busy: string | null;
  onExport: (format: ExportFormat) => void;
  saved: SavedReport[];
  /** "Daily" when the caller already subscribes */
  subscribed: string | undefined;
  onSchedule: () => void;
  /** The landing's own garage filter: a ready made report opens with it filled in. */
  garageId: string | undefined;
}

export function ReportPanel({ report, favorite, onToggleFavorite, busy, onExport, saved, subscribed, onSchedule, garageId }: Props) {
  const { data, error, retry } = useReportSample(report.key);
  const canExport = useCan('reports.export');
  // Spec 0046, AC-22: a ready made report opens with the landing's garage filled in; saved ones keep their own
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
          {subscribed && <ScheduledChip frequency={subscribed} className="ml-2" />}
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

      <h3 className="text-caption font-semibold text-muted-foreground">Your saved versions</h3>
      {saved.length === 0 ? (
        <p className="text-small text-muted-foreground">None yet. Open the report, set it up, then choose Save.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {saved.map((item) => (
            <li key={item.id}>
              <Link
                to={`/reports/${report.key}?saved=${item.id}`}
                className="flex items-center gap-2.5 rounded-lg bg-muted px-3 py-2 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate text-body font-semibold text-foreground">{item.name}</span>
                <span className="text-caption text-muted-foreground">{item.shared ? 'Shared' : 'Only you'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex gap-2 pt-2">
        <Button asChild className="flex-1">
          <Link to={readyReportPath(report.key, !!report.filters?.includes('garageId'), garageId)}>Open report</Link>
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
        {!subscribed && (
          <Button variant="outline" onClick={onSchedule}>
            <Mail aria-hidden="true" className="size-4" />
            Schedule
          </Button>
        )}
      </div>
    </div>
  );
}
