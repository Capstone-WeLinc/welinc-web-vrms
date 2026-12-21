import type { Ref } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PlateText } from '../../../components/shared/PlateText';
import { roleLabel } from '../../../lib/roles';
import { systemLabel } from '../../../lib/systemLabel';
import type { AuditRowDetail } from '../../../lib/api/auditApi';
import { manilaDateTime, manilaDateTimeSeconds, manilaTime } from '../lib/auditQuery';
import type { AuditRowState } from '../hooks/useAuditRow';
import { garageMeaning, sourceLabel, summaryString } from '../lib/auditWords';
import { ActorTile } from './ActorTile';
import { Fact, PanelShell, type PanelNav } from './PanelShell';
import { ValueText } from './ValueText';

export type ShowOnly = 'person' | 'truck' | 'change';

function Changes({ detail }: { detail: AuditRowDetail }) {
  const { items, fields, type } = detail;
  if (items.length) {
    return (
      <ul className="flex flex-col">
        {items.map((item) => (
          <li key={item.id} className="flex items-baseline justify-between gap-3 border-b py-2 last:border-b-0">
            <span className="min-w-0 wrap-break-word">{item.text}</span>
            <time dateTime={item.at} className="shrink-0 text-muted-foreground tabular-nums">{manilaTime(item.at)}</time>
          </li>
        ))}
      </ul>
    );
  }
  if (!fields.length) {
    return <p className="text-muted-foreground">{type === 'CREATED' ? 'New ticket, nothing to compare.' : 'Nothing else was recorded.'}</p>;
  }
  // Nothing had a value before: a plain list
  if (fields.every((field) => !field.before)) {
    return (
      <dl className="audit-facts grid items-baseline gap-x-3 gap-y-2">
        {fields.map((field) => (
          <Fact key={field.label} label={field.label}>
            {field.after ? <ValueText value={field.after} /> : 'None'}
          </Fact>
        ))}
      </dl>
    );
  }
  return (
    <table className="w-full table-fixed">
      <thead>
        <tr className="border-b text-left text-small text-muted-strong">
          <th scope="col" className="py-1.5 pr-2 font-medium">Field</th>
          <th scope="col" className="py-1.5 pr-2 font-medium">Before</th>
          <th scope="col" className="py-1.5 font-medium">After</th>
        </tr>
      </thead>
      <tbody>
        {fields.map((field) => (
          <tr key={field.label} className="border-b align-baseline last:border-b-0">
            <th scope="row" className="py-2 pr-2 text-left font-normal text-muted-foreground">{field.label}</th>
            <td className="py-2 pr-2 wrap-break-word">
              {field.before ? <ValueText value={field.before} /> : <span className="text-muted-foreground">None</span>}
            </td>
            <td className="py-2 font-medium wrap-break-word">
              {field.after ? <ValueText value={field.after} /> : <span className="text-muted-foreground">Removed</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface AuditPanelProps extends PanelNav {
  /** The open row's id. */
  openId: string;
  row: AuditRowState;
  headingRef: Ref<HTMLHeadingElement>;
  onOpenNearby: (id: string, at: string) => void;
  onShowOnly: (what: ShowOnly) => void;
}

interface DetailBodyProps {
  detail: AuditRowDetail;
  onOpenNearby: (id: string, at: string) => void;
}

/** One shell whatever the state, so focus and the sheet stay put while the row loads. */
export function AuditPanel({ openId, row, headingRef, onOpenNearby, onShowOnly, ...nav }: AuditPanelProps) {
  const detail = row.status === 'ready' ? row.detail : null;
  return (
    <PanelShell
      {...nav}
      title={detail?.title ?? 'Change'}
      rowKey={openId}
      headingRef={headingRef}
      footer={detail && <ShowOnlyButtons detail={detail} onShowOnly={onShowOnly} />}
    >
      {detail && <DetailBody detail={detail} onOpenNearby={onOpenNearby} />}
      {row.status === 'loading' && (
        <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-3">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      )}
      {row.status === 'missing' && <p className="text-body text-muted-foreground">This change isn’t available.</p>}
      {row.status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-2 text-body">
          <p className="text-foreground">This change didn’t load.</p>
          <Button variant="outline" size="sm" onClick={row.retry}>
            Try again
          </Button>
        </div>
      )}
    </PanelShell>
  );
}

function ShowOnlyButtons({ detail, onShowOnly }: { detail: AuditRowDetail; onShowOnly: (what: ShowOnly) => void }) {
  const person = detail.actor.source === 'PERSON';
  // An old row without a user id has no person to narrow to
  const canNarrowActor = !person || !!detail.actor.id;
  return (
    <>
      <span className="mr-1 text-body text-muted-foreground">Show only this</span>
      {canNarrowActor && (
        <Button variant="outline" size="sm" onClick={() => onShowOnly('person')}>
          {person ? 'Person' : 'Source'}
        </Button>
      )}
      {detail.truck && (
        <Button variant="outline" size="sm" onClick={() => onShowOnly('truck')}>
          Truck
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={() => onShowOnly('change')}>
        Change
      </Button>
    </>
  );
}

function DetailBody({ detail, onOpenNearby }: DetailBodyProps) {
  const { actor, truck, movedFrom } = detail;
  const person = actor.source === 'PERSON';
  const garages = detail.type === 'PERSON_GARAGES_CHANGED' ? detail.fields[0] : undefined;

  return (
      <div className="flex flex-col gap-4 text-body">
        <div className="flex items-center gap-3">
          <ActorTile actor={actor} className="size-10 text-body" />
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold text-foreground">{systemLabel(actor.name)}</span>
              {actor.role && <span className="text-muted-foreground">{roleLabel(actor.role)}</span>}
            </p>
            <p className="truncate text-muted-foreground">{person ? actor.email : 'Automatic, no person'}</p>
          </div>
        </div>

        <Changes detail={detail} />

        {detail.note && (
          <section>
            <h3 className="text-small font-semibold text-muted-strong">Reason</h3>
            <p className="whitespace-pre-wrap wrap-break-word text-foreground">{detail.note}</p>
          </section>
        )}

        {garages && detail.about && (
          <section className="border-t pt-3">
            <h3 className="text-small font-semibold text-muted-strong">What it means</h3>
            <p className="text-foreground">{garageMeaning(detail.about, garages.before, garages.after)}</p>
          </section>
        )}

        <dl className="grid audit-facts items-baseline gap-x-3 gap-y-1.5 border-t pt-3">
          {detail.about && <Fact label="About">{detail.about}</Fact>}
          <Fact label="Time">
            <span className="tabular-nums">{manilaDateTimeSeconds(detail.at)}</span>
          </Fact>
          <Fact label="Source">{sourceLabel(actor.source)}</Fact>
          {truck && (
            <Fact label="Truck">
              <PlateText plate={truck.plate} /> <span className="text-muted-foreground">{truck.model}</span>
            </Fact>
          )}
          {detail.garage && (
            <Fact label="Garage">
              {detail.garage.name}
              {movedFrom && (
                <p className="mt-1 rounded-lg bg-muted px-2.5 py-2 text-small text-muted-foreground">
                  Moved here from {movedFrom.garage} on {manilaDateTime(movedFrom.at)}. Rows on this ticket show today’s garage.
                </p>
              )}
            </Fact>
          )}
          {detail.ticket && (
            <Fact label="Ticket">
              <Link to={`/repairs/${detail.ticket.id}`} className="font-mono font-semibold text-primary underline-offset-4 hover:underline">
                {detail.ticket.repairNumber}
              </Link>
            </Fact>
          )}
        </dl>

        {detail.nearby.length > 1 && (
          <section className="border-t pt-3">
            <h3 className="mb-1 text-small font-semibold text-muted-strong">On this ticket</h3>
            <ul className="-mx-2 flex flex-col">
              {detail.nearby.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    aria-current={row.id === detail.id ? 'true' : undefined}
                    onClick={() => onOpenNearby(row.id, row.at)}
                    className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-small outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current]:bg-info-bg"
                  >
                    <span className="w-30.5 shrink-0 text-muted-foreground tabular-nums">{manilaDateTime(row.at)}</span>
                    <span className="min-w-0 truncate">{summaryString(row.summary)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
  );
}
