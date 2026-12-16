import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { flashProps, type FlashPhase } from '../../../hooks/useFlashPhase';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { formatClockTime, formatDateTime, getInitials } from '../../../lib/utils/format';
import type { AuditEvent } from '../../../types';
import {
  actorLabel,
  eventPhrase,
  ticketlessSubject,
  attachmentLine,
  changeOf,
  costDetailLines,
  costTotalLine,
  eventStyle,
  checklistEditLine,
  issueEventLines,
  issueReviewLines,
  movedFileName,
  OUTSOURCE_EVENTS,
  outsourceLine,
  photoMoveLine,
  referralPhotosLine,
  reportLine,
  stepLine,
  ticketEditLines,
  ticketTextLines,
  timeEventLine,
} from '../lib/auditEvents';

const FOCUSABLE_TEXT = 'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring';

function Actor({ event, name }: { event: AuditEvent; name: string }) {
  const email = event.actor?.email;
  return (
    <span className="inline-flex items-center gap-1.5 align-top">
      <span
        aria-hidden="true"
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-caption font-semibold text-primary"
      >
        {getInitials(name)}
      </span>
      {email && email !== name ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className={cn('font-semibold text-foreground', FOCUSABLE_TEXT)}>
              {name}
              <span className="sr-only"> ({email})</span>
            </span>
          </TooltipTrigger>
          <TooltipContent>{email}</TooltipContent>
        </Tooltip>
      ) : (
        <span className="font-semibold text-foreground">{name}</span>
      )}
      {event.actorDeleted && (
        <span className="rounded-sm bg-muted px-1.5 text-caption font-medium text-muted-foreground">Deleted account</span>
      )}
    </span>
  );
}

/** The sentence for the event (AC-11), with the actor and repair number inline. */
function Sentence({ event, showTicket }: { event: AuditEvent; showTicket: boolean }) {
  const name = actorLabel(event);
  // On the ticket's own page the number stays as plain text: a link back to the same page is noise.
  // Spec 0029: a row about no ticket (a referral rejection or its message) names the referral
  const rep = !event.ticket ? (
    <span className="font-medium">{ticketlessSubject(event)}</span>
  ) : showTicket ? (
    <Link to={`/repairs/${event.ticket.id}`} className="font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline">
      {event.ticket.repairNumber}
    </Link>
  ) : (
    <span className="font-medium whitespace-nowrap">{event.ticket.repairNumber}</span>
  );
  const who = name ? <Actor event={event} name={name} /> : null;

  const withActor = (verb: string, tail = ''): ReactNode => (
    <>
      {who} {verb} {rep}
      {tail}
    </>
  );

  const phrase = eventPhrase(event.type, event.changes);
  if (who) return withActor(phrase.verb, phrase.tail);
  const [before, after] = phrase.passive;
  return (
    <>
      {before}
      {rep}
      {after}
    </>
  );
}

/**
 * The before and after of the event's changes under the sentence, when the type has one. A plain
 * function, so a collapsible entry can tell whether it has anything to expand (spec 0036, AC-3).
 */
