import { useCallback, useEffect, useRef, useState } from 'react';
import { showToast } from '../../../context/toast';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferences,
  type PreferenceChange,
} from '../../../lib/api/notificationsApi';
import { applyChange, applyReset, resetChanges } from '../../../lib/notifications/preferences';

type Status = 'loading' | 'ready' | 'error';

// Spec 0031, AC-18 and AC-19: the gear's view. A switch saves the moment it moves (shown at once,
// put back with a toast if the save fails). Only the newest save's answer is applied, so two quick
// flips never land out of order.

export function useNotificationSettings() {
  const [view, setView] = useState<NotificationPreferences | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    let cancelled = false;
    getNotificationPreferences()
      .then((data) => {
        if (cancelled) return;
        setView(data);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  const save = useCallback(
    (changes: PreferenceChange[], shown: (current: NotificationPreferences) => NotificationPreferences) => {
      const mine = ++latest.current;
      const before = viewRef.current;
      if (!before) return;
      setView(shown(before));
      updateNotificationPreferences(changes)
        .then((data) => {
          if (mine === latest.current) setView(data);
        })
        .catch(() => {
          if (mine !== latest.current) return;
          setView(before);
          showToast("Couldn't save your notification settings. Try again.", 'error');
        });
    },
    [],
  );

  const setBell = (type: string, on: boolean) => save([{ type, bell: on }], (v) => applyChange(v, { type, bell: on }));
  const setEmail = (type: string, on: boolean) => save([{ type, email: on }], (v) => applyChange(v, { type, email: on }));
  const setPush = (type: string, on: boolean) => save([{ type, push: on }], (v) => applyChange(v, { type, push: on }));
  const reset = () => {
    if (view) save(resetChanges(view.types), applyReset);
  };

  return { view, status, retry, setBell, setEmail, setPush, reset };
}
