/**
 * Spec 0037, AC-16: the small dot on a list row that someone else changed since this person last
 * opened it. The text is for screen readers and the hover title.
 */
export function ChangedDot() {
  const text = 'Changed since you last opened it';
  return (
    <span title={text} className="inline-flex items-center">
      <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
      <span className="sr-only">{text}</span>
    </span>
  );
}
