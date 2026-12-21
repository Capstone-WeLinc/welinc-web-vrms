import { BadgePill } from '../../../components/shared/BadgePill';
import type { DeliveryRow, DeliveryStatus } from '../../../lib/api/deliveriesApi';
import { deliveryResult, notReadyYet } from '../lib/deliveries';

const CLASSES: Record<DeliveryStatus, string> = {
  FAILED: 'bg-error-bg text-destructive',
  PENDING: 'bg-status-pending-bg text-status-pending-fg',
  SENT: 'bg-status-completed-bg text-status-completed-fg',
  DISMISSED: 'bg-status-cancelled-bg text-status-cancelled-fg',
};

export function DeliveryResultPill({ row }: { row: Pick<DeliveryRow, 'kind' | 'status' | 'lastStatusCode' | 'waitingBehind'> }) {
  const tone: DeliveryStatus = notReadyYet(row) ? 'PENDING' : row.status;
  return <BadgePill className={CLASSES[tone]}>{deliveryResult(row)}</BadgePill>;
}
