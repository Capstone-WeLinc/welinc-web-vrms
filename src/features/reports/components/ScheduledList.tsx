import { useState } from 'react';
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
import { FREQUENCY_LABELS, skipHelp, subscriptionLine } from '../lib/reports';
import { EditScheduleDialog } from './EditScheduleDialog';
import { ScheduledChip } from './ScheduledChip';

/** Spec 0041, AC-40: what is sent to the caller, with its changes in a ⋮ menu. */
export function ScheduledList({ subscriptions }: { subscriptions: ReturnType<typeof useSubscriptions> }) {
  const { items, error, reload } = subscriptions;
  const [editing, setEditing] = useState<Subscription | null>(null);

  if (error) return <ErrorState kind="tile" subject="list" message={error} onRetry={reload} />;
  if (!items) return <Skeleton className="m-2 h-24" />;
  if (items.length === 0) {
    return <EmptyState icon={Mail} title="Nothing is scheduled yet" description="Schedule a report to get it every morning or month." />;
  }

  const act = async (work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'The schedule was not changed.'), 'error');
    }
    reload();
  };

  const remove = async (item: Subscription) => {
    const ok = await confirm({
      title: `Stop the schedule for ${item.name}?`,
      description: 'It stops coming to your notifications and email.',
      confirmText: 'Stop schedule',
      tone: 'destructive',
    });
    if (ok) await act(() => unsubscribe(item.id));
  };

  return (
    <>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-semibold text-foreground">{item.name}</span>
              <span className="block text-small text-muted-foreground">{subscriptionLine(item)}</span>
            </span>
            <ScheduledChip frequency={FREQUENCY_LABELS[item.frequency]} />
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
              {/* QA Dec 2026: the schedule's own days and time */}
              <DropdownMenuItem onSelect={() => setEditing(item)}>Change days and time…</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={item.skipWhenEmpty}
                onCheckedChange={(checked) => void act(() => updateSubscription(item.id, { skipWhenEmpty: checked === true }))}
                title={skipHelp(item.frequency)}
              >
                Skip when there's nothing to report
              </DropdownMenuCheckboxItem>
              <DropdownMenuItem variant="destructive" onSelect={() => void remove(item)}>
                Stop schedule
              </DropdownMenuItem>
            </MoreMenu>
          </li>
        ))}
      </ul>
      {editing && <EditScheduleDialog item={editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}
