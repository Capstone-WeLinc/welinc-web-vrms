import type { SummaryTile } from '@/lib/api/reportsApi';
import { formatCell } from './reports';
import { LIST_FILTERS, type ListFilter, type ReportQuery } from './reportQuery';

// Spec 0041, "Headline per report" and the filter table: the pure rules of /reports/:key.

/** Which tile is the headline and which go in the caption, by tile id. Everything else is in Details. */
const HEADLINES: Record<string, { head: string; caption: string[] }> = {
  'repair-tickets': { head: 'tickets', caption: ['open', 'closed'] },
  'active-repairs': { head: 'inShop', caption: ['overdue', 'dueSoon'] },
  'overdue-tickets': { head: 'overdue', caption: ['oldestDays', 'criticalOrHigh'] },
  'completed-repairs': { head: 'onTimePercent', caption: ['closed', 'late'] },
  'repair-costs': { head: 'totalSpend', caption: ['tickets', 'average'] },
  'repairs-per-vehicle': { head: 'trucks', caption: ['repeatRepairs'] },
  'mechanic-workload': { head: 'closed', caption: ['openNow'] },
  'outsourced-repairs': { head: 'jobs', caption: ['late'] },
  // Spec 0049, AC-24
  holds: { head: 'holds', caption: ['totalTime', 'lateShare', 'topReason'] },
};

export interface Headline {
  head: SummaryTile;
  caption: SummaryTile[];
  details: SummaryTile[];
}

/**
 * The headline, caption and Details of a report's tiles. A tile the caller may not see (costs) is
 * simply absent: the headline then falls back to the first tile left.
 */
export function splitTiles(key: string, tiles: SummaryTile[]): Headline | null {
  if (tiles.length === 0) return null;
  const plan = HEADLINES[key];
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const head = (plan && byId.get(plan.head)) ?? tiles[0];
  const caption = (plan?.caption ?? []).map((id) => byId.get(id)).filter((t): t is SummaryTile => !!t && t !== head);
  const used = new Set([head, ...caption]);
  // With a ratio the caption's closed slot reads the on time count, so the closed total goes under Details
  const replaced = key === 'completed-repairs' && head.ratio ? 'closed' : null;
  return { head, caption, details: tiles.filter((t) => !used.has(t) || t.id === replaced) };
}

/** "86% closed on time": a percent reads as value plus label, a count as number plus label. */
export function tileText(tile: SummaryTile): { figure: string; label: string } {
  const figure = formatCell(tile.value, tile.type) || '–';
  // Backend labels are nouns ("On time"); the headline wants a short sentence
  const label = HEADLINE_LABELS[tile.id] ?? tile.label.toLowerCase();
  return { figure, label };
}

const HEADLINE_LABELS: Record<string, string> = {
  onTimePercent: 'closed on time',
  inShop: 'trucks in the shop',
  overdue: 'overdue tickets',
  tickets: 'tickets',
  trucks: 'trucks repaired',
  jobs: 'job orders',
  totalSpend: 'total spend',
  closed: 'closed in the period',
  holds: 'holds',
};

/** Caption words: "36 of 40" for the closed count next to an on time headline, else "6 late". */
export function captionText(key: string, tile: SummaryTile, tiles: SummaryTile[]): string {
  const value = formatCell(tile.value, tile.type) || '–';
  if (key === 'completed-repairs' && tile.id === 'closed') {
    const percent = tiles.find((t) => t.id === 'onTimePercent');
    if (percent?.ratio) return `${percent.ratio.count} of ${percent.ratio.of}`;
    // An older server sends no ratio. No percent means nothing had a due date, so no fraction.
    if (typeof percent?.value === 'number') {
      const closed = Number(tile.value);
      const late = tiles.find((t) => t.id === 'late')?.value;
      const onTime = typeof late === 'number' ? closed - late : Math.round((closed * percent.value) / 100);
      if (Number.isFinite(onTime)) return `${onTime} of ${value}`;
    }
  }
  // Spec 0049, AC-24: a text tile reads "Top reason: Waiting for parts"
  if (tile.type === 'text') return `${tile.label}: ${value}`;
  return `${value} ${tile.label.toLowerCase()}`;
}

/** A tile's value under Details, with the counts behind a percent. */
export function detailText(tile: SummaryTile): string {
  const value = formatCell(tile.value, tile.type) || '–';
  return tile.ratio ? `${value} (${tile.ratio.count} of ${tile.ratio.of})` : value;
}

/** The filter a caption tile sets; null for a tile without one, or one this page doesn't know. */
export function drillOf(tile: SummaryTile): { filter: ListFilter; values: string[] } | null {
  const filter = LIST_FILTERS.find((f) => f === tile.drill?.filter);
  return filter && tile.drill ? { filter, values: tile.drill.value.split(',') } : null;
}

/** The headline while a caption link's filter is on: "20 closed late, of 27 closed". `of` is the tile counted without it. */
const DRILLED: Record<string, { tile: string; label: string; of: string; ofLabel: string }> = {
  'completed-repairs': { tile: 'late', label: 'closed late', of: 'closed', ofLabel: 'closed' },
  'active-repairs': { tile: 'overdue', label: 'overdue', of: 'inShop', ofLabel: 'in the shop' },
  'overdue-tickets': { tile: 'criticalOrHigh', label: 'Critical or High', of: 'overdue', ofLabel: 'overdue' },
  'outsourced-repairs': { tile: 'late', label: 'returned late', of: 'jobs', ofLabel: 'job orders' },
};

