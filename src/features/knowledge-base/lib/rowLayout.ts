import type { KnowledgeEntrySummary } from '../../../lib/api/knowledgeApi';
import { truckModelText } from '@/lib/utils/truckModel';

/** One shared grid for the list header and every row: Fix 5, Applies to 3, Used 2 (AC-7). */
export const ROW_GRID = 'grid w-full items-center gap-x-4 gap-y-0.5 lg:grid-cols-10';

/** "Elf NKR, Elf NLR +1", "Elf NKR +1 truck", "2 trucks" or "All trucks" (AC-7). */
export function appliesLabel({ models, plates }: KnowledgeEntrySummary['appliesTo']) {
  if (models.length === 0 && plates.length === 0) return 'All trucks';
  const trucks = plates.length === 1 ? '1 truck' : `${plates.length} trucks`;
  if (models.length === 0) return trucks;
  const shown = models.slice(0, 2).map((m) => truckModelText(m)).join(', ');
  const more = models.length > 2 ? ` +${models.length - 2}` : '';
  return plates.length > 0 ? `${shown}${more} +${trucks}` : `${shown}${more}`;
}

