import type { StatusChange } from '../../../lib/api/knowledgeApi';

/** The words for one status row of History (spec 0044, AC-18). */
export function statusChangeLabel({ from, to }: Pick<StatusChange, 'from' | 'to'>) {
  if (to === 'REVIEWED') return 'Marked reviewed';
  if (to === 'INACTIVE') return 'Deactivated';
  if (to === 'ACTIVE') return from === 'INACTIVE' ? 'Reactivated' : 'Published';
  return 'Status changed';
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  category: 'System',
  component: 'Component',
  suggestedPriority: 'Suggested priority',
  estimatedHours: 'Estimated hours',
  symptoms: 'What you see',
  descriptionTemplate: 'Repair form text',
  safetyNotes: 'Safety note',
  appliesTo: 'Applies to',
};

export const versionFieldLabel = (field: string) => FIELD_LABELS[field] ?? field;
