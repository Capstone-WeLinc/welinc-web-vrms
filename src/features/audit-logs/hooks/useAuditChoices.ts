import { useEffect, useState } from 'react';
import { getAuditChoices, type AuditChoices } from '../../../lib/api/auditApi';

/** Spec 0045: what the filter menus offer under the picked garage. */
export function useAuditChoices(garageId: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; choices: AuditChoices | null } | null>(null);
  const key = `${attempt}:${garageId ?? ''}`;

  useEffect(() => {
    let cancelled = false;
    getAuditChoices(garageId)
      .then((choices) => {
        if (!cancelled) setLoaded({ key, choices });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, choices: null });
      });
    return () => {
      cancelled = true;
    };
  }, [key, garageId]);

  const current = loaded?.key === key ? loaded : null;
  return {
    choices: current?.choices ?? null,
    /** Absent while loading, so the menus offer Try again only after a failure. */
    retry: current && !current.choices ? () => setAttempt((n) => n + 1) : undefined,
  };
}
