import { Link } from 'react-router-dom';
import { PlateText } from '@/components/shared/PlateText';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TruckHistoryLink } from '@/features/repair/components/truck-history/TruckHistoryLink';
import type {
  AnalyticsGarageRow,
  AnalyticsGuideRow,
  AnalyticsIssueTypeRow,
  AnalyticsModelRow,
  AnalyticsTruckRow,
  NumberKey,
} from '@/lib/api/analyticsApi';
import { cn } from '@/lib/utils';
import {
  BY_ISSUE_TYPE_TOOLTIP,
  describeGarageBefore,
  formatBreakdownValue,
  formatTruckValue,
  isMoneyNumber,
  NUMBER_META,
  tooFewText,
} from '../lib/numbers';

interface BreakdownBarsProps {
  numberKey: NumberKey;
  garages: AnalyticsGarageRow[];
  issueTypes: AnalyticsIssueTypeRow[];
  trucks: AnalyticsTruckRow[];
  models?: AnalyticsModelRow[];
  guides?: AnalyticsGuideRow[];
  garageFiltered: boolean;
  categoryFiltered: boolean;
  modelFiltered?: boolean;
  onSelectGarage: (garageId: string) => void;
  onSelectModel?: (modelKey: string) => void;
}

function sampleLabel(numberKey: NumberKey, count: number): string {
  const formatted = count.toLocaleString('en-US');
  if (numberKey === 'ai') return `${formatted} ${count === 1 ? 'suggestion' : 'suggestions'} shown`;
  if (numberKey === 'first') return `${formatted} ${count === 1 ? 'issue' : 'issues'}`;
  return `${formatted} ${count === 1 ? 'repair' : 'repairs'}`;
}

function usesHundredScale(numberKey: NumberKey): boolean {
  return numberKey === 'ontime' || numberKey === 'first' || numberKey === 'ai';
}

function barWidthPercent(value: number, max: number): string {
  if (value <= 0 || max <= 0) return '0%';
  return `${Math.min(100, Math.max(2, (value / max) * 100)).toFixed(1)}%`;
}

