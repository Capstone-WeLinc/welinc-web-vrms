export interface Option {
  value: string;
  label: string;
}

/** The text on a closed dropdown or chip: the one choice, the first and a count, or the empty word. */
export function summary(options: Option[], value: string[], allText = 'All'): string {
  if (value.length === 0) return allText;
  const names = value.map((v) => options.find((o) => o.value === v)?.label ?? v);
  return names.length === 1 ? names[0] : `${names[0]} +${names.length - 1}`;
}
