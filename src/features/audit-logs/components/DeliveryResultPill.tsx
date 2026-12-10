import { BadgePill } from '../../../components/shared/BadgePill';
import type { DeliveryItem, DeliveryStatus } from '../../../lib/api/deliveriesApi';
import { deliveryResult } from '../lib/deliveries';

const CLASSES: Record<DeliveryStatus, string> = {
  FAILED: 'bg-error-bg text-destructive',
  PENDING: 'bg-status-pending-bg text-status-pending-fg',
  SENT: 'bg-status-completed-bg text-status-completed-fg',
  DISMISSED: 'bg-status-cancelled-bg text-status-cancelled-fg',
};

export function DeliveryResultPill({ row }: { row: Pick<DeliveryItem, 'status' | 'waitingBehind'> }) {
  return <BadgePill className={CLASSES[row.status]}>{deliveryResult(row)}</BadgePill>;
}
