import { useId, useState } from 'react';

/** Open or closed, for an ExpandButton and the id of what it opens. */
export function useExpand() {
  const [open, setOpen] = useState(false);
  const id = useId();
  return { open, id, toggle: () => setOpen((was) => !was) };
}
