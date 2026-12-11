import { useCallback, useEffect, useState } from 'react';
import { getAvailableMechanics, type MechanicOption } from '../../../lib/api/vrmsConfigApi';

/** Spec 0050, AC-16 and AC-18: a fresh GET /vrms/mechanics/available each time a step opens. */
export function useAvailableMechanics() {
  const [mechanics, setMechanics] = useState<MechanicOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAvailableMechanics().then(
      (rows) => {
        if (cancelled) return;
        setMechanics(rows);
        setFailed(false);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  return { mechanics, failed, retry };
}
