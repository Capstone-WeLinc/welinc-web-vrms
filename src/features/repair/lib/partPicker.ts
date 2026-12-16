import type { LookupOption } from '../../../lib/api/vrmsConfigApi';

// Spec 0051, AC-13: the part name field over the Parts list. Typing filters; picking fills the
// name and its link; any other text is kept as typed. The server links an exact name the same way.

export interface PartName {
  text: string;
  partId?: string;
}

/** The server's rule for one name (`lookupNameKey`): trimmed and lowercased. */
const key = (text: string) => text.trim().toLowerCase();

const SHOWN = 50;

/** The list values holding every typed word, those starting with the text first. */
export function matchingParts(options: readonly LookupOption[], text: string): LookupOption[] {
  const typed = key(text);
  const words = typed.split(/\s+/).filter(Boolean);
  const found = options.filter((o) => words.every((word) => key(o.name).includes(word)));
  const starts = (o: LookupOption) => (typed !== '' && key(o.name).startsWith(typed) ? 0 : 1);
  return found.sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name)).slice(0, SHOWN);
}

/** Typed text keeps its wording and links only to the exact name, so editing a name never leaves an old link. */
export function typedPart(options: readonly LookupOption[] | null, text: string): PartName {
  return { text, partId: options?.find((o) => key(o.name) === key(text))?.id };
}

export function pickedPart(option: LookupOption): PartName {
  return { text: option.name, partId: option.id };
}

/** Not while the list is loading, failed or empty: the line would say nothing true or useful. */
export function notInPartsList(options: readonly LookupOption[] | null, { text, partId }: PartName): boolean {
  if (!options || options.length === 0 || partId || !key(text)) return false;
  return !options.some((o) => key(o.name) === key(text));
}
