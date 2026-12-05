import { Mail } from 'lucide-react';
import { confirm } from '@/components/shared/confirm/confirm';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { MoreMenu } from '@/components/shared/MoreMenu';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import { unsubscribe, updateSubscription, type Frequency, type Subscription } from '@/lib/api/reportsApi';
import type { useSubscriptions } from '../hooks/useSubscriptions';
import { FREQUENCY_LABELS, subscriptionLine } from '../lib/reports';
import { SubscribedChip } from './SubscribedChip';

/** Spec 0041, AC-40: what is sent to the caller, with its changes in a ⋮ menu. */
export function SubscriptionList({ subscriptions }: { subscriptions: ReturnType<typeof useSubscriptions> }) {
  const { items, error, reload } = subscriptions;

  if (error) return <ErrorState kind="tile" subject="list" message={error} onRetry={reload} />;
  if (!items) return <Skeleton className="m-2 h-24" />;
  if (items.length === 0) {
    return <EmptyState icon={Mail} title="Nothing is sent to you yet" description="Subscribe to a report to get it every morning or month." />;
  }

  const act = async (work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Your subscription was not changed.'), 'error');
    }
    reload();
  };

  const remove = async (item: Subscription) => {
    const ok = await confirm({
      title: `Unsubscribe from ${item.name}?`,
      description: 'It stops coming to your notifications and email.',
      confirmText: 'Unsubscribe',
      tone: 'destructive',
    });
    if (ok) await act(() => unsubscribe(item.id));
  };

  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 px-3 py-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-semibold text-foreground">{item.name}</span>
            <span className="block text-small text-muted-foreground">{subscriptionLine(item)}</span>
          </span>
          <SubscribedChip frequency={FREQUENCY_LABELS[item.frequency]} />
          <MoreMenu label={`More actions for ${item.name}`}>
            <DropdownMenuLabel>Change frequency</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={item.frequency}
              onValueChange={(value) => void act(() => updateSubscription(item.id, { frequency: value as Frequency }))}
            >
              {item.frequencies.map((f) => (
                <DropdownMenuRadioItem key={f} value={f}>
                  {FREQUENCY_LABELS[f]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked={item.skipWhenEmpty}
              onCheckedChange={(checked) => void act(() => updateSubscription(item.id, { skipWhenEmpty: checked === true }))}
            >
              Skip when empty
            </DropdownMenuCheckboxItem>
            <DropdownMenuItem variant="destructive" onSelect={() => void remove(item)}>
              Unsubscribe
            </DropdownMenuItem>
          </MoreMenu>
        </li>
      ))}
    </ul>
  );
}
