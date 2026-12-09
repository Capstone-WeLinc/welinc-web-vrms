import { noGarageLine } from '../lib/garagesHandled';

interface UserNoGarageLineProps {
  count: number;
  /** The table is already filtered to them. */
  selected: boolean;
  onSelect: () => void;
}

/** Spec 0046, AC-8: how many active people have no garage; pressing it filters the table to them. */
export function UserNoGarageLine({ count, selected, onSelect }: UserNoGarageLineProps) {
  if (count === 0) return null;
  return (
    <p className="mb-3 text-body">
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className="rounded-sm font-medium text-warning underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-pressed:underline"
      >
        {noGarageLine(count)}
      </button>
    </p>
  );
}
