import api from './axios';

// Spec 0013: analytics lives in backend-vrms at /vrms/analytics, read live. Peso fields are null
// unless the caller also holds ticket.costs.view (AC-5).
type Money = number | null;

export interface CostTrend { month: string; repair_count: number; total_spend: Money; cumulative_spend: Money; }
export interface VehicleKpi { vehicle_plate: string; vehicle_model: string; total_repairs: number; total_parts_cost: Money; avg_repair_cost: Money; latest_repair_date: string | null; }
export interface AnalyticsSummary { total_spend: Money; total_repairs: number; total_vehicles: number; avg_cost_per_repair: Money; }
export interface StatusBreakdown { status: string; count: number; }
export interface GarageCost { garage: string; repair_count: number; total_spend: Money; }
export interface Aging { bucket: string; count: number; }
export interface Velocity { date: string; count: number; }
export interface IssueFreq { description: string; occurrence_count: number; }
/** Spec 0038, 0001 AC-14: tickets closed in house against with a closed shop job; spend null without ticket.costs.view. */
export interface OutsourcingMonth {
  month: string;
  label: string;
  inHouse: { tickets: number; spend: Money };
  outsourced: { tickets: number; spend: Money };
}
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

async function getList<T>(path: string): Promise<T[]> {
  const response = await api.get<{ data: T[] }>(`/vrms/analytics/${path}`);
  return response.data.data;
}

export async function getAnalyticsSummary(): Promise<AnalyticsSummary> {
  const response = await api.get<AnalyticsSummary>('/vrms/analytics/summary');
  return response.data;
}

export const getCostTrends = () => getList<CostTrend>('cost-trends');
export const getVehicleKpis = () => getList<VehicleKpi>('vehicle-kpis');
export const getStatusBreakdown = () => getList<StatusBreakdown>('status-breakdown');
export const getGarageCosts = () => getList<GarageCost>('garage-costs');
export const getAging = () => getList<Aging>('aging');
export const getVelocity = () => getList<Velocity>('velocity');
export const getIssueFrequency = () => getList<IssueFreq>('issue-frequency');

export async function getOutsourcing(): Promise<OutsourcingMonth[]> {
  const response = await api.get<{ months: OutsourcingMonth[] }>('/vrms/analytics/outsourcing');
  return response.data.months;
}

export async function getAiOutcomes(range: { from?: string; to?: string } = {}): Promise<AiOutcomes> {
  return (await api.get<AiOutcomes>('/vrms/ai/outcomes', { params: range })).data;
}

// ── Spec 0043: Pick a number (/vrms/analytics/numbers, /numbers/:key, /choices) ──

export const NUMBER_KEYS = ['closed', 'days', 'ontime', 'spend', 'repeat', 'first', 'ai'] as const;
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
  guides?: AnalyticsGuideRow[];
  repeatDays?: number;
}

export interface AnalyticsChoice {
  id: string;
  name: string;
}

export interface AnalyticsChoices {
  garages: AnalyticsChoice[];
  issueTypes: AnalyticsChoice[];
}
