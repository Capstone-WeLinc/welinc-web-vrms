import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { ReportPreview, SummaryTile } from '@/lib/api/reportsApi';
import { captionText, detailText, drillOf, splitTiles, tileText, type Drilled } from '../lib/reportView';
import { Skeleton } from '@/components/ui/skeleton';

const LINK = 'rounded font-semibold text-primary underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring';

/** The headline while a caption link's filter is on: "20 closed late, of 27 closed" and the way back. */
export function DrilledHeadline({ drilled, total, onShowAll }: { drilled: Drilled; total: { text: string; count: string } | null; onShowAll: () => void }) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <p className="flex items-baseline gap-2">
        <span className="text-display text-foreground tabular-nums">{drilled.figure}</span>
        <span className="text-group font-medium text-foreground">
          {drilled.label}
          {total && `, ${total.text}`}
        </span>
      </p>
      <button type="button" onClick={onShowAll} className={`text-body ${LINK}`}>
        {total ? `Show all ${total.count}` : 'Show all'}
      </button>
    </div>
  );
}

/** The one figure of the table card, its caption, and Details (spec 0041, Headline). */
export function ReportHeadline({ reportKey, summary, onDrill, loading }: { reportKey: string; summary: ReportPreview['summary'] | null; onDrill: (tile: SummaryTile) => void; loading: boolean }) {
  if (loading && !summary) return <Skeleton className="h-9 w-56" />;
  const parts = summary ? splitTiles(reportKey, summary) : null;
  if (!parts || !summary) return <div />;
  const { figure, label } = tileText(parts.head);
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <p className="flex items-baseline gap-2">
        <span className="text-display text-foreground tabular-nums">{figure}</span>
        <span className="text-group font-medium text-foreground">{label}</span>
      </p>
      {parts.caption.length > 0 && (
        <p className="text-body text-muted-strong">
          {parts.caption.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ', '}
              {drillOf(t) ? (
                <button type="button" onClick={() => onDrill(t)} className={LINK}>
                  {captionText(reportKey, t, summary)}
                </button>
              ) : (
                captionText(reportKey, t, summary)
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

export function DetailsMenu({ reportKey, summary }: { reportKey: string; summary: ReportPreview['summary'] | null }) {
  const parts = summary ? splitTiles(reportKey, summary) : null;
  if (!parts || parts.details.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          Details
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        <DropdownMenuLabel className="sr-only">Details</DropdownMenuLabel>
        <dl className="flex flex-col gap-2 p-2">
          {parts.details.map((t) => (
            <div key={t.id} className="flex items-baseline justify-between gap-6">
              <dt className="text-body text-muted-strong">{t.label}</dt>
              <dd className="text-body font-semibold tabular-nums">{detailText(t)}</dd>
            </div>
          ))}
        </dl>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
