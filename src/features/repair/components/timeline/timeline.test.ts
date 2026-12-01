import { describe, expect, it } from 'vitest';
import type { TimelineCategory } from '../../../../lib/api/timelineApi';
import { categoryFilter, isPhotoKind, isRecurringClose, toggleCategory } from './timeline';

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
