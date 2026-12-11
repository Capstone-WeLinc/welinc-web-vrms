import api from './axios';
import type { DashboardResponse } from '../../types/dashboard';

/** Spec 0047: every section the caller's keys allow. Only a `ticket.view_all` holder may send a garage. */
export async function getDashboard(garageId: string | undefined, options: { quiet?: boolean; background?: boolean } = {}): Promise<DashboardResponse> {
  const response = await api.get<DashboardResponse>('/vrms/dashboard', {
    params: { garageId },
    quiet: options.quiet,
    background: options.background,
  });
  return response.data;
}
