import { useEffect, useState } from 'react';
import { getAuditRow, type AuditRowDetail } from '../../../lib/api/auditApi';
import { getApiErrorStatus } from '../../../lib/api/errors';

type Loaded = { id: string } & ({ status: 'ready'; detail: AuditRowDetail } | { status: 'missing' | 'error' });

export type AuditRowState =
  | { status: 'none' | 'loading' | 'missing' }
  | { status: 'ready'; detail: AuditRowDetail }
  | { status: 'error'; retry: () => void };

/** Spec 0045, AC-12 and AC-14: the open row by id. A row inside a run answers with the run's id. */
export function useAuditRow(id: string | null): AuditRowState {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const have = loaded?.status === 'ready' && loaded.detail.id === id ? loaded : null;
  const held = !!have;

  useEffect(() => {
    if (!id || held) return;
    let cancelled = false;
    getAuditRow(id)
      .then((detail) => {
        if (!cancelled) setLoaded({ id, status: 'ready', detail });
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ id, status: getApiErrorStatus(err) === 404 ? 'missing' : 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [id, attempt, held]);

  if (!id) return { status: 'none' };
  const current = have ?? (loaded?.id === id ? loaded : null);
  if (!current) return { status: 'loading' };
  if (current.status === 'ready') return { status: 'ready', detail: current.detail };
  if (current.status === 'missing') return { status: 'missing' };
  return {
    status: 'error',
    retry: () => {
      setLoaded(null);
      setAttempt((n) => n + 1);
    },
  };
}
