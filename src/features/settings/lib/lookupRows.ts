// How a lookup list shows its rows: searched together with the others, and folded when it is long.

/** Rows a folded list shows. */
export const FOLD_TO = 8;
/** A list up to this long shows whole: a button that reveals one or two rows isn't worth a tap. */
export const FOLD_FROM = 11;

/** The rows whose text holds every typed word. */
export function findRows<T>(rows: T[], query: string, text: (row: T) => string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter((row) => {
    const own = text(row).toLowerCase();
    return words.every((word) => own.includes(word));
  });
}

/** What a list shows, and whether it needs a Show all button. A search always shows every match. */
export function foldRows<T>(rows: T[], expanded: boolean, searching: boolean): { shown: T[]; folds: boolean } {
  const folds = !searching && rows.length >= FOLD_FROM;
  return { shown: folds && !expanded ? rows.slice(0, FOLD_TO) : rows, folds };
}

export function guidesText(count: number): string {
  return `${count.toLocaleString('en-PH')} ${count === 1 ? 'guide' : 'guides'}`;
}

/** An issue category's second line on phones: "4 h fix time · 14 guides". */
export function categoryDetail({ fixHours, entryCount }: { fixHours: number | null; entryCount: number }): string {
  const guides = guidesText(entryCount);
  return fixHours == null ? guides : `${fixHours.toLocaleString('en-PH')} h fix time · ${guides}`;
}
