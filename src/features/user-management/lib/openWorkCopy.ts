// Spec 0011, AC-35: the words of a person's open work. Pure, so they test without a screen.

/** Spec 0046, AC-16: open tickets the viewer can't read show only as a count. */
export function elsewhereText(count: number) {
  return count === 1 ? '1 at another garage' : `${count} at other garages`;
}
