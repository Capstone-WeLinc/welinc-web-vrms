import { describe, expect, it } from 'vitest';
import type { HelpStep } from './helpContent';
import {
  EMPTY_PROGRESS,
  mergeProgress,
  readPageState,
  stepIdsForPath,
  stepToMark,
  tipOpensNow,
  welcomeMayAutoOpen,
  welcomeOpensNow,
} from './helpRules';

// covers: spec 0054 AC-1, AC-5, AC-6 and AC-9 (step matching, the auto open rule, the tip wait)

const step = (id: HelpStep['id']): HelpStep => ({ id, title: id, line: '', to: '/' });
const mechanic = [step('my-repairs'), step('ticket'), step('knowledge')];

describe('stepIdsForPath (AC-5)', () => {
  it('matches each page, ignoring the query and a trailing slash', () => {
    expect(stepIdsForPath('/repairs')).toEqual(['repairs', 'my-repairs']);
    expect(stepIdsForPath('/repairs/')).toEqual(['repairs', 'my-repairs']);
    expect(stepIdsForPath('/repairs/abc')).toEqual(['ticket']);
    expect(stepIdsForPath('/repairs/new')).toEqual(['new-repair']);
    expect(stepIdsForPath('/repairs/referrals')).toEqual(['referrals']);
    expect(stepIdsForPath('/reports')).toEqual(['reports']);
    expect(stepIdsForPath('/reports/x')).toEqual(['reports']);
    expect(stepIdsForPath('/knowledge-base/1/edit')).toEqual(['knowledge']);
    expect(stepIdsForPath('/analytics')).toEqual(['analytics']);
    expect(stepIdsForPath('/users')).toEqual(['users']);
    expect(stepIdsForPath('/dashboard')).toEqual([]);
    expect(stepIdsForPath('/history')).toEqual([]);
  });

  it('ticks only a step of the person, once', () => {
    expect(stepToMark('/repairs', mechanic, [])).toBe('my-repairs');
    expect(stepToMark('/repairs/abc', mechanic, [])).toBe('ticket');
    expect(stepToMark('/repairs/abc', mechanic, ['ticket'])).toBeNull();
    expect(stepToMark('/repairs/new', mechanic, [])).toBeNull();
  });
});

describe('welcomeMayAutoOpen (AC-1, AC-6)', () => {
  const base = { steps: mechanic, progress: EMPTY_PROGRESS, openedThisSession: false };

  it('opens for a new person', () => {
    expect(welcomeMayAutoOpen(base)).toBe(true);
  });

  it('stays closed once dismissed, all done, already opened in this tab, or with no steps', () => {
    expect(welcomeMayAutoOpen({ ...base, progress: { ...EMPTY_PROGRESS, welcomeDismissedAt: '2026-12-16T00:00:00Z' } })).toBe(false);
    expect(welcomeMayAutoOpen({ ...base, progress: { ...EMPTY_PROGRESS, stepsDone: ['my-repairs', 'ticket', 'knowledge'] } })).toBe(false);
    expect(welcomeMayAutoOpen({ ...base, openedThisSession: true })).toBe(false);
    expect(welcomeMayAutoOpen({ ...base, steps: [] })).toBe(false);
  });

  it('waits for the page and for other dialogs', () => {
    expect(welcomeOpensNow(true, { ready: true, dialogOpen: false })).toBe(true);
    expect(welcomeOpensNow(true, { ready: false, dialogOpen: false })).toBe(false);
    expect(welcomeOpensNow(true, { ready: true, dialogOpen: true })).toBe(false);
    expect(welcomeOpensNow(false, { ready: true, dialogOpen: false })).toBe(false);
  });
});

describe('tipOpensNow (AC-9)', () => {
  const ready = { ready: true, dialogOpen: false };
  const base = { seen: false, welcomeOpen: false, welcomeDecided: true, welcomeOpenedThisView: false, page: ready };

  it('opens on the first visit once the page has loaded', () => {
    expect(tipOpensNow(base)).toBe(true);
    expect(tipOpensNow({ ...base, seen: true })).toBe(false);
    expect(tipOpensNow({ ...base, page: { ready: false, dialogOpen: false } })).toBe(false);
  });

  it('never opens with Getting started, and waits for the next visit after it opened by itself', () => {
    expect(tipOpensNow({ ...base, welcomeOpen: true })).toBe(false);
    expect(tipOpensNow({ ...base, welcomeDecided: false })).toBe(false);
    expect(tipOpensNow({ ...base, welcomeOpenedThisView: true })).toBe(false);
  });
});

describe('readPageState', () => {
  const doc = (selectors: string[]) => ({ querySelector: (s: string) => (selectors.some((x) => s.includes(x)) ? {} : null) });

  it('is ready with a title and nothing loading or failed', () => {
    expect(readPageState(doc(['h1']), doc([]))).toEqual({ ready: true, dialogOpen: false });
    expect(readPageState(null, doc([])).ready).toBe(false);
    expect(readPageState({ querySelector: (s: string) => (s === 'h1' ? {} : s.includes('skeleton') ? {} : null) }, doc([])).ready).toBe(false);
    expect(readPageState(doc(['h1']), doc(['role="dialog"'])).dialogOpen).toBe(true);
  });
});

describe('mergeProgress', () => {
  it('keeps both sides and the first dismiss date', () => {
    expect(
      mergeProgress(
        { welcomeDismissedAt: 'a', stepsDone: ['ticket'], tipsSeen: [] },
        { welcomeDismissedAt: 'b', stepsDone: ['repairs', 'ticket'], tipsSeen: ['history'] },
      ),
    ).toEqual({ welcomeDismissedAt: 'a', stepsDone: ['ticket', 'repairs'], tipsSeen: ['history'] });
  });
});
