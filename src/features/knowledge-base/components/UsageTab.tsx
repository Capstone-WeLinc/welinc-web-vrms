import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ErrorState } from '../../../components/shared/ErrorState';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { decideTicketChange, type EntryUsage, type UsagePeriod, type UsageRange } from '../../../lib/api/knowledgeApi';
import { formatReadableDate } from '../../../lib/utils/format';
import { useEntryUsage } from '../hooks/useKnowledgeData';
import { didntComeBackHelp } from '../lib/guideHeadline';
import { dayWord, funnelSteps, isUsableRange, monthBars, shortNumber, USAGE_PERIODS } from '../lib/usageView';

const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
const monthLong = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const DEFINITION = 'cursor-help underline decoration-dotted underline-offset-4';

/** One period for the whole tab: a preset, or two days. A custom range is sent only once both days are valid. */
function PeriodPicker({ range, onRange, shown }: { range: UsageRange; onRange: (r: UsageRange) => void; shown: string | null }) {
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const bad = range.period === 'custom' && from !== '' && to !== '' && !isUsableRange(from, to);
  const edit = (next: { from?: string; to?: string }) => {
    const f = next.from ?? from;
    const t = next.to ?? to;
    setFrom(f);
    setTo(t);
    if (isUsableRange(f, t)) onRange({ period: 'custom', from: f, to: t });
  };
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {shown && <span className="text-caption text-muted-foreground tabular-nums">Showing {shown}</span>}
      <Select
        value={range.period}
        onValueChange={(v) => {
          const period = v as UsagePeriod;
          if (period !== 'custom') onRange({ period, from: '', to: '' });
          else if (isUsableRange(from, to)) onRange({ period, from, to });
          else onRange({ ...range, period });
        }}
      >
        <SelectTrigger aria-label="Period" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {USAGE_PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {range.period === 'custom' && (
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">Custom range</legend>
          <Input type="date" aria-label="From" aria-invalid={bad || undefined} className="w-40" value={from} onChange={(e) => edit({ from: e.target.value })} />
          <span className="text-caption text-muted-foreground">to</span>
          <Input type="date" aria-label="To" aria-invalid={bad || undefined} className="w-40" value={to} onChange={(e) => edit({ to: e.target.value })} />
          {bad && <span className="text-caption text-error">From must not be after to.</span>}
        </fieldset>
      )}
    </div>
  );
}

