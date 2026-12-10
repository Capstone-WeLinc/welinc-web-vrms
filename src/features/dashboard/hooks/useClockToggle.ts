import { useRef, useState } from 'react';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { pauseTicketTime, startTicketTime, updateRepairStatus } from '../../../lib/api/repairApi';
import type { DashboardOnNow } from '../../../types/dashboard';

/** AC-19: Pause or Start in one click, through the time log routes (spec 0039). */
export function useClockToggle(reload: () => Promise<void>) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  // Double clicks send only one request
  const inFlight = useRef(false);

  const toggle = async (truck: DashboardOnNow) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      let switched: { plate: string } | null | undefined = null;
      if (truck.running && truck.entryId) {
        await pauseTicketTime(truck.ticketId, truck.entryId);
      } else if (truck.status === 'ASSIGNED') {
        // A truck not started yet has no clock to start: starting the work starts it
        const moved = await updateRepairStatus(truck.ticketId, 'IN_PROGRESS', { lastUpdatedAt: truck.lastUpdatedAt, clockSource: 'WEB' });
        switched = moved.clockSwitched;
      } else {
        switched = (await startTicketTime(truck.ticketId, crypto.randomUUID())).switched;
      }
      if (switched) showToast(`Your clock on ${switched.plate} was paused.`, 'warning');
    } catch (err) {
      showToast(getApiErrorMessage(err, truck.running ? 'Couldn’t pause your clock. Try again.' : 'Couldn’t start your clock. Try again.'), 'error');
    } finally {
      // Either way the ticket may have moved on, so read it again before the next click
      await reload().catch(() => undefined);
      inFlight.current = false;
      setBusy(false);
    }
  };

  return { busy, toggle };
}
