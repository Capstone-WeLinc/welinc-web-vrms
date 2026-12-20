import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { PlateText } from '../../../../components/shared/PlateText';
import { useToast } from '../../../../context/toast';
import { createRegisterRequest, listRegisterRequests, type RegisterRequest } from '../../../../lib/api/registerRequestsApi';
import type { GarageOption } from '../../../../lib/api/vrmsConfigApi';
import { RegisterRequestDialog } from './RegisterRequestDialog';

const RECENT_READY_MS = 7 * 24 * 60 * 60 * 1000;

interface RegisterRequestsProps {
  garages: GarageOption[];
  /** The plates the vehicle picker offers now: a Ready request's truck is usable once listed. */
  plates: string[];
  onUse: (plate: string) => void;
}

/**
 * Spec 0029 (child 0005), AC-32: "Ask VMMS to add it" under the vehicle picker, and the requests
 * still waiting (or Ready this week). A request whose send failed says so: VMMS has no receiver
 * yet, and the deliveries list holds it for a retry.
 */
export function RegisterRequests({ garages, plates, onUse }: RegisterRequestsProps) {
  const { showToast } = useToast();
  const [items, setItems] = useState<RegisterRequest[]>([]);
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);

  const load = useCallback(() => {
    listRegisterRequests()
      .then((rows) => {
        const since = Date.now() - RECENT_READY_MS;
        setItems(rows.filter((r) => r.status === 'WAITING' || (r.readyAt !== null && Date.parse(r.readyAt) >= since)));
      })
      // The list is a convenience; the form works without it
      .catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const send = async (body: Parameters<typeof createRegisterRequest>[0]) => {
    const created = await createRegisterRequest(body);
    setOpen(false);
    showToast(`Asked VMMMS to add ${created.plateNumber}.`, 'success');
    load();
  };

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="link"
        className="h-auto self-start px-0"
        onClick={() => {
          setRound((n) => n + 1);
          setOpen(true);
        }}
      >
        Truck not listed? Ask VMMMS to add it
      </Button>
      {items.length > 0 && (
        <ul aria-label="Trucks asked from VMMMS" className="flex flex-col divide-y divide-divider text-body">
          {items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
              <PlateText plate={r.plateNumber} />
              <span className="text-muted-strong">{r.model}</span>
              <span className="text-caption text-muted-foreground">
                {r.status === 'READY'
                  ? 'Ready'
                  : r.deliveryStatus === 'FAILED'
                    ? 'Waiting, VMMMS can’t take requests yet'
                    : 'Waiting on VMMMS'}
              </span>
              {r.status === 'READY' && plates.includes(r.plateNumber) && (
                <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={() => onUse(r.plateNumber)}>
                  Use it
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <RegisterRequestDialog key={round} open={open} onOpenChange={setOpen} garages={garages} onSubmit={send} />
    </div>
  );
}
