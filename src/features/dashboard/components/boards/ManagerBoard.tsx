import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DashboardPulse, DashboardResponse } from '../../../../types/dashboard';
import { flowLine, isSectionError } from '../../lib/boardFormat';
import { LATE_PATH } from '../../lib/boardLinks';
import { BoardCard, CardError } from './BoardCard';
import { FlowChart, FlowLegend } from './FlowChart';
import { GarageBarsCard } from './GarageBarsCard';
import { NeedYouCard } from './NeedYouCard';
import { StandCard } from './StandCard';
import { TeamCard } from './TeamCard';

interface ManagerBoardProps {
  data: DashboardResponse;
  now: number;
  onRetry: () => void;
}

function GarageHeadline({ pulse }: { pulse: Extract<DashboardPulse, { mode: 'garage' }> }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 className="flex items-baseline gap-2 text-body font-semibold text-foreground">
        <span className="text-display font-semibold tabular-nums">{pulse.total}</span>
        {pulse.total === 1 ? 'truck in repair now' : 'trucks in repair now'}
      </h2>
      {pulse.late > 0 && (
        <Link to={LATE_PATH} className="flex items-center self-center border-l border-border pl-3 text-body font-semibold text-destructive tabular-nums hover:underline">
          {pulse.late} late
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </div>
  );
}

/**
 * The two manager boards (spec 0047): all garages, or one garage. Which one comes from the response
 * (`garage`), never from a role; a section the caller's keys don't allow is simply not there.
 */
export function ManagerBoard({ data, now, onRetry }: ManagerBoardProps) {
  const { pulse, chart, needYou, team } = data.sections;
  const oneGarage = data.garage !== null;
  const garagePulse = pulse && !isSectionError(pulse) && pulse.mode === 'garage' ? pulse : null;

  const chartCard = (headline: boolean) =>
    chart && isSectionError(chart) ? (
      <CardError label="Came in and finished" onRetry={onRetry} className="md:flex-1" />
    ) : (
      (chart || (headline && garagePulse)) && (
        <BoardCard label="Came in and finished" className="px-4 py-3 md:basis-0 md:grow-2 md:px-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            {headline && garagePulse ? <GarageHeadline pulse={garagePulse} /> : <h2 className="text-body font-semibold text-foreground">Came in and finished</h2>}
            {chart && <FlowLegend />}
          </div>
          {chart && (
            <>
              <p className="mb-1 text-small text-muted-foreground">{flowLine(chart.days)}</p>
              <FlowChart chart={chart} />
            </>
          )}
        </BoardCard>
      )
    );

  return (
    <div className="flex flex-col gap-3 md:min-h-0 md:flex-1">
      <div className="flex flex-col gap-3 md:min-h-0 md:flex-1 md:flex-row">
        <div className="flex min-h-0 min-w-0 flex-col gap-3 md:flex-1">
          {oneGarage ? (
            <>
              {pulse && isSectionError(pulse) && <CardError label="Trucks in repair" onRetry={onRetry} />}
              {chartCard(true)}
              {garagePulse && <StandCard parts={garagePulse.parts} yours={garagePulse.yours} />}
            </>
          ) : (
            <>
              {pulse && isSectionError(pulse) && <CardError label="Trucks in repair by garage" onRetry={onRetry} className="md:flex-1" />}
              {pulse && !isSectionError(pulse) && pulse.mode === 'garages' && (
                <GarageBarsCard total={pulse.total} garages={pulse.garages} now={now} className="md:basis-0 md:grow-3" />
              )}
              {chartCard(false)}
            </>
          )}
        </div>

        {/* On phones what needs you comes first */}
        {needYou &&
          (isSectionError(needYou) ? (
            <CardError label="Needs you" onRetry={onRetry} className="order-first md:order-none md:w-68 xl:w-80" />
          ) : (
            <NeedYouCard needs={needYou} now={now} showGarage={!oneGarage} className="order-first max-h-96 md:order-none md:max-h-none md:w-68 xl:w-80" />
          ))}
      </div>

      {team && (isSectionError(team) ? <CardError label="Team" onRetry={onRetry} /> : <TeamCard team={team} className="shrink-0" />)}
    </div>
  );
}