export interface Drilled {
  filter: ListFilter;
  figure: string;
  label: string;
}

/** The drilled headline when the query holds exactly the filter a caption link sets, else null. */
export function drilledHeadline(key: string, tiles: SummaryTile[], filters: ReportQuery['filters']): Drilled | null {
  const plan = DRILLED[key];
  const tile = tiles.find((t) => t.id === plan?.tile);
  const target = tile && drillOf(tile);
  if (!plan || !tile || !target) return null;
  const set = filters[target.filter] ?? [];
  if (set.length !== target.values.length || !target.values.every((v) => set.includes(v))) return null;
  return { filter: target.filter, figure: formatCell(tile.value, tile.type) || '–', label: plan.label };
}

/** "of 27 closed in Nov 2026" and the count for "Show all 27", from the same report without the drilled filter. */
export function drilledTotal(key: string, tiles: SummaryTile[], month: string): { text: string; count: string } | null {
  const plan = DRILLED[key];
  const tile = tiles.find((t) => t.id === plan?.of);
  if (!plan || typeof tile?.value !== 'number') return null;
  const count = formatCell(tile.value, tile.type);
  return { text: `of ${count} ${plan.ofLabel}${month && ` in ${month}`}`, count };
}

/** The filters in the panel order of the spec's table; the first five show, the rest sit under More filters. */
export const PANEL_FILTERS = 5;

export const FILTER_LABELS: Record<string, string> = {
  period: 'Period',
  dateBy: 'Date by',
  group: 'Group by',
  garageId: 'Garage',
  status: 'Status',
  priority: 'Priority',
  vehicleId: 'Vehicle',
  mechanicId: 'Mechanic',
  categoryId: 'Issue type',
  model: 'Truck model',
  sourcing: 'Sourcing',
  shopId: 'Shop',
  reasonId: 'Reason',
  verifiedBy: 'Verified by',
  dueResult: 'Due result',
  repeatRepair: 'Comeback',
  fixedFirstTime: 'Fixed first time',
  decision: 'Decision',
};

const FILTER_ORDER = ['period', 'dateBy', 'group', 'garageId', 'priority', 'mechanicId', 'dueResult', 'status', 'vehicleId', 'categoryId', 'sourcing', 'shopId', 'reasonId', 'decision', 'verifiedBy', 'repeatRepair', 'fixedFirstTime'];

/** Spec 0051, AC-19: filters with no picker, set only by a link. Their chip shows with the panel open too. */
export const PICKERLESS_FILTERS = ['model'] as const;

/** The report's filters split: the first five in the spec's order show, the rest sit under More filters. */
export function splitFilters(supported: string[]): { panel: string[]; more: string[] } {
  const ordered = FILTER_ORDER.filter((f) => supported.includes(f));
  return { panel: ordered.slice(0, PANEL_FILTERS), more: ordered.slice(PANEL_FILTERS) };
}

export const DUE_RESULT_LABELS: Record<string, string> = {
  ON_TIME: 'On time',
  LATE: 'Late',
  OVERDUE: 'Overdue',
  DUE_SOON: 'Due soon',
  ON_TRACK: 'On track',
  NO_DUE_DATE: 'No due date',
  AT_SHOP: 'At the shop',
};

/** The values the dueResult filter takes, per report (the catalog does not list them). */
export const DUE_RESULTS: Record<string, string[]> = {
  'active-repairs': ['OVERDUE', 'DUE_SOON', 'ON_TRACK'],
  'repair-tickets': ['ON_TIME', 'LATE', 'OVERDUE', 'DUE_SOON', 'ON_TRACK', 'NO_DUE_DATE'],
  'completed-repairs': ['ON_TIME', 'LATE'],
  'outsourced-repairs': ['ON_TIME', 'LATE', 'AT_SHOP'],
};

/** Spec 0049, AC-24: the Holds report's decision filter. */
export const DECISION_OPTIONS = [
  { value: 'PENDING', label: 'To confirm' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'REJECTED', label: 'Rejected' },
];

export const SOURCING_OPTIONS = [
  { value: 'in_house', label: 'In house' },
  { value: 'outsourced', label: 'Outsourced' },
];

export const YES_NO_OPTIONS = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];

/** Filters that take several values; Date by and Group by take one. */
export const isListFilter = (name: string): name is ListFilter => !['period', 'dateBy', 'group'].includes(name);

export const DATE_BY_OPTIONS = [
  { value: 'created', label: 'Created date' },
  { value: 'closed', label: 'Closed date' },
  { value: 'due', label: 'Due date' },
];

export const GROUP_OPTIONS = [
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

/** What a row is on each report, for "Show 42 repairs" on the phone sheet. */
const NOUNS: Record<string, { singular: string; plural: string }> = {
  'repair-costs': { singular: 'period', plural: 'periods' },
  'repairs-per-vehicle': { singular: 'truck', plural: 'trucks' },
  'mechanic-workload': { singular: 'mechanic', plural: 'mechanics' },
  'outsourced-repairs': { singular: 'job order', plural: 'job orders' },
};

export const rowNoun = (key: string) => NOUNS[key] ?? { singular: 'repair', plural: 'repairs' };
