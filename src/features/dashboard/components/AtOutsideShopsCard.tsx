import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { LiveFlash } from '../../../components/shared/LiveFlash';

/**
 * Spec 0038, 0001 AC-13: trucks at outside shops, and how many are past the shop's return date.
 * Worked out from the tickets the dashboard already loads, so it stays live (spec 0037).
 */
export function AtOutsideShopsCard({ count, late }: { count: number; late: number }) {
  return (
    <LiveFlash watch={[count, late]} className="block rounded-2xl">
      <Link
        to="/repairs?view=atShop"
        className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring md:p-5"
      >
        <Store aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-col">
          <span className="text-body font-medium text-foreground">
            {count === 1 ? '1 truck at an outside shop' : `${count} trucks at outside shops`}
          </span>
          <span className={late > 0 ? 'text-caption font-medium text-destructive' : 'text-caption text-muted-foreground'}>
            {late === 0 ? 'None past the shop’s return date' : late === 1 ? '1 past the shop’s return date' : `${late} past the shop’s return date`}
          </span>
        </span>
      </Link>
    </LiveFlash>
  );
}