function Tile({ value, label, note, tone, dark }: { value: number | null; label: React.ReactNode; note?: string; tone: string; dark?: boolean }) {
  return (
    <div className={cn('flex-1 rounded-lg px-4 py-2', tone, dark ? 'text-primary-foreground' : 'text-foreground')}>
      <div className="flex items-baseline gap-2.5">
        <span className="text-heading font-semibold tabular-nums">{value ?? '—'}</span>
        <span className="text-body font-semibold">{label}</span>
      </div>
      {note && <div className={cn('text-caption tabular-nums', dark ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{note}</div>}
    </div>
  );
}

const Arrow = () => (
  <span aria-hidden="true" className="-mx-1 self-center text-heading text-muted-foreground">
    ›
  </span>
);

function Funnel({ usage, range, onRange }: { usage: EntryUsage; range: UsageRange; onRange: (r: UsageRange) => void }) {
  const f = funnelSteps(usage);
  const first = usage.range?.from;
  const shown = first ? `${formatReadableDate(first)} to ${formatReadableDate(usage.range?.to ?? new Date())}` : null;
  return (
    <Card className="gap-2 px-5 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-group font-semibold text-foreground">From suggestion to fix</h2>
        <span className="ml-auto">
          <PeriodPicker range={range} onRange={onRange} shown={shown} />
        </span>
      </div>
      <div className="flex gap-2">
        <Tile value={f.suggested} label="Suggested" note="on tickets" tone="bg-muted" />
        <Arrow />
        <Tile value={f.picked} label="Picked" note={`${f.skipped} skipped`} tone="bg-primary/10" />
        <Arrow />
        <Tile value={f.followed} label="Followed to the end" note={`${f.stoppedEarly} stopped early`} tone="bg-primary/25" />
        <Arrow />
        <Tile
          value={f.fixed}
          label={
            <span title={didntComeBackHelp(usage.repeatWindowDays)} className={DEFINITION}>
              Didn’t come back
            </span>
          }
          note={f.cameBack != null ? `${f.cameBack} came back` : undefined}
          tone="bg-primary"
          dark
        />
      </div>
    </Card>
  );
}

/** Uses per month: the stack of trucks that didn't come back below the ones that did; hover shows the numbers. */
function MonthBars({ trend }: { trend: EntryUsage['trend'] }) {
  const { peak, bars } = monthBars(trend);
  const mid = Math.round(peak / 2);
  return (
    <Card className="min-w-0 gap-3 px-5 py-3.5 lg:col-span-2">
      <h2 className="text-group font-semibold text-foreground">Uses per month</h2>
      {bars.length === 0 ? (
        <p className="text-body text-muted-foreground">No uses yet. This fills in as tickets link this guide.</p>
      ) : (
        <>
          <div className="flex gap-2.5">
            <div aria-hidden="true" className="flex h-40 flex-col justify-between pb-6 text-right text-caption text-muted-foreground tabular-nums">
              <span>{peak}</span>
              <span>{mid}</span>
              <span>0</span>
            </div>
            <ol className="flex min-w-0 flex-1 gap-2.5 border-l border-border pl-2.5">
              {bars.map((b) => (
                <li key={b.month} className="group relative flex h-40 min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                  <div className="flex h-32 w-full items-end justify-center" role="img" aria-label={`${monthLong(b.month)}: ${b.uses} uses, ${b.fixed} didn’t come back, ${b.cameBack} came back`}>
                    <div className="flex w-full max-w-11 flex-col-reverse overflow-hidden rounded-t-md group-hover:outline-2 group-hover:outline-primary" style={{ height: `${b.height}%` }}>
                      <div className="bg-primary/50" style={{ height: `${100 - b.backShare}%` }} />
                      <div className="bg-primary/15" style={{ height: `${b.backShare}%` }} />
                    </div>
                  </div>
                  <span className="text-caption text-muted-foreground">{monthLabel(b.month)}</span>
                  <div className="pointer-events-none absolute bottom-full z-10 hidden rounded-lg bg-foreground px-2.5 py-2 text-small leading-snug whitespace-nowrap text-background group-hover:block">
                    <b className="font-semibold">{monthLong(b.month)}</b>
                    <br />
                    {b.uses} {b.uses === 1 ? 'use' : 'uses'}, {b.fixed} didn’t come back
                    <br />
                    {b.cameBack} came back
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="flex gap-3.5 pl-8 text-caption text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-xs bg-primary/50" />
              Didn’t come back
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-xs bg-primary/15" />
              Came back
            </span>
          </p>
        </>
      )}
    </Card>
  );
}

/** Repairs that came back: the truck, where, how long after, and the two tickets. */
function CameBackTable({ repeats }: { repeats: EntryUsage['repeatRepairs'] }) {
  const [all, setAll] = useState(false);
  const rows = all ? repeats.links : repeats.links.slice(0, 4);
  return (
    <Card className="min-w-0 gap-1.5 lg:col-span-3 px-5 py-3.5">
      <h2 className="flex items-baseline justify-between gap-3 text-group font-semibold text-foreground">
        Repairs that came back
        <span className="text-small font-normal text-muted-foreground tabular-nums">{repeats.count} in this period</span>
      </h2>
      {repeats.links.length === 0 ? (
        <p className="text-body text-muted-foreground">Nothing came back in this period.</p>
      ) : (
        <>
          <table className="w-full border-collapse text-small">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="border-b border-border py-1.5 pr-2 font-medium">Truck</th>
                <th className="border-b border-border py-1.5 pr-2 font-medium">Garage</th>
                <th className="border-b border-border py-1.5 pr-2 font-medium">Back after</th>
                <th className="border-b border-border py-1.5 font-medium">Tickets</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={`${l.fromTicketId}-${l.laterTicketId}`} className="border-b border-divider align-baseline">
                  <td className="py-1.5 pr-2">
                    {l.plate && <span className="font-semibold text-foreground">{l.plate}</span>}{' '}
                    <span className="text-muted-foreground">{[l.make, l.model].filter(Boolean).join(' ')}</span>
                  </td>
                  <td className="py-1.5 pr-2">{l.garage ?? ''}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{l.backAfterDays != null ? dayWord(l.backAfterDays) : ''}</td>
                  <td className="py-1.5 font-mono text-caption font-medium whitespace-nowrap text-muted-strong">
                    <Link to={`/repairs/${l.fromTicketId}`} className="hover:underline">
                      {l.fromNumber}
                    </Link>{' '}
                    →{' '}
                    <Link to={`/repairs/${l.laterTicketId}`} className="hover:underline" title={l.laterNumber}>
                      {shortNumber(l.laterNumber)}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {repeats.links.length > 4 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="self-start rounded-md text-small font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              {all ? 'Show fewer' : `Show all ${repeats.links.length}`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

/** Steps added or reworded on this guide's tickets, with the two decisions for editors (AC-17, AC-29). */
function TicketChanges({ entryId, groups, canDecide, onDecided }: { entryId: string; groups: EntryUsage['ticketChanges']; canDecide: boolean; onDecided: () => void }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  if (groups.length === 0) return null;

  const decide = async (g: EntryUsage['ticketChanges'][number], decision: 'ADDED_TO_DRAFT' | 'IGNORED') => {
    setBusy(g.textKey);
    try {
      const result = await decideTicketChange({ entryId, kind: g.kind, textKey: g.textKey, decision });
      if (decision === 'ADDED_TO_DRAFT') {
        if (result.appendedFallback) showToast('Couldn’t find the step it rewords. Added at the end.', 'info');
        navigate(`/knowledge-base/${entryId}/edit`);
        return;
      }
      showToast('Ignored', 'success');
      onDecided();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save that decision.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card aria-label="Steps added on tickets" className="px-5 py-2.5">
      <ul className="flex flex-col divide-y divide-divider">
        {groups.map((g) => (
          <li key={`${g.kind}|${g.textKey}`} className="flex flex-col gap-1 py-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 text-body break-words text-foreground">
                <span className="font-semibold">{g.tickets === 1 ? '1 ticket' : `${g.tickets} tickets`} {g.kind === 'ADDED' ? 'added a step' : 'reworded a step'}: </span>
                {g.label}
                {g.was && <span className="block text-caption text-muted-foreground">was: {g.was}</span>}
              </p>
            </div>
            {canDecide && g.inReview && !g.decided && (
              <div className="-ml-2 flex gap-1">
                <Button type="button" variant="ghost" size="sm" disabled={busy !== null} onClick={() => void decide(g, 'ADDED_TO_DRAFT')}>
                  Add to next version
                </Button>
                <Button type="button" variant="ghost" size="sm" className="text-muted-strong" disabled={busy !== null} onClick={() => void decide(g, 'IGNORED')}>
                  Ignore
                </Button>
              </div>
            )}
            {g.decided && <p className="text-caption text-muted-foreground">Decided</p>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The Usage tab (AC-17): one period for the whole tab, the funnel, uses per month, repairs that came back, and steps added on tickets. Editors only. */
export function UsageTab({ entryId, range, onRange, canDecide }: { entryId: string; range: UsageRange; onRange: (r: UsageRange) => void; canDecide: boolean }) {
  const usage = useEntryUsage(entryId, range);
  if (usage.state === 'error') {
    return <ErrorState kind="page" title="Couldn’t load usage." message={usage.errorMessage ?? 'Check your connection, then try again.'} onRetry={usage.retry} retryText="Retry" />;
  }
  if (!usage.data) {
    return (
      <div aria-hidden="true" className="flex flex-col gap-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Funnel usage={usage.data} range={range} onRange={onRange} />
      <div className="grid gap-4 lg:grid-cols-5">
        <MonthBars trend={usage.data.trend} />
        <CameBackTable repeats={usage.data.repeatRepairs} />
      </div>
      <TicketChanges entryId={entryId} groups={usage.data.ticketChanges} canDecide={canDecide} onDecided={usage.retry} />
    </div>
  );
}
