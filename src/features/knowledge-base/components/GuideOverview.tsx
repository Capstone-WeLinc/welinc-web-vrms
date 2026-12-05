import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Repeat2, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import type { KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { formatPesoExact } from '../../../lib/utils/format';
import { formatDay } from '../lib/entryFormat';

const PLATE = 'text-small font-semibold tracking-wide text-foreground tabular-nums';
const MONO = 'font-mono text-caption font-medium text-muted-strong';

/** One quiet row of the "What you see" block: a label column and its value. */
function FactRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:gap-4">
      <dt className="text-caption font-medium text-muted-foreground sm:w-28 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-body break-words text-foreground">{children}</dd>
    </div>
  );
}

/** Truck models, then pinned trucks as plain plates with their model; "All trucks" when both are empty. */
function AppliesTo({ appliesTo, isEditor }: { appliesTo: KnowledgeEntryDetail['appliesTo']; isEditor: boolean }) {
  const { truckModels, trucks } = appliesTo;
  // A retired pinned truck only shows to editors.
  const pins = trucks.filter((t) => isEditor || !t.retired);
  if (truckModels.length === 0 && pins.length === 0) return <span>All trucks</span>;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {truckModels.map((m) => (
        <li key={`${m.make}|${m.model}`}>{m.label}</li>
      ))}
      {pins.map((t) => (
        <li key={t.vehicleId}>
          <span className={PLATE}>{t.plate}</span> <span className="text-muted-foreground">{t.retired ? `${t.model}, retired` : t.model}</span>
        </li>
      ))}
    </ul>
  );
}

/** One line, warning tint, always visible; "More" opens the full text. */
function SafetyStrip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Safety" className="flex items-start gap-2.5 rounded-lg border border-warning bg-warning-bg px-3 py-2">
      <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-error" />
      <p className={cn('min-w-0 flex-1 text-body whitespace-pre-line text-foreground', !open && 'truncate')}>{text}</p>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="shrink-0 rounded-md text-caption font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {open ? 'Less' : 'More'}
      </button>
    </section>
  );
}

/** The left card of Overview: what you see, applies to, then the steps (AC-16). */
export function GuideMainCard({
  entry,
  isEditor,
}: {
  /** The live guide, or one version of it. */
  entry: Pick<KnowledgeEntryDetail, 'symptoms' | 'appliesTo' | 'descriptionTemplate' | 'safetyNotes' | 'steps'>;
  isEditor: boolean;
}) {
  return (
    <Card className="gap-5 p-5">
      <dl className="flex flex-col gap-3">
        <FactRow label="What you see">
          <span className="whitespace-pre-line">{entry.symptoms}</span>
        </FactRow>
        <FactRow label="Applies to">
          <AppliesTo appliesTo={entry.appliesTo} isEditor={isEditor} />
        </FactRow>
        {isEditor && (
          <FactRow label="Repair form text">
            {entry.descriptionTemplate ? (
              <span className="whitespace-pre-line">{entry.descriptionTemplate}</span>
            ) : (
              <span className="text-muted-foreground">None. The description stays empty when this guide is picked.</span>
            )}
          </FactRow>
        )}
      </dl>

      <div className="flex flex-col gap-3 border-t border-border pt-4">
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

function SideHeading({ icon: Icon, children, aside }: { icon: typeof Box; children: string; aside?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-group font-semibold text-foreground">
        <Icon aria-hidden="true" className="size-4 text-primary" />
        {children}
      </h2>
      {aside && <span className="text-caption font-semibold text-primary tabular-nums">{aside}</span>}
    </div>
  );
}

/** The right card: Typical parts, Keeps coming back and Recent tickets share one card (AC-16). */
export function GuideSideCard({ entry }: { entry: KnowledgeEntryDetail }) {
  const recent = entry.recentTickets ?? [];
  const sections: React.ReactNode[] = [];

  if (entry.parts.length > 0) {
    sections.push(
      <section key="parts" aria-label="Typical parts" className="flex flex-col gap-2">
        <SideHeading icon={Box}>Typical parts</SideHeading>
        <ul className="flex flex-col divide-y divide-divider">
          {entry.parts.map((part) => (
            <li key={part.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className="min-w-0 text-body break-words text-foreground">
                {part.name} <span className="text-muted-foreground tabular-nums">×{part.quantity}</span>
                {part.partNumber && <span className={cn('block', MONO)}>{part.partNumber}</span>}
              </span>
              {part.estimatedUnitCost != null && (
                <span className="shrink-0 font-mono text-small font-medium text-foreground">{formatPesoExact(part.estimatedUnitCost)}</span>
              )}
            </li>
          ))}
        </ul>
      </section>,
    );
  }

  if (entry.repeatVehicles.length > 0) {
    sections.push(
      <section key="repeat" aria-label="Keeps coming back" className="flex flex-col gap-2">
        <SideHeading icon={Repeat2}>Keeps coming back</SideHeading>
        <ul className="flex flex-col divide-y divide-divider">
          {entry.repeatVehicles.map((v) => (
            <li key={v.plate} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className={PLATE}>{v.plate}</span>
              <span className="text-caption text-muted-foreground tabular-nums">
                {v.count} times, last {formatDay(v.lastAt)}
              </span>
            </li>
          ))}
        </ul>
      </section>,
    );
  }

  if (recent.length > 0) {
    sections.push(
      <section key="recent" aria-label="Recent tickets" className="flex flex-col gap-2">
        <SideHeading icon={Box}>Recent tickets</SideHeading>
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
                  <span className={PLATE}>{t.plate}</span> {formatDay(t.createdAt)}
                </span>
              </div>
              <StatusBadge status={t.status} />
            </li>
          ))}
        </ul>
      </section>,
    );
  }

  if (sections.length === 0) return null;
  return (
    <Card aria-label="Repair history" className="gap-5 p-5 lg:sticky lg:top-20">
      {sections.map((s, i) => (
        <div key={i} className={i > 0 ? 'border-t border-divider pt-5' : undefined}>
          {s}
        </div>
      ))}
    </Card>
  );
}
