import type { AnalyticsPartRow, KeepOnHandRow } from '@/lib/api/analyticsApi';

// Spec 0051, AC-24 to AC-28: the words on the Parts replaced pane.

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export const NOT_LISTED = 'Not in the parts list';

/** AC-24: "412 on 96 repairs" beside the pane's name. */
export function partsHeadline(units: number, repairs: number): string {
  return `${units.toLocaleString('en-US')} on ${count(repairs, 'repair')}`;
}

/** AC-25: the count always, the share only when the server sends one (enough repairs). */
export function neededAgainText(row: Pick<AnalyticsPartRow, 'neededAgain' | 'repairs' | 'neededAgainShare'>): {
  count: string;
  share: string | null;
} {
  return {
    count: `${row.neededAgain.toLocaleString('en-US')} of ${row.repairs.toLocaleString('en-US')}`,
    share: row.neededAgainShare === null ? null : `${Math.round(row.neededAgainShare)}%`,
  };
}

export function neededAgainHelp(repeatDays: number): string {
  return `The same truck got this part again within ${count(repeatDays, 'day')}.`;
}

/** AC-28: closed repairs whose parts have no lines to count. */
export function lumpSumNote(repairs: number | undefined): string | null {
  if (!repairs) return null;
  return repairs === 1
    ? '1 repair with parts as one lump sum isn’t counted.'
    : `${repairs.toLocaleString('en-US')} repairs with parts as one lump sum aren’t counted.`;
}

/** AC-27: "Used 6 times on 5 repairs", with up to 3 models when no model is picked. */
export function keepOnHandUse(row: Pick<KeepOnHandRow, 'units' | 'repairs' | 'models'>, modelFiltered: boolean): string {
  const used = `Used ${count(row.units, 'time')} on ${count(row.repairs, 'repair')}`;
  if (modelFiltered || row.models.length === 0) return used;
  const shown = row.models.slice(0, 3).join(', ');
  const more = row.models.length - 3;
  return `${used}: ${shown}${more > 0 ? ` and ${more.toLocaleString('en-US')} more` : ''}`;
}

/** AC-27: the hold chip, null when no hold waited for the part. */
export function waitedText(row: Pick<KeepOnHandRow, 'holds' | 'heldDays'>): string | null {
  return row.holds === 0 ? null : `Waited for it ${count(row.holds, 'time')}, ${count(row.heldDays, 'day')}`;
}
