import { describe, expect, it } from 'vitest';
import type { TimelineCategory } from '../../../../lib/api/timelineApi';
import { categoryFilter, isPhotoKind, isRecurringClose, mergeFirstPage, newSinceIds, toggleCategory } from './timeline';

const ALL: TimelineCategory[] = ['STATUS', 'ASSIGNMENT', 'EDITS', 'FILES', 'CHECKLIST', 'KNOWLEDGE'];

describe('categoryFilter (spec 0036, AC-4)', () => {
  it('sends no filter with every chip on', () => {
    expect(categoryFilter(ALL, new Set(ALL))).toEqual({ load: true });
  });

  it('sends the chips left on, in catalog order', () => {
    expect(categoryFilter(ALL, new Set<TimelineCategory>(['FILES', 'STATUS']))).toEqual({ load: true, categories: ['STATUS', 'FILES'] });
  });

  it('loads nothing with every chip off', () => {
    expect(categoryFilter(ALL, new Set())).toEqual({ load: false });
  });

  it('toggles one chip without touching the others', () => {
    const on = new Set<TimelineCategory>(['STATUS', 'FILES']);
    expect([...toggleCategory(on, 'FILES')]).toEqual(['STATUS']);
    expect([...toggleCategory(on, 'EDITS')]).toEqual(['STATUS', 'FILES', 'EDITS']);
    expect([...on]).toEqual(['STATUS', 'FILES']);
  });
});

describe('isRecurringClose (spec 0036, AC-6)', () => {
  const close = { type: 'STATUS_CHANGE', changes: [{ field: 'repairStatus', before: 'FOR_VERIFICATION', after: 'CLOSED' }] };

  it('marks the close of a recurring repair, by a move or an override', () => {
    expect(isRecurringClose(close, true)).toBe(true);
    expect(isRecurringClose({ ...close, type: 'STATUS_OVERRIDE' }, true)).toBe(true);
  });

  it('leaves other moves and non recurring tickets alone', () => {
    expect(isRecurringClose(close, false)).toBe(false);
    expect(isRecurringClose({ ...close, changes: [{ field: 'repairStatus', before: 'OPEN', after: 'ASSIGNED' }] }, true)).toBe(false);
    expect(isRecurringClose({ type: 'UNLOCK', changes: [] }, true)).toBe(false);
  });
});

describe('isPhotoKind (spec 0036, AC-3)', () => {
  it('treats Before and After photos as photos, documents as names', () => {
    expect(isPhotoKind('VEHICLE_PHOTO')).toBe(true);
    expect(isPhotoKind('PROOF')).toBe(true);
    expect(isPhotoKind('RECEIPT')).toBe(false);
  });
});

describe('newSinceIds (spec 0036, AC-5)', () => {
  const at = (h: number) => `2026-12-01T${String(h).padStart(2, '0')}:00:00.000Z`;
  const ev = (id: string, h: number, actorId: string | null) => ({ id, at: at(h), actor: actorId ? { id: actorId, name: 'x', email: null, role: null } : null });

  it('counts others and system entries after the seen time, never my own', () => {
    const events = [ev('a', 12, 'other'), ev('b', 11, 'me'), ev('c', 10, null), ev('d', 8, 'other')];
    expect([...newSinceIds(events, at(9), 'me')]).toEqual(['a', 'c']);
  });

  it('shows nothing on a first visit', () => {
    expect(newSinceIds([ev('a', 12, 'other')], null, 'me').size).toBe(0);
  });
});

describe('mergeFirstPage (spec 0036, AC-7)', () => {
  const e = (id: string) => ({ id });

  it('replaces the 5 newest when unpaged and names what is new', () => {
    expect(mergeFirstPage([e('b'), e('c')], [e('a'), e('b')], false)).toEqual({ events: [e('a'), e('b')], added: ['a'] });
  });

  it('puts the fresh page on top of the loaded pages without repeats', () => {
    expect(mergeFirstPage([e('b'), e('c'), e('d')], [e('a'), e('b')], true)).toEqual({ events: [e('a'), e('b'), e('c'), e('d')], added: ['a'] });
  });
});
