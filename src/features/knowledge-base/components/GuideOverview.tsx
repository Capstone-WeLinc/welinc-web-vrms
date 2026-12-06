import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import type { KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { formatPeso, formatReadableDate } from '../../../lib/utils/format';

const PLATE = 'text-small font-semibold tracking-wide text-foreground tabular-nums';
const MONO = 'font-mono text-caption font-medium text-muted-strong';

/** "2 models · 14 trucks in the fleet", then the models with their years and the pinned plates; "All trucks" when both are empty. */
function AppliesTo({ appliesTo, count, isEditor }: { appliesTo: KnowledgeEntryDetail['appliesTo']; count?: KnowledgeEntryDetail['appliesToCount']; isEditor: boolean }) {
  const { truckModels, trucks } = appliesTo;
  // A retired pinned truck only shows to editors.
  const pins = trucks.filter((t) => isEditor || !t.retired);
  if (truckModels.length === 0 && pins.length === 0) return <span>All trucks</span>;
  const models = truckModels.length;
  const summary = [
    models > 0 ? `${models} ${models === 1 ? 'model' : 'models'}` : null,
    count ? `${count.trucks} ${count.trucks === 1 ? 'truck' : 'trucks'} in the fleet` : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col">
      {summary.length > 0 && <span className="font-semibold">{summary.join(' · ')}</span>}
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {truckModels.map((m) => (
          <li key={`${m.make}|${m.model}`}>
            {m.label} {m.years && <span className="text-caption text-muted-foreground">{m.years}</span>}
          </li>
        ))}
        {pins.map((t) => (
          <li key={t.vehicleId}>
            <span className={PLATE}>{t.plate}</span>{' '}
            <span className="text-caption text-muted-foreground">{t.retired ? `${t.model}, retired` : `${t.model}, pinned truck`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Warning strip with the label "Safety note". More and Less only show when the text really is cut off. */
function SafetyStrip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = line.current;
    if (!el) return;
    const measure = () => setCut(el.scrollWidth > el.clientWidth + 1);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [text]);
  return (
    <section aria-label="Safety note" className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning-bg px-3.5 py-2.5">
      <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-error" />
      <div className="min-w-0 flex-1">
        <p className="text-small font-semibold text-error">Safety note</p>
        <p ref={line} className={cn('text-body whitespace-pre-line text-warning-text', !open && 'truncate')}>
          {text}
        </p>
      </div>
      {(cut || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="shrink-0 rounded-md text-caption font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {open ? 'Less' : 'More'}
        </button>
      )}
    </section>
  );
}

/** The left card of Overview: what you see, applies to, then the steps (AC-16). */
export function GuideMainCard({
  entry,
  isEditor,
}: {
  /** The live guide, or one version of it. */
  entry: Pick<KnowledgeEntryDetail, 'symptoms' | 'appliesTo' | 'appliesToCount' | 'descriptionTemplate' | 'safetyNotes' | 'steps'>;
  isEditor: boolean;
}) {
  return (
    <Card className="gap-4 p-5">
      <dl className="grid gap-x-4 gap-y-2 rounded-lg bg-muted/50 px-4 py-2.5 sm:grid-cols-4">
        <dt className="text-caption font-medium text-muted-foreground">What the mechanic sees</dt>
        <dd className="min-w-0 text-body break-words whitespace-pre-line sm:col-span-3 text-foreground">{entry.symptoms}</dd>
        <dt className="text-caption font-medium text-muted-foreground">Applies to</dt>
        <dd className="min-w-0 text-body break-words text-foreground sm:col-span-3">
          <AppliesTo appliesTo={entry.appliesTo} count={entry.appliesToCount} isEditor={isEditor} />
        </dd>
      </dl>

      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-group font-semibold text-foreground">Steps</h2>
          <span className="text-caption text-muted-foreground tabular-nums">{entry.steps.length === 1 ? '1 step' : `${entry.steps.length} steps`}</span>
        </div>
        {entry.safetyNotes && <SafetyStrip text={entry.safetyNotes} />}
        <ol className="flex flex-col divide-y divide-divider">
          {entry.steps.map((step) => (
            <li key={step.position} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-caption font-semibold text-primary tabular-nums">
                {step.position}
              </span>
              <p className="min-w-0 pt-px text-body break-words text-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}

function SideHeading({ children }: { children: string }) {
  return <h2 className="text-group font-semibold text-foreground">{children}</h2>;
}

/** The right column: Typical parts, Keeps coming back and Recent tickets, one card each. */
export function GuideSideCard({ entry }: { entry: KnowledgeEntryDetail }) {
  const recent = entry.recentTickets ?? [];
  const sections: React.ReactNode[] = [];

  if (entry.parts.length > 0) {
    sections.push(
      <Card key="parts" aria-label="Typical parts" className="gap-2 p-5">
        <SideHeading>Typical parts</SideHeading>
        <ul className="flex flex-col divide-y divide-divider">
          {entry.parts.map((part) => (
            <li key={part.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className="min-w-0 text-body break-words text-foreground">
                {part.name} <span className="text-muted-foreground tabular-nums">×{part.quantity}</span>
                {part.partNumber && <span className={cn('block', MONO)}>{part.partNumber}</span>}
              </span>
              {part.estimatedUnitCost != null && (
                <span className="shrink-0 font-mono text-small font-medium text-foreground">{formatPeso(part.estimatedUnitCost)}</span>
              )}
            </li>
          ))}
        </ul>
      </Card>,
    );
  }

  if (entry.repeatVehicles.length > 0) {
    sections.push(
      <Card key="repeat" aria-label="Keeps coming back" className="gap-2 p-5">
        <SideHeading>Keeps coming back</SideHeading>
        <ul className="flex flex-col divide-y divide-divider">
          {entry.repeatVehicles.map((v) => (
            <li key={v.plate} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className="min-w-0">
                <span className={PLATE}>{v.plate}</span> <span className="text-caption text-muted-foreground">{[v.make, v.model].filter(Boolean).join(' ')}</span>
                <span className="block text-caption text-muted-foreground tabular-nums">
                  Last on {formatReadableDate(v.lastAt)}
                  {v.lastGarage && ` at ${v.lastGarage}`}
                </span>
              </span>
              <span className="shrink-0 text-body font-semibold text-foreground tabular-nums">{v.count === 1 ? '1 time' : `${v.count} times`}</span>
            </li>
          ))}
        </ul>
      </Card>,
    );
  }

  if (recent.length > 0) {
    sections.push(
      <Card key="recent" aria-label="Recent tickets" className="gap-2 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <SideHeading>Recent tickets</SideHeading>
          {entry.headline && entry.headline.uses > recent.length && <span className="text-caption text-muted-foreground tabular-nums">{entry.headline.uses} in total</span>}
        </div>
        <ul className="flex flex-col divide-y divide-divider">
          {recent.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-col">
                <Link
                  to={`/repairs/${t.id}`}
                  className={cn('rounded-md outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring', MONO)}
                >
                  {t.repairNumber}
                </Link>
                <span className="text-caption text-muted-foreground tabular-nums">
                  <span className={PLATE}>{t.plate}</span> {[t.make, t.model].filter(Boolean).join(' ')}
                  {t.garage && ` · ${t.garage}`} {formatReadableDate(t.createdAt)}
                </span>
              </div>
              <StatusBadge status={t.status} />
            </li>
          ))}
        </ul>
      </Card>,
    );
  }

  if (sections.length === 0) return null;
  return <div className="flex flex-col gap-4 lg:sticky lg:top-20">{sections}</div>;
}
