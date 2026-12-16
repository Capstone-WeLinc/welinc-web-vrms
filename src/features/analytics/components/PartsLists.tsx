import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { BadgePill } from '@/components/shared/BadgePill';
import type { AnalyticsNumberDetail, AnalyticsPartRow, KeepOnHandRow } from '@/lib/api/analyticsApi';
import { keepOnHandUse, lumpSumNote, neededAgainHelp, neededAgainText, NOT_LISTED, waitedText } from '../lib/parts';

/** AC-16: a typed part is counted on its own and says so, never lumped into "Other". */
function PartName({ name, listed }: { name: string; listed: boolean }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="font-medium wrap-anywhere text-foreground">{name}</span>
      {!listed && <span className="text-caption text-muted-foreground">{NOT_LISTED}</span>}
    </span>
  );
}

function MostReplaced({ rows, repeatDays, comeBackNote }: { rows: AnalyticsPartRow[]; repeatDays: number; comeBackNote: string | null }) {
  return (
    <div>
      <h3 id="most-replaced-parts" className="text-group text-foreground">
        Most replaced parts
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-small text-muted-foreground">None in these dates.</p>
      ) : (
        <>
          <table aria-labelledby="most-replaced-parts" className="mt-2 w-full text-small">
            <thead>
              <tr className="text-left text-label">
                <th scope="col" className="pb-1 font-medium">
                  Part
                </th>
                <th scope="col" className="pb-1 pl-2 text-right font-medium">
                  Replaced
                </th>
                <th scope="col" className="pb-1 pl-2 text-right font-medium">
                  Repairs
                </th>
                <th scope="col" className="pb-1 pl-2 text-right font-medium whitespace-nowrap">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span
                        tabIndex={0}
                        className="cursor-help rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Needed again
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4} className="max-w-64">
                      {neededAgainHelp(repeatDays)}
                    </TooltipContent>
                  </Tooltip>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {rows.map((row) => {
                const again = neededAgainText(row);
                return (
                  <tr key={row.key} className="align-top">
                    <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                      <PartName name={row.name} listed={row.listed} />
                    </th>
                    <td className="py-1.5 pl-2 text-right font-medium text-foreground tabular-nums">{row.units.toLocaleString('en-US')}</td>
                    <td className="py-1.5 pl-2 text-right text-foreground tabular-nums">{row.repairs.toLocaleString('en-US')}</td>
                    <td className="py-1.5 pl-2 text-right whitespace-nowrap text-foreground tabular-nums">
                      {again.count}
                      {again.share && <span className="ml-1.5 font-medium">{again.share}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {comeBackNote && <p className="mt-2 text-caption text-muted-foreground">{comeBackNote}</p>}
        </>
      )}
    </div>
  );
}

/** Spec 0051, AC-27: what to keep at the garage, from the last 90 days whatever the page's dates. */
export function KeepOnHandCard({ rows, lumpSumRepairs, modelFiltered }: { rows: KeepOnHandRow[]; lumpSumRepairs?: number; modelFiltered: boolean }) {
  const lump = lumpSumNote(lumpSumRepairs);
  return (
    <section aria-labelledby="keep-on-hand" className="rounded-lg bg-muted p-4">
      <h3 id="keep-on-hand" className="text-group text-foreground">
        Keep on hand
      </h3>
      <p className="text-caption text-muted-foreground">Last 90 days, whatever the dates above</p>
      {rows.length === 0 ? (
        <p className="mt-3 text-small text-muted-foreground">No part was used on more than one repair in the last 90 days.</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-divider">
            {rows.map((row) => {
              const waited = waitedText(row);
              return (
                <li key={row.key} className="flex flex-col gap-1 py-2 text-small">
                  <span className="flex items-baseline justify-between gap-3">
                    <PartName name={row.name} listed={row.listed} />
                    <span className="shrink-0 font-medium text-foreground tabular-nums">About {row.perMonth.toLocaleString('en-US')} a month</span>
                  </span>
                  <span className="text-caption wrap-anywhere text-muted-foreground tabular-nums">{keepOnHandUse(row, modelFiltered)}</span>
                  {waited && <BadgePill className="self-start bg-status-on-hold-bg text-status-on-hold-fg tabular-nums">{waited}</BadgePill>}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-caption text-muted-foreground">
            From what was used, not a forecast. VRMS doesn’t count what’s on the shelf.
          </p>
        </>
      )}
      {lump && <p className="mt-2 text-caption text-muted-foreground">{lump}</p>}
    </section>
  );
}

/** Spec 0051, AC-24: under the garages and models on the Parts replaced pane. */
export function PartsLists({ detail, modelFiltered, comeBackNote }: { detail: AnalyticsNumberDetail; modelFiltered: boolean; comeBackNote: string | null }) {
  return (
    <TooltipProvider delayDuration={250}>
      <div className="grid grid-cols-1 items-start gap-6 *:min-w-0 xl:grid-cols-2">
        <MostReplaced rows={detail.topParts ?? []} repeatDays={detail.repeatDays ?? 30} comeBackNote={comeBackNote} />
        <KeepOnHandCard rows={detail.keepOnHand ?? []} lumpSumRepairs={detail.keepOnHandLumpSumRepairs} modelFiltered={modelFiltered} />
      </div>
    </TooltipProvider>
  );
}
