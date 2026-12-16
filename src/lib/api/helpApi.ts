import api from './axios';
import type { HelpProgress } from '../../features/help/helpRules';
import type { StepId, TipId } from '../../features/help/helpContent';

// Spec 0054, AC-12 and AC-13: the caller's own first time help. Quiet: a failure shows no toast,
// the help just stays closed for the visit.

export type HelpChange = { dismissWelcome: true } | { stepDone: StepId } | { tipSeen: TipId };

export async function getHelpProgress(): Promise<HelpProgress> {
  const response = await api.get<HelpProgress>('/vrms/help', { quiet: true });
  return response.data;
}

export async function changeHelpProgress(change: HelpChange): Promise<HelpProgress> {
  const response = await api.patch<HelpProgress>('/vrms/help', change, { quiet: true });
  return response.data;
}
