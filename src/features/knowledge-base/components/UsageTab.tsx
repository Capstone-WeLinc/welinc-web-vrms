import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '../../../components/shared/ErrorState';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { decideTicketChange, FEEDBACK_REASONS, type EntryUsage, type UsagePeriod } from '../../../lib/api/knowledgeApi';
import { useEntryUsage } from '../hooks/useKnowledgeData';

const PERIODS: { value: UsagePeriod; label: string }[] = [
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'all', label: 'All time' },
];

const reasonLabel = (reason: string) => FEEDBACK_REASONS.find((r) => r.value === reason)?.label ?? reason;
const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleString('en-PH', { month: 'short', timeZone: 'UTC' });
const reasons = (rows: { reason: string; count: number }[]) => rows.map((r) => `${reasonLabel(r.reason)} ${r.count}`).join(', ');

function Row({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <li className="flex items-baseline gap-4 py-2.5 text-body">
      <span className="min-w-0 flex-1 text-foreground">{label}</span>
      <span className="w-10 text-right font-semibold text-foreground tabular-nums">{value}</span>
      <span className="min-w-0 flex-1 text-caption text-muted-foreground">{note}</span>
    </li>
  );
}

function Breakdown({ usage, period, onPeriod }: { usage: EntryUsage; period: UsagePeriod; onPeriod: (p: UsagePeriod) => void }) {
  const { followed, repeatRepairs: repeats, returnedAtVerify: returned } = usage;
  return (
    <Card className="gap-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-group font-semibold text-foreground">How it adds up</h2>
        <Select value={period} onValueChange={(v) => onPeriod(v as UsagePeriod)}>
          <SelectTrigger aria-label="Period" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {PERIODS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <ul className="flex flex-col divide-y divide-divider border-t border-divider">
        <Row label="Suggested" value={usage.suggested} note="On tickets" />
        <Row label="Picked" value={usage.picked} note={usage.skipShare != null ? `${usage.skipShare}% skipped` : undefined} />
        <Row label="Followed" value={followed.count} note={followed.share != null ? `${followed.share}% of ${followed.of} answered` : undefined} />
        <Row label="Not followed" value={usage.notFollowed.reduce((n, r) => n + r.count, 0)} note={reasons(usage.notFollowed)} />
        <Row label="Flags" value={usage.flags.reduce((n, r) => n + r.count, 0)} note={reasons(usage.flags)} />
        <Row label="Repeat repairs" value={repeats.count} note="Came back within the window" />
        <Row label="Returned at verify" value={returned.count} note={`Of ${returned.of} uses`} />
      </ul>
      {repeats.links.length > 0 && (
        <ul aria-label="Repeat repairs" className="flex flex-col gap-1 border-t border-divider pt-3 text-caption text-muted-foreground">
          {repeats.links.map((l) => (
            <li key={`${l.fromTicketId}-${l.laterTicketId}`}>
              <Link to={`/repairs/${l.fromTicketId}`} className="font-mono text-muted-strong hover:underline">
                {l.fromNumber}
              </Link>{' '}
              came back as{' '}
              <Link to={`/repairs/${l.laterTicketId}`} className="font-mono text-muted-strong hover:underline">
                {l.laterNumber}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto pt-2 text-caption text-muted-foreground">Fixed first time: the truck did not come back for the same issue within the repeat repair window.</p>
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
    <section aria-label="Ticket changes" className="flex flex-col gap-2 border-t border-border pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-group font-semibold text-foreground">Ticket changes</h2>
        <span className="text-caption text-muted-foreground">steps changed on tickets</span>
      </div>
      <ul className="flex flex-col divide-y divide-divider">
        {groups.map((g) => (
          <li key={`${g.kind}|${g.textKey}`} className="flex flex-col gap-1 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 text-body break-words text-foreground">
                {g.kind === 'ADDED' ? 'Added' : 'Reworded'}: {g.label}
                {g.was && <span className="block text-caption text-muted-foreground">was: {g.was}</span>}
              </p>
              <span className="shrink-0 text-caption text-muted-foreground tabular-nums">{g.tickets === 1 ? '1 ticket' : `${g.tickets} tickets`}</span>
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
    </section>
  );
}

function Trend({ trend }: { trend: EntryUsage['trend'] }) {
  const peak = Math.max(1, ...trend.map((t) => t.uses));
  return (
    <Card className="gap-4 p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-group font-semibold text-foreground">Uses per month</h2>
        <span className="text-caption text-muted-foreground">bar label: fixed first time</span>
      </div>
      {trend.length === 0 ? (
        <p className="text-body text-muted-foreground">No uses yet. This fills in as tickets link this guide.</p>
      ) : (
        <ol className="flex h-52 items-end gap-3 border-b border-border">
          {trend.map((t) => {
            const rate = t.uses === 0 ? 0 : Math.floor((t.fixedFirstTime * 100) / t.uses);
            return (
              <li key={t.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className="text-caption font-semibold text-foreground tabular-nums">{rate}%</span>
                <span
                  className="w-full max-w-9 rounded-t-md bg-primary/25"
                  style={{ height: `${(t.uses / peak) * 80}%` }}
                  role="img"
                  aria-label={`${monthLabel(t.month)}: ${t.uses} uses, ${rate}% fixed first time`}
                />
              </li>
            );
          })}
        </ol>
      )}
      {trend.length > 0 && (
        <ol aria-hidden="true" className="-mt-2 flex gap-3">
          {trend.map((t) => (
            <li key={t.month} className="min-w-0 flex-1 text-center text-caption text-muted-foreground">
              {monthLabel(t.month)}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/** The Usage tab (AC-17): the breakdown as a short table, then the monthly trend. Editors only. */
export function UsageTab({ entryId, period, onPeriod, canDecide }: { entryId: string; period: UsagePeriod; onPeriod: (p: UsagePeriod) => void; canDecide: boolean }) {
  const usage = useEntryUsage(entryId, period);
  if (usage.state === 'error') {
    return <ErrorState kind="page" title="Couldn’t load usage." message={usage.errorMessage ?? 'Check your connection, then try again.'} onRetry={usage.retry} retryText="Retry" />;
  }
  if (!usage.data) {
    return (
      <div aria-hidden="true" className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
      <Breakdown usage={usage.data} period={period} onPeriod={onPeriod} />
      <div className="flex flex-col gap-4">
        <Trend trend={usage.data.trend} />
        <Card className="p-5">
          <TicketChanges entryId={entryId} groups={usage.data.ticketChanges} canDecide={canDecide} onDecided={usage.retry} />
          {usage.data.ticketChanges.length === 0 && <p className="text-body text-muted-foreground">No steps changed on tickets yet.</p>}
        </Card>
      </div>
    </div>
  );
}
