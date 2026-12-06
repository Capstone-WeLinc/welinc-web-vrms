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