export function BreakdownBars({
  numberKey,
  garages,
  issueTypes,
  trucks,
  models,
  guides,
  garageFiltered,
  categoryFiltered,
  modelFiltered = false,
  onSelectGarage,
  onSelectModel,
}: BreakdownBarsProps) {
  const showGarages = !garageFiltered;
  // Spec 0051, AC-24: Parts replaced shows garages and models here; its parts lists sit below
  const partsPane = numberKey === 'replaced';
  const showIssueTypes = !categoryFiltered && !partsPane;
  const money = isMoneyNumber(numberKey);
  const meta = NUMBER_META[numberKey];

  // Spec 0051, AC-20 and AC-24: By truck model on Comeback rate and Parts replaced, until a model is picked
  const showModels = !modelFiltered && models !== undefined && onSelectModel !== undefined;
  const visibleColumns = (showGarages ? 1 : 0) + (showIssueTypes ? 1 : 0) + (showModels ? 1 : 0) + (partsPane ? 0 : 1);
  const gridCols =
    visibleColumns === 4
      ? 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-4'
      : visibleColumns === 3
      ? money
        ? 'analytics-money-lists'
        : 'grid-cols-1 lg:grid-cols-3'
      : visibleColumns === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1';

  const garageValues = garages.filter((g): g is AnalyticsGarageRow & { value: number } => g.value !== null);
  const garageMax = usesHundredScale(numberKey)
    ? 100
    : Math.max(1, ...garageValues.map((g) => g.value));

  const shownTypes = issueTypes.slice(0, 7);
  const typeValues = shownTypes.filter((c): c is AnalyticsIssueTypeRow & { value: number } => c.value !== null);
  const typeMax = usesHundredScale(numberKey)
    ? 100
    : Math.max(1, ...typeValues.map((c) => c.value));

  const shownModels = (models ?? []).slice(0, 7);
  const modelMax = usesHundredScale(numberKey)
    ? 100
    : Math.max(1, ...shownModels.map((m) => m.value ?? 0));
  const shownTrucks = trucks.slice(0, 7);
  const truckMax = Math.max(1, ...shownTrucks.map((t) => t.value));
  const shownGuides = (guides ?? []).slice(0, 7);

  return (
    <TooltipProvider delayDuration={250}>
      <div className={cn('grid *:min-w-0', money ? 'gap-5' : 'gap-6', gridCols)}>
        {showGarages && (
          <div>
            <h3 className="text-group text-foreground">By garage</h3>
            <div className="mt-2 flex flex-col gap-0.5">
              {garages.map((garage) => {
                const before = describeGarageBefore(numberKey, garage);
                return (
                  <Tooltip key={garage.id}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => onSelectGarage(garage.id)}
                        className="-mx-2 flex flex-col gap-1 rounded-md px-2 py-1.5 text-left transition-colors duration-(--duration-press) ease-enter outline-none hover:bg-accent motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-body text-foreground">{garage.name}</span>
                          {garage.value === null ? (
                            <span className="shrink-0 text-caption text-muted-foreground">
                              {tooFewText(numberKey)}
                            </span>
                          ) : (
                            <span
                              className={cn(
                                'shrink-0 text-small font-medium text-foreground tabular-nums',
                                money && 'font-mono',
                              )}
                            >
                              {formatBreakdownValue(numberKey, garage.value)}
                            </span>
                          )}
                        </span>

                        <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-sm bg-track">
                          {garage.value !== null && garage.value > 0 && (
                            <span
                              className="block h-full rounded-r-sm bg-chart-1"
                              style={{ width: barWidthPercent(garage.value, garageMax) }}
                            />
                          )}
                        </span>

                        <span className="text-caption text-muted-foreground">
                          {before.figure ? (
                            <>
                              <span className={cn('tabular-nums', money && 'font-mono')}>
                                {before.figure}
                              </span>{' '}
                              before
                            </>
                          ) : (
                            before.text
                          )}
                        </span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4}>
                      <div className="flex flex-col">
                        <span>Show only {garage.name}</span>
                        <span>{sampleLabel(numberKey, garage.sample)}</span>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </div>
        )}

        {showIssueTypes && (
          <div>
            <h3 className="text-group text-foreground">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    className="cursor-help rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    By issue type
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={4} className="max-w-64">
                  {BY_ISSUE_TYPE_TOOLTIP}
                </TooltipContent>
              </Tooltip>
            </h3>
            <div className="mt-2 flex flex-col gap-1">
              {shownTypes.map((cat) => (
                <Tooltip key={cat.id ?? 'no-type'}>
                  <TooltipTrigger asChild>
                    <div
                      tabIndex={0}
                      className="-mx-1 flex min-h-7 items-center gap-2.5 rounded-md px-1 text-body outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span
                        className={cn(
                          'truncate text-foreground',
                          money || cat.value === null ? 'min-w-0 flex-1' : 'w-28 shrink-0',
                        )}
                      >
                        {cat.name}
                      </span>
                      {cat.value === null ? (
                        <span className="shrink-0 text-caption whitespace-nowrap text-muted-foreground">
                          {tooFewText(numberKey)}
                        </span>
                      ) : (
                        <>
                          {!money && (
                            <span aria-hidden="true" className="block h-3 min-w-0 flex-1">
                              {cat.value > 0 && (
                                <span
                                  className="block h-full rounded-r-sm bg-chart-1"
                                  style={{ width: barWidthPercent(cat.value, typeMax) }}
                                />
                              )}
                            </span>
                          )}
                          <span
                            className={cn(
                              'shrink-0 text-right text-small font-medium whitespace-nowrap text-foreground tabular-nums',
                              money && 'font-mono',
                            )}
                          >
                            {formatBreakdownValue(numberKey, cat.value)}
                          </span>
                        </>
                      )}
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" sideOffset={4}>
                    <div className="flex flex-col">
                      <span>{cat.name}</span>
                      <span>{sampleLabel(numberKey, cat.sample)}</span>
                    </div>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
        )}

        {showModels && (
          <div>
            <h3 className="text-group text-foreground">By truck model</h3>
            {shownModels.length === 0 ? (
              <p className="mt-2 text-small text-muted-foreground">None in these dates.</p>
            ) : (
              <div className="mt-2 flex flex-col gap-0.5">
                {shownModels.map((model) => (
                  <Tooltip key={model.key}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => onSelectModel(model.key)}
                        className="-mx-2 flex flex-col gap-1 rounded-md px-2 py-1.5 text-left transition-colors duration-(--duration-press) ease-enter outline-none hover:bg-accent motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-body text-foreground">{model.label}</span>
                          {model.value === null ? (
                            <span className="shrink-0 text-caption text-muted-foreground">
                              {tooFewText(numberKey)}
                            </span>
                          ) : (
                            <span className="shrink-0 text-small font-medium text-foreground tabular-nums">
                              {formatBreakdownValue(numberKey, model.value)}
                            </span>
                          )}
                        </span>
                        <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-sm bg-track">
                          {model.value !== null && model.value > 0 && (
                            <span
                              className="block h-full rounded-r-sm bg-chart-1"
                              style={{ width: barWidthPercent(model.value, modelMax) }}
                            />
                          )}
                        </span>
                        <span className="text-caption text-muted-foreground tabular-nums">
                          {!partsPane && `${model.count.toLocaleString('en-US')} of `}
                          {sampleLabel(numberKey, model.sample)}
                        </span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4}>
                      <div className="flex flex-col">
                        <span>Show only {model.label}</span>
                        <span>
                          {model.trucks.toLocaleString('en-US')}{' '}
                          {model.trucks === 1 ? 'truck' : 'trucks'} of this model
                        </span>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            )}
          </div>
        )}

        {!partsPane && (
          <div>
            <h3 className="text-group text-foreground">{meta.trucksHeading}</h3>
            {numberKey === 'ai' ? (
              shownGuides.length === 0 ? (
                <p className="mt-2 text-small text-muted-foreground">
                  No guides suggested in these dates.
                </p>
              ) : (
                <table className="mt-2 w-full text-small">
                  <thead>
                    <tr className="text-left text-label">
                      <th scope="col" className="pb-1 font-medium">
                        Guide
                      </th>
                      <th scope="col" className="pb-1 pl-2 text-right font-medium">
                        Shown
                      </th>
                      <th scope="col" className="pb-1 pl-2 text-right font-medium">
                        Used
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider">
                    {shownGuides.map((guide) => (
                      <tr key={guide.entryId}>
                        <td className="py-1.5 pr-2">
                          <Link
                            to={`/knowledge-base/${guide.entryId}`}
                            className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {guide.name}
                          </Link>
                        </td>
                        <td className="py-1.5 pl-2 text-right text-foreground tabular-nums">
                          {guide.shown.toLocaleString('en-US')}
                        </td>
                        <td className="py-1.5 pl-2 text-right font-medium text-foreground tabular-nums">
                          {guide.used.toLocaleString('en-US')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : shownTrucks.length === 0 ? (
              <p className="mt-2 text-small text-muted-foreground">None in these dates.</p>
            ) : (
              <div className="mt-2 flex flex-col gap-1">
                {shownTrucks.map((truck) => (
                  <Tooltip key={truck.vehicleId}>
                    <TooltipTrigger asChild>
                      <span className="block">
                        <TruckHistoryLink
                          vehicleId={truck.vehicleId}
                          plate={truck.plate}
                          className="flex min-h-7 w-full items-center gap-2.5 rounded-md text-left no-underline hover:bg-accent hover:no-underline"
                        >
                          <PlateText plate={truck.plate} className={money ? 'flex-1' : 'w-20 shrink-0'} />
                          {!money && (
                            <span aria-hidden="true" className="block h-3 min-w-0 flex-1">
                              <span
                                className="block h-full rounded-r-sm bg-chart-1"
                                style={{ width: barWidthPercent(truck.value, truckMax) }}
                              />
                            </span>
                          )}
                          <span
                            className={cn(
                              'shrink-0 text-right text-small font-medium whitespace-nowrap text-foreground tabular-nums',
                              money && 'font-mono',
                            )}
                          >
                            {formatTruckValue(numberKey, truck.value)}
                          </span>
                        </TruckHistoryLink>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4}>
                      <div className="flex flex-col">
                        <span>{truck.model}</span>
                        <span>{truck.garage}</span>
                        <span>
                          {truck.repairs.toLocaleString('en-US')}{' '}
                          {truck.repairs === 1 ? 'repair' : 'repairs'}
                        </span>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
