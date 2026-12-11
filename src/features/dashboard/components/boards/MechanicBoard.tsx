import { Clock, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { BadgePill } from '../../../../components/shared/BadgePill';
import { PlateText } from '../../../../components/shared/PlateText';
import { dayKey, formatClockTime } from '../../../../lib/utils/format';
import type { DashboardMyWork, DashboardOnNow, DashboardOpenTruck, DashboardTruck } from '../../../../types/dashboard';
import { ageLabel, clockText, dueDay, hoursMinutes, weekdayLabel, weekdayOf } from '../../lib/boardFormat';
import { ticketPath } from '../../lib/boardLinks';
import { BoardCard } from './BoardCard';
import { MY_FINISHED_PATH } from '../../../../components/layout/navItems';

/** Ticks each second while a clock runs, from the browser's own time. */
function useSecondTick(running: boolean, from: number) {
  const [now, setNow] = useState(from);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  return Math.max(now, from);
}

function OnNowCard({ truck, loadedAt, busy, onToggleClock }: { truck: DashboardOnNow; loadedAt: number; busy: boolean; onToggleClock: () => void }) {
  const running = truck.running;
  const now = useSecondTick(running, loadedAt);
  const due = dueDay(truck.dueAt, loadedAt);
  return (
    <BoardCard label={running ? 'On now' : 'Next up'} className="shrink-0 flex-row flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 md:px-6">
      <div className="w-full min-w-0 sm:w-auto sm:flex-1 sm:basis-72">
        <p className={cn('flex items-center gap-1.5 text-small font-semibold', running ? 'text-success' : 'text-muted-strong')}>
          {running && <Clock aria-hidden="true" className="size-4" />}
          {running ? 'On now' : truck.sentBackReason ? 'Sent back, start here' : 'Next up'}
        </p>
        <h2 className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <PlateText plate={truck.plate} className="text-title" />
          <span className="text-body text-muted-foreground">{truck.model}</span>
        </h2>
        <p className="text-subheading text-foreground">{truck.issue}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-small text-muted-strong">
          {due && (
            <span>
              Due <b className={cn('font-semibold', due.late ? 'text-destructive' : 'text-foreground')}>{due.text}</b>
            </span>
          )}
          {truck.stepsTotal > 0 && (
            <span className="flex items-center gap-2 tabular-nums">
              <span aria-hidden="true" className="h-2 w-28 overflow-hidden rounded-full bg-track">
                <span className="block h-full rounded-full bg-chart-1" style={{ width: `${(truck.stepsDone / truck.stepsTotal) * 100}%` }} />
              </span>
              {truck.stepsDone} of {truck.stepsTotal} steps done
            </span>
          )}
        </div>
      </div>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
        {truck.startedAt && (
          <div className="sm:text-right">
            <p className="text-display font-semibold text-foreground tabular-nums">{clockText(now - Date.parse(truck.startedAt))}</p>
            <p className="text-caption text-muted-foreground">Clock running since {formatClockTime(truck.startedAt)}</p>
          </div>
        )}
        <div className="flex gap-2 *:flex-1 sm:*:flex-none">
          <Button variant="outline" disabled={busy} onClick={onToggleClock}>
            {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {running ? 'Pause clock' : 'Start clock'}
          </Button>
          <Button asChild>
            <Link to={ticketPath(truck.ticketId)}>Open ticket</Link>
          </Button>
        </div>
      </div>
    </BoardCard>
  );
}

function TruckRow({ truck, note, side }: { truck: DashboardTruck; note: React.ReactNode; side?: React.ReactNode }) {
  return (
    <li className="border-t border-divider">
      <Link
        to={ticketPath(truck.ticketId)}
        className="flex flex-wrap items-center gap-x-3 px-4 py-1.5 hover:bg-accent focus-visible:-outline-offset-2 sm:flex-nowrap md:px-5"
      >
        <span className="w-28 min-w-0 shrink-0">
          <PlateText plate={truck.plate} className="block" />
          <span className="block truncate text-caption text-muted-foreground">{truck.model}</span>
        </span>
        <span className="order-last flex w-full min-w-0 items-center gap-2 text-small text-foreground sm:order-none sm:w-auto sm:flex-1">{note}</span>
        <span className="ml-auto w-20 shrink-0 text-right text-small text-muted-foreground tabular-nums">{side}</span>
      </Link>
    </li>
  );
}

const GROUP_HEAD = 'border-t border-divider bg-table-head px-4 py-1.5 text-caption font-semibold text-muted-strong md:px-5';

function openNote(truck: DashboardOpenTruck) {
  if (truck.group === 'sentBack') {
    return (
      <>
        <BadgePill className="shrink-0 bg-error-bg text-error">Sent back</BadgePill>
        <span className="line-clamp-2">{truck.sentBackReason}</span>
      </>
    );
  }
  if (truck.group === 'inProgress') return <span>In progress</span>;
  if (truck.group === 'onHold') return <span>On hold</span>;
  const steps = truck.stepsTotal;
  return <span>{steps > 0 ? `Not started, ${steps} ${steps === 1 ? 'step' : 'steps'}` : 'Not started'}</span>;
}

function OtherTrucksCard({ work, now }: { work: DashboardMyWork; now: number }) {
  const { open, withChief, signedOff, signedOffMore, monthCount } = work.otherTrucks;
  return (
    <BoardCard label="My other trucks" className="md:flex-1">
      <h2 className="px-4 py-3 text-body font-semibold text-foreground md:px-5">My other trucks</h2>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul>
          {open.map((truck) => {
            const due = dueDay(truck.dueAt, now);
            return (
              <TruckRow
                key={truck.ticketId}
                truck={truck}
                note={openNote(truck)}
                side={due && <span className={cn(due.late && 'font-semibold text-destructive')}>{due.text}</span>}
              />
            );
          })}
        </ul>
        {open.length === 0 && <p className="border-t border-divider px-4 py-2 text-small text-muted-foreground md:px-5">No other trucks</p>}
        {withChief.length > 0 && (
          <>
            <h3 className={GROUP_HEAD}>With the Chief</h3>
            <ul>
              {withChief.map((truck) => (
                <TruckRow key={truck.ticketId} truck={truck} note={`Waiting for sign off, ${ageLabel(truck.since, now).text}`} />
              ))}
            </ul>
          </>
        )}
        {signedOff.length > 0 ? (
          <>
            <h3 className={GROUP_HEAD}>Signed off this week</h3>
            <ul>
              {signedOff.map((truck) => (
                <TruckRow key={truck.ticketId} truck={truck} note={<span className="truncate">{truck.issue}</span>} side={weekdayLabel(truck.verifiedAt, now)} />
              ))}
            </ul>
            {signedOffMore > 0 && (
              <Link to={MY_FINISHED_PATH} className="block border-t border-divider px-4 py-2 text-small font-semibold text-primary hover:underline md:px-5">
                {signedOffMore} more in Finished
              </Link>
            )}
          </>
        ) : (
          <p className="border-t border-divider px-4 py-3 text-small text-muted-foreground md:px-5">{monthCount} finished this month</p>
        )}
      </div>
    </BoardCard>
  );
}

function WeekCard({ week, now }: { week: DashboardMyWork['week']; now: number }) {
  const max = Math.max(8 * 60, ...week.days.map((d) => d.minutes));
  const todayKey = dayKey(new Date(now));
  return (
    <BoardCard label="This week" className="shrink-0 px-4 py-3 md:px-5">
      <h2 className="text-body font-semibold text-foreground">This week</h2>
      <p className="mb-2 text-small text-muted-strong">
        <b className="mr-1.5 text-heading font-semibold text-foreground tabular-nums">{hoursMinutes(week.totalMinutes)}</b>
        logged
      </p>
      <ul className="grid h-16 grid-cols-6 items-end gap-2">
        {week.days.map((d) => {
          const isToday = d.day === todayKey;
          return (
            <li key={d.day} title={d.minutes ? hoursMinutes(d.minutes) : 'No time logged'} className="flex h-full flex-col items-center justify-end gap-1">
              <span
                aria-hidden="true"
                className={cn('w-full max-w-8 rounded-t-sm', d.minutes ? 'bg-chart-1' : 'bg-track')}
                style={{ height: d.minutes ? `${(d.minutes / max) * 70}%` : '2px' }}
              />
              <span className={cn('text-caption', isToday ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{isToday ? 'Today' : weekdayOf(d.day)}</span>
              <span className="sr-only">{d.minutes ? hoursMinutes(d.minutes) : 'No time logged'}</span>
            </li>
          );
        })}
      </ul>
    </BoardCard>
  );
}

function GuidesCard({ guides }: { guides: DashboardMyWork['guides'] }) {
  return (
    <BoardCard label="Guides for your trucks" className="md:flex-1">
      <h2 className="px-4 py-3 text-body font-semibold text-foreground md:px-5">Guides for your trucks</h2>
      {guides.length === 0 ? (
        <div className="border-t border-divider px-4 py-3 md:px-5">
          <p className="text-small text-muted-foreground">No guides for your trucks yet</p>
          <Link to="/knowledge-base" className="text-small font-semibold text-primary hover:underline">
            Open Guides
          </Link>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {guides.map((guide) => (
            <li key={guide.id} className="border-t border-divider">
              <Link to={`/knowledge-base/${encodeURIComponent(guide.id)}`} className="block px-4 py-2 hover:bg-accent focus-visible:-outline-offset-2 md:px-5">
                <span className="block text-small font-semibold text-foreground">{guide.name}</span>
                <span className="block text-caption text-muted-foreground">
                  For {guide.plate}, used {guide.used} {guide.used === 1 ? 'time' : 'times'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </BoardCard>
  );
}

/** AC-23: hidden when the setting is empty. */
function PhoneAppCard({ url }: { url: string }) {
  return (
    <BoardCard label="Phone app" className="shrink-0 flex-row items-center gap-3 px-3 py-2.5">
      <QRCodeSVG value={url} size={56} aria-hidden="true" className="shrink-0" />
      <p className="text-caption text-muted-foreground">
        Use the phone app on the floor.{' '}
        <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
          Get it
        </a>
      </p>
    </BoardCard>
  );
}

/** The Mechanic board (spec 0047, AC-19 to AC-23): the truck on now, the others, the week and guides. */
export function MechanicBoard({ work, loadedAt, busy, onToggleClock }: { work: DashboardMyWork; loadedAt: number; busy: boolean; onToggleClock: () => void }) {
  const { onNow, otherTrucks } = work;
  const nothing = !onNow && otherTrucks.open.length === 0;
  return (
    <div className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:flex-row">
      <div className="flex min-h-0 min-w-0 flex-col gap-3 md:flex-1">
        {onNow ? (
          <OnNowCard truck={onNow} loadedAt={loadedAt} busy={busy} onToggleClock={onToggleClock} />
        ) : (
          nothing && (
            <BoardCard label="On now" className="shrink-0 px-4 py-6 md:px-6">
              <p className="text-subheading font-semibold text-foreground">Nothing assigned to you.</p>
            </BoardCard>
          )
        )}
        <OtherTrucksCard work={work} now={loadedAt} />
      </div>
      <div className="flex min-h-0 min-w-0 flex-col gap-3 md:w-68 xl:w-80">
        <WeekCard week={work.week} now={loadedAt} />
        <GuidesCard guides={work.guides} />
        {work.appUrl && <PhoneAppCard url={work.appUrl} />}
      </div>
    </div>
  );
}
