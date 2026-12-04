import { createElement, useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import type { ComboboxOption } from '@/components/ui/combobox';
import type { LookupOption } from '../../../lib/api/vrmsConfigApi';
import { getAvailableMechanics, type MechanicOption } from '../../../lib/api/vrmsConfigApi';
import { getTransferReasons } from '../../../lib/api/transferApi';
import { byGarage, sharedNames, sortMechanics } from '../lib/mechanicOrder';
import { transferCandidates } from '../lib/transfer';

/**
 * Spec 0034: what the transfer dialogs pick from, loaded fresh each time one opens: the roster
 * without the ticket's own mechanics (AC-2, AC-5), and the active reasons when `withReasons`.
 */
export function useTransferOptions(open: boolean, onTicket: readonly string[], withReasons: boolean, garage?: string) {
  const [roster, setRoster] = useState<MechanicOption[] | null>(null);
  const [reasons, setReasons] = useState<LookupOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([getAvailableMechanics(), withReasons ? getTransferReasons() : Promise.resolve([])])
      .then(([mechanics, reasonRows]) => {
        if (cancelled) return;
        setRoster(mechanics);
        setReasons(reasonRows);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, withReasons, attempt]);

  const onTicketKey = onTicket.join(',');
  const candidates = useMemo(
    () => transferCandidates(roster ?? [], onTicketKey ? onTicketKey.split(',') : []),
    [roster, onTicketKey],
  );
  const options = useMemo<ComboboxOption[]>(() => {
    const shared = sharedNames(candidates);
    return byGarage(sortMechanics(candidates), garage, shared).map(({ mechanic: m, group, description }) => ({
      value: m.id,
      label: m.name,
      group,
      description,
      title: m.email ?? undefined,
      badge: m.busy ? createElement(Badge, { variant: 'secondary' }, 'Occupied') : undefined,
    }));
  }, [candidates, garage]);

  return {
    loading: roster === null && !failed,
    failed,
    retry: () => setAttempt((n) => n + 1),
    reasons: reasons ?? [],
    candidates,
    options,
  };
}