function changeDetail(event: AuditEvent): ReactNode {
  // Spec 0033, AC-4: an override shows the same before and after; its reason is the note
  if (event.type === 'STATUS_CHANGE' || event.type === 'STATUS_OVERRIDE') {
    const status = changeOf(event, 'repairStatus');
    if (!status?.after) return null;
    return (
      <p className="flex flex-wrap items-center gap-2">
        {status.before && (
          <>
            <StatusBadge status={status.before} />
            <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
            <span className="sr-only">to</span>
          </>
        )}
        <StatusBadge status={status.after} />
      </p>
    );
  }
  if (event.type === 'COST_UPDATE') {
    const total = costTotalLine(event);
    const detail = costDetailLines(event);
    if (!total && detail.length === 0) return null;
    return (
      <div className="flex flex-col gap-0.5 tabular-nums">
        {total && <p className="text-body font-medium text-foreground">{total}</p>}
        {detail.map((line) => (
          <p key={line} className="text-caption text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
    );
  }
  if (event.type === 'KNOWLEDGE_LINK') {
    const entry = changeOf(event, 'knowledgeEntry');
    if (!entry) return null;
    return (
      <p className="text-body text-muted-foreground">
        {entry.after ? `Linked guide: ${entry.after}` : 'Removed guide'}
        {entry.before && entry.after && ` (was ${entry.before})`}
      </p>
    );
  }
  if (event.type === 'MECHANIC_GARAGE_CHANGED') {
    const garage = changeOf(event, 'mechanicGarage');
    if (!garage) return null;
    return (
      <p className="text-body text-muted-foreground">
        {garage.before ?? 'No garage'} → {garage.after ?? 'No garage'}
      </p>
    );
  }
  if (event.type === 'PERSON_GARAGES_CHANGED') {
    const garages = changeOf(event, 'personGarages');
    if (!garages) return null;
    return (
      <p className="text-body text-muted-foreground">
        {garages.before || 'No garage'} → {garages.after || 'No garage'}
      </p>
    );
  }
  if (event.type === 'ISSUE_REVIEWED') {
    // Before the ISSUE_ branch below, which would read it as an issue edit
    const [mark, ...note] = issueReviewLines(event);
    if (!mark) return null;
    return (
      <div className="flex flex-col gap-0.5">
        <p className="text-body text-foreground">{mark}</p>
        {note.map((line) => (
          <p key={line} className="text-caption break-words text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
    );
  }
  if (event.type === 'MECHANIC_ASSIGNED') {
    const names = event.changes.filter((c) => c.field === 'mechanic' && c.after).map((c) => c.after);
    if (names.length === 0) return null;
    return <p className="text-body text-muted-foreground">Assigned: {names.join(', ')}.</p>;
  }
  if (event.type === 'MECHANIC_UNASSIGNED') {
    const mechanic = changeOf(event, 'mechanic');
    const reopened = changeOf(event, 'repairStatus')?.after === 'OPEN';
    if (!mechanic?.before) return null;
    return (
      <p className="text-body text-muted-foreground">
        {mechanic.before} was taken off{reopened ? '. The ticket went back to Open.' : '.'}
      </p>
    );
  }
  if (event.type === 'ATTACHMENT_ADDED' || event.type === 'ATTACHMENT_REMOVED') {
    // "Before photo: IMG_2041.jpg", in after on add and in before on remove (spec 0017, AC-18; spec 0018, AC-18)
    const name = attachmentLine(event);
    if (!name) return null;
    return <p className="text-body break-words text-muted-foreground">{name}</p>;
  }
  // Spec 0052, AC-24: "3 photos from VMMS WO-20261216-000123"
  if (event.type === 'REFERRAL_PHOTOS_ADDED') {
    return <p className="text-body break-words text-muted-foreground tabular-nums">{referralPhotosLine(event)}</p>;
  }
  if (event.type === 'ATTACHMENT_MOVED') {
    const line = photoMoveLine(event);
    if (!line) return null;
    const file = movedFileName(event);
    return (
      <div className="flex flex-col gap-0.5">
        <p className="text-body text-foreground">{line}</p>
        {file && <p className="text-caption break-words text-muted-foreground">{file}</p>}
      </div>
    );
  }
  if (event.type === 'TICKET_EDITED' || event.type.startsWith('ISSUE_')) {
    const lines = event.type === 'TICKET_EDITED' ? ticketEditLines(event) : issueEventLines(event);
    // Spec 0021, AC-15: remarks and the cancel reason, clamped to 2 lines with the full text on hover or focus
    const texts = event.type === 'TICKET_EDITED' ? ticketTextLines(event) : [];
    if (lines.length === 0 && texts.length === 0) return null;
    return (
      <ul className="flex flex-col gap-0.5 text-body break-words text-muted-foreground">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
        {texts.map((line) => (
          <li key={line}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0} className={cn('line-clamp-2', FOCUSABLE_TEXT)}>
                  {line}
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-sm break-words">{line}</TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ul>
    );
  }
  if (event.type === 'STEP_CHECKED' || event.type === 'STEP_UNCHECKED') {
    const step = stepLine(event);
    if (!step) return null;
    return <p className="text-body break-words text-muted-foreground">{step}</p>;
  }
  const timeLine = timeEventLine(event);
  if (timeLine) return <p className="text-body break-words text-muted-foreground tabular-nums">{timeLine}</p>;
  const checklistLine = checklistEditLine(event);
  if (checklistLine) return <p className="text-body break-words text-muted-foreground">{checklistLine}</p>;
  // Spec 0038, AC-5: the shop and job order, then the status move when the row made one
  if (OUTSOURCE_EVENTS.includes(event.type)) {
    const line = outsourceLine(event);
    const status = changeOf(event, 'repairStatus');
    if (!line && !status?.after) return null;
    return (
      <div className="flex flex-col gap-1">
        {line && <p className="text-body break-words text-muted-foreground">{line}</p>}
        {status?.after && (
          <p className="flex flex-wrap items-center gap-2">
            {status.before && (
              <>
                <StatusBadge status={status.before} />
                <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
                <span className="sr-only">to</span>
              </>
            )}
            <StatusBadge status={status.after} />
          </p>
        )}
      </div>
    );
  }
  const report = reportLine(event);
  if (report) return <p className="text-body break-words text-muted-foreground">{report}</p>;
  if (event.type === 'GARAGE_CHANGE') {
    const garage = changeOf(event, 'garage');
    if (!garage) return null;
    return (
      <p className="text-body text-muted-foreground">
        {garage.before ?? 'No garage'} → {garage.after ?? 'No garage'}
      </p>
    );
  }
  return null;
}

/** The changes, then the reason or comment that came with them (cancel, unlock, remarks). */
function Detail({ event, change }: { event: AuditEvent; change: ReactNode }) {
  return (
    <>
      {change}
      {event.note && <p className="text-body text-muted-foreground">“{event.note}”</p>}
    </>
  );
}

interface AuditEventItemProps {
  event: AuditEvent;
  showTicket?: boolean;
  /**
   * Spec 0036, AC-3: one line per entry, with a Details control only when there is more (changes, a
   * note or `extra`). Off by default, so the Audit logs page keeps its full rendering.
   */
  collapsible?: boolean;
  /** A chip beside the sentence, such as "Recurring issue" on a close (spec 0036, AC-6). */
  aside?: ReactNode;
  /** More detail under the changes, such as the file an attachment event names (spec 0036, AC-3). */
  extra?: ReactNode;
  /** Spec 0037's landing flash on an entry a live reload added (spec 0036, AC-7). */
  flash?: FlashPhase;
}

export function AuditEventItem({ event, showTicket = true, collapsible = false, aside, extra, flash = null }: AuditEventItemProps) {
  const { icon: Icon, tone } = eventStyle(event.type);
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();
  const change = changeDetail(event);
  const hasMore = change != null || Boolean(event.note) || Boolean(extra);
  const showDetail = !collapsible || expanded;

  return (
    <li {...flashProps(flash)} className={cn('group/event relative flex gap-3 pb-6 last:pb-0', flash && 'live-flash rounded-md')}>
      {/* The rail joining this event to the next one */}
      <span aria-hidden="true" className="absolute top-10 bottom-1 left-4 w-px -translate-x-1/2 bg-border group-last/event:hidden" />
      <span aria-hidden="true" className={cn('relative flex size-8 shrink-0 items-center justify-center rounded-full', tone)}>
        <Icon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <p className="min-w-0 text-body leading-6 text-foreground">
            <Sentence event={event} showTicket={showTicket} />
            {aside && <span className="ml-2 inline-flex align-middle">{aside}</span>}
          </p>
          <Tooltip>
            <TooltipTrigger asChild>
              <time
                tabIndex={0}
                dateTime={event.at}
                className={cn('shrink-0 text-caption leading-6 whitespace-nowrap text-muted-foreground tabular-nums', FOCUSABLE_TEXT)}
              >
                {formatClockTime(event.at)}
              </time>
            </TooltipTrigger>
            <TooltipContent>{formatDateTime(event.at)}</TooltipContent>
          </Tooltip>
        </div>
        {collapsible && hasMore && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={detailId}
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-h-11 items-center gap-1 self-start rounded-md text-body font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-8"
          >
            {expanded ? 'Hide details' : 'Show details'}
            <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform duration-(--duration-press) ease-enter motion-reduce:transition-none', expanded && 'rotate-180')} />
          </button>
        )}
        {showDetail && hasMore && (
          <div id={detailId} className="flex flex-col gap-2">
            <Detail event={event} change={change} />
            {extra}
          </div>
        )}
      </div>
    </li>
  );
}
