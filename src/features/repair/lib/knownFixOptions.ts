import type { ComboboxOption } from '@/components/ui/combobox';
import type { EntryOption } from '../../../lib/api/knowledgeApi';

export const OTHER_SYSTEMS = 'Other systems';

/**
 * Known fix picker rows (spec 0040, AC-1). With a system chosen, its fixes come first under the
 * system's name and the rest follow under "Other systems", each naming its own system; nothing
 * is hidden. Without one, they group by system. The order given is kept inside each part.
 */
export function knownFixOptions(entries: readonly EntryOption[], categoryId: string): ComboboxOption[] {
  const matches = entries.filter((entry) => entry.categoryId === categoryId);
  const rows = matches.length ? [...matches, ...entries.filter((entry) => entry.categoryId !== categoryId)] : entries;
  return rows.map((entry) => {
    const other = !!categoryId && entry.categoryId !== categoryId;
    return {
      value: entry.id,
      label: entry.name,
      description: other ? `${entry.categoryName}, seen ${entry.seenCount}×` : `Seen ${entry.seenCount}×`,
      keywords: [entry.symptoms],
      group: other ? OTHER_SYSTEMS : entry.categoryName,
    };
  });
}
