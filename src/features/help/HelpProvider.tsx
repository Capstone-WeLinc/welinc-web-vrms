import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { changeHelpProgress, getHelpProgress, type HelpChange } from '../../lib/api/helpApi';
import { usePermissions } from '../../lib/permissions/usePermissions';
import type { PermissionKey } from '../../lib/permissions/keys';
import { useAuthStore } from '../../store/authStore';
import { allStepsFor, introFor, stepsFor, type TipId } from './helpContent';
import { HelpContext, type HelpState, type HelpStatus } from './helpContext';
import {
  autoOpenKey,
  EMPTY_PROGRESS,
  mergeProgress,
  stepIdsForPath,
  stepToMark,
  welcomeMayAutoOpen,
  welcomeOpensNow,
  type HelpProgress,
} from './helpRules';
import { GettingStartedDialog } from './GettingStartedDialog';
import { useWhenPageAllows } from './usePageState';

interface Loaded {
  userId: string | null;
  status: HelpStatus;
  progress: HelpProgress;
}

/** Merges into the loaded progress, unless someone else has signed in since. */
function mergeInto(userId: string | null, change: HelpProgress) {
  return (prev: Loaded): Loaded => (prev.userId === userId ? { ...prev, progress: mergeProgress(prev.progress, change) } : prev);
}

function readFlag(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    sessionStorage.setItem(key, '1');
  } catch {
    // Private mode: it may open again in this tab, which is harmless
  }
}

/**
 * Spec 0054: the first time help for the signed in person, in the app shell. Loads `GET /vrms/help`
 * once per sign in, ticks a step on the first visit to its page (AC-5), opens Getting started by
 * itself when AC-1 allows, and records changes optimistically. A failed call is swallowed and
 * never retried (AC-13).
 */
export function HelpProvider({ children }: { children: ReactNode }) {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const { status: permissionsStatus, ability, modules, inRoster } = usePermissions();
  const location = useLocation();
  const viewKey = location.key;

  // The React Compiler memoizes these
  const can = (key: PermissionKey) => ability.can(key, 'Permission');
  const keysReady = permissionsStatus === 'ready';
  const steps = keysReady ? stepsFor(can, modules) : [];
  const allSteps = keysReady ? allStepsFor(can, modules) : [];
  const intro = introFor(can);

  const [loaded, setLoaded] = useState<Loaded>({ userId: null, status: 'loading', progress: EMPTY_PROGRESS });
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getHelpProgress()
      .then((progress) => {
        if (!cancelled) setLoaded({ userId, status: 'ready', progress: mergeProgress(EMPTY_PROGRESS, progress) });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ userId, status: 'error', progress: EMPTY_PROGRESS });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  const current: Loaded = loaded.userId === userId ? loaded : { userId, status: 'loading', progress: EMPTY_PROGRESS };
  const status = current.status;

  const mergeAnswer = (answer: HelpProgress) => setLoaded(mergeInto(userId, answer));
  /** Adds locally, then sends once; the answer merges in, a failure keeps the local change. */
  const apply = (local: (progress: HelpProgress) => HelpProgress, change: HelpChange) => {
    setLoaded((prev) => (prev.userId === userId ? { ...prev, progress: local(prev.progress) } : prev));
    changeHelpProgress(change)
      .then(mergeAnswer)
      .catch(() => undefined);
  };

  // AC-5: the first visit to a step's page ticks it, by any route. Sent once per id per load
  const sent = useRef(new Set<string>());
  const toMark = status === 'ready' ? stepToMark(location.pathname, allSteps, current.progress.stepsDone) : null;
  useEffect(() => {
    if (!toMark || sent.current.has(toMark)) return;
    sent.current.add(toMark);
    changeHelpProgress({ stepDone: toMark })
      .then((answer) => setLoaded(mergeInto(userId, answer)))
      .catch(() => setLoaded(mergeInto(userId, { ...EMPTY_PROGRESS, stepsDone: [toMark] })));
  }, [toMark, userId]);
  // The page you are on counts at once, before the answer comes back
  const { pathname } = location;
  const here = stepIdsForPath(pathname);
  const progress =
    status === 'ready'
      ? mergeProgress(current.progress, { ...EMPTY_PROGRESS, stepsDone: allSteps.filter((s) => here.includes(s.id)).map((s) => s.id) })
      : current.progress;

  const [welcome, setWelcome] = useState<{ open: boolean; autoView: string | null; decidedView: string | null }>({
    open: false,
    autoView: null,
    decidedView: null,
  });
  const flagKey = userId ? autoOpenKey(userId) : null;
  const mayAutoOpen =
    status === 'ready' && keysReady && !!flagKey && welcomeMayAutoOpen({ steps, progress, openedThisSession: readFlag(flagKey) });

  // AC-1: once the page has loaded and nothing else is open over it
  useWhenPageAllows(
    mayAutoOpen && !welcome.open,
    viewKey,
    (page) => welcomeOpensNow(true, page),
    () => {
      if (flagKey) writeFlag(flagKey);
      setWelcome({ open: true, autoView: viewKey, decidedView: viewKey });
    },
    () => setWelcome((prev) => ({ ...prev, decidedView: viewKey })),
  );

  const openWelcome = () => setWelcome((prev) => ({ ...prev, open: true }));
  const closeWelcome = () => setWelcome((prev) => ({ ...prev, open: false }));
  const dismissWelcome = () => {
    setWelcome((prev) => ({ ...prev, open: false }));
    apply((p) => ({ ...p, welcomeDismissedAt: p.welcomeDismissedAt ?? new Date().toISOString() }), { dismissWelcome: true });
  };
  const markTip = (id: TipId) => {
    if (current.progress.tipsSeen.includes(id) || sent.current.has(`tip:${id}`)) return;
    sent.current.add(`tip:${id}`);
    apply((p) => mergeProgress(p, { ...EMPTY_PROGRESS, tipsSeen: [id] }), { tipSeen: id });
  };

  const value: HelpState = {
    status,
    progress,
    steps,
    intro,
    can,
    welcomeOpen: welcome.open,
    openWelcome,
    closeWelcome,
    dismissWelcome,
    markTip,
    viewKey,
    welcomeDecided: status !== 'loading' && keysReady && (!mayAutoOpen || welcome.decidedView === viewKey),
    welcomeOpenedThisView: welcome.autoView === viewKey,
  };

  return (
    <HelpContext.Provider value={value}>
      {children}
      {steps.length > 0 && <GettingStartedDialog inRoster={inRoster} />}
    </HelpContext.Provider>
  );
}
