import type { SummaryTile } from '@/lib/api/reportsApi';
import { formatCell } from './reports';
import type { ListFilter } from './reportQuery';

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
  return { head, caption, details: tiles.filter((t) => !used.has(t)) };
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
};

/** Caption words: "36 of 42" for the closed count next to an on time headline, else "6 late". */
export function captionText(key: string, tile: SummaryTile, tiles: SummaryTile[]): string {
  const value = formatCell(tile.value, tile.type) || '–';
  if (key === 'completed-repairs' && tile.id === 'closed') {
    const closed = Number(tile.value);
    const late = tiles.find((t) => t.id === 'late')?.value;
    const percent = tiles.find((t) => t.id === 'onTimePercent')?.value;
    // The late count is exact; the percent is the fallback until the server sends it
    const onTime = typeof late === 'number' ? closed - late : typeof percent === 'number' ? Math.round((closed * percent) / 100) : null;
    if (onTime !== null && Number.isFinite(closed)) return `${onTime} of ${value}`;
  }
  return `${value} ${tile.label.toLowerCase()}`;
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
  sourcing: 'Sourcing',
  shopId: 'Shop',
  reasonId: 'Reason',
  verifiedBy: 'Verified by',
  dueResult: 'Due result',
};

const FILTER_ORDER = ['period', 'dateBy', 'group', 'garageId', 'priority', 'mechanicId', 'dueResult', 'status', 'vehicleId', 'categoryId', 'sourcing', 'shopId', 'reasonId', 'verifiedBy'];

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

export const SOURCING_OPTIONS = [
  { value: 'in_house', label: 'In house' },
  { value: 'outsourced', label: 'Outsourced' },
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
