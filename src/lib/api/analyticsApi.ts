import api from './axios';

// Spec 0043: analytics at /vrms/analytics/numbers, /numbers/:key, /choices, plus /vrms/ai/outcomes.

/** Spec 0042, AC-26: what happened to the suggestions shown, by default over the last 90 days. */
export interface AiOutcomes {
  from: string;
  to: string;
  /** `usedRate` is a whole percent, null while nothing has been shown. */
  headline: { usedRate: number | null; shown: number; used: number };
  details: {
    repeatAfterUseRate: number | null;
    /** `coversPeriod` is false when the call log is kept for fewer days than the period. */
    calls: { total: number; failures: number; averageMs: number; byFeature: Record<string, number>; from: string; coversPeriod: boolean };
    flagsByReason: Record<string, number>;
    topFixes: { entryId: string; name: string; shown: number; used: number }[];
  };
}

export async function getAiOutcomes(range: { from?: string; to?: string } = {}): Promise<AiOutcomes> {
  return (await api.get<AiOutcomes>('/vrms/ai/outcomes', { params: range })).data;
}

export const NUMBER_KEYS = ['closed', 'days', 'ontime', 'spend', 'repeat', 'first', 'replaced', 'ai'] as const;
export type NumberKey = (typeof NUMBER_KEYS)[number];

export const ANALYTICS_PERIODS = [
  'last_month',
  'last_3_months',
  'last_6_months',
  'last_12_months',
  'this_year',
  'custom',
] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];

export type AnalyticsBucket = 'day' | 'week' | 'month';

export interface AnalyticsQueryParams {
  period?: AnalyticsPeriod;
  from?: string;
  to?: string;
  garageId?: string;
  categoryId?: string;
  /** A truck model key (spec 0051, AC-18). */
  model?: string;
}

export interface AnalyticsPeriodRange {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
}

export interface AnalyticsNumberSummary {
  key: NumberKey;
  value: number | null;
  sample: number;
  previous: number | null;
  previousSample: number;
  trend: (number | null)[];
}

export interface AnalyticsNumbersResponse {
  period: AnalyticsPeriodRange;
  minRepairs: number;
  numbers: AnalyticsNumberSummary[];
}

export interface AnalyticsClosedParts {
  inHouse: number;
  outside: number;
}

export interface AnalyticsSpendParts {
  parts: number;
  labour: number;
  outside: number;
}

export type AnalyticsSeriesParts = AnalyticsClosedParts | AnalyticsSpendParts;

export interface AnalyticsSeriesPoint {
  from: string;
  to: string;
  value: number | null;
  sample: number;
  previous: number | null;
  previousSample: number;
  parts: AnalyticsSeriesParts | null;
}

export interface AnalyticsGarageRow {
  id: string;
  name: string;
  value: number | null;
  sample: number;
  previous: number | null;
  previousSample: number;
}

export interface AnalyticsIssueTypeRow {
  id: string | null;
  name: string;
  value: number | null;
  sample: number;
}

export interface AnalyticsTruckRow {
  vehicleId: string;
  plate: string;
  model: string;
  garage: string;
  repairs: number;
  value: number;
}

/** Spec 0051, AC-20: one truck model; for `repeat`, `count` is its comeback tickets and `sample` its closed tickets. */
export interface AnalyticsModelRow {
  key: string;
  label: string;
  trucks: number;
  value: number | null;
  sample: number;
  count: number;
}

/** Spec 0051, AC-25: `listed` is false for a typed part that is not on the Parts list. */
export interface AnalyticsPartRow {
  key: string;
  name: string;
  listed: boolean;
  units: number;
  repairs: number;
  neededAgain: number;
  /** A percent, null under the fewest repairs a rate needs. */
  neededAgainShare: number | null;
}

/** Spec 0051, AC-27: from the last 90 days, whatever the page's dates. */
export interface KeepOnHandRow {
  key: string;
  name: string;
  listed: boolean;
  units: number;
  repairs: number;
  perMonth: number;
  /** The models it went on, most units first. */
  models: string[];
  holds: number;
  heldDays: number;
}

export interface AnalyticsGuideRow {
  entryId: string;
  name: string;
  shown: number;
  used: number;
}

export interface AnalyticsNumberDetail {
  period: AnalyticsPeriodRange;
  minRepairs: number;
  bucket: AnalyticsBucket;
  value: number | null;
  sample: number;
  previous: number | null;
  previousSample: number;
  series: AnalyticsSeriesPoint[];
  garages: AnalyticsGarageRow[];
  issueTypes: AnalyticsIssueTypeRow[];
  trucks: AnalyticsTruckRow[];
  models?: AnalyticsModelRow[];
  guides?: AnalyticsGuideRow[];
  repeatDays?: number;
  // Spec 0051, AC-32: only on `replaced`
  topParts?: AnalyticsPartRow[];
  keepOnHand?: KeepOnHandRow[];
  lumpSumRepairs?: number;
  keepOnHandLumpSumRepairs?: number;
}

export interface AnalyticsChoice {
  id: string;
  name: string;
}

/** `id` is the model key, `name` its most common spelling, `trucks` the active trucks of it. */
export interface AnalyticsModelChoice extends AnalyticsChoice {
  trucks: number;
}

export interface AnalyticsChoices {
  garages: AnalyticsChoice[];
  issueTypes: AnalyticsChoice[];
  models: AnalyticsModelChoice[];
}

export async function getAnalyticsNumbers(
  params: AnalyticsQueryParams = {},
): Promise<AnalyticsNumbersResponse> {
  return (await api.get<AnalyticsNumbersResponse>('/vrms/analytics/numbers', { params })).data;
}

export async function getAnalyticsNumber(
  key: NumberKey,
  params: AnalyticsQueryParams = {},
): Promise<AnalyticsNumberDetail> {
  return (await api.get<AnalyticsNumberDetail>(`/vrms/analytics/numbers/${key}`, { params })).data;
}

export async function getAnalyticsChoices(): Promise<AnalyticsChoices> {
  return (await api.get<AnalyticsChoices>('/vrms/analytics/choices', { quiet: true })).data;
}
