import { describe, expect, it } from 'vitest';
import {
  cancelledShare,
  CLOSED_COLUMN_CLASS,
  DEFAULT_HISTORY_FILTERS,
  HISTORY_PAGE_SIZE,
  hasActiveFilters,
  historyPageInfo,
  historyParams,
  MINE_CHIP_LABEL,
  outcomeAfterTile,
  readMine,
  tileSelected,
  totalsParams,
  withMine,
} from './historyFilters';

// Spec 0010, AC-16: the Outcome filter sends CLOSED or CANCELLED, never a retired status.

const ready = { status: 'ready' as const };

describe('hasActiveFilters', () => {
  it('is false for the defaults and for a blank search', () => {
    expect(hasActiveFilters(DEFAULT_HISTORY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_HISTORY_FILTERS, search: '   ' })).toBe(false);
  });

  it('is true when any one filter is set', () => {
    expect(hasActiveFilters({ ...DEFAULT_HISTORY_FILTERS, search: 'abc' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_HISTORY_FILTERS, outcome: 'CANCELLED' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_HISTORY_FILTERS, verifierId: 'u1' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_HISTORY_FILTERS, range: { preset: 'custom', from: '', to: '' } })).toBe(true);
  });
});

describe('historyParams', () => {
  it('omits the all choices and a blank search', () => {
    expect(historyParams(DEFAULT_HISTORY_FILTERS, '  ', ready, 1)).toEqual({
      search: undefined,
      status: undefined,
      verifiedBy: undefined,
      from: undefined,
      to: undefined,
      page: 1,
      limit: HISTORY_PAGE_SIZE,
    });
  });

  it('sends the outcome as the status, the trimmed search and the range', () => {
    const params = historyParams(
      { ...DEFAULT_HISTORY_FILTERS, outcome: 'CLOSED' },
      ' brake ',
      { status: 'ready', from: '2026-10-01T00:00:00.000Z', to: '2026-11-01T00:00:00.000Z' },
      3,
    );
    expect(params).toMatchObject({
      search: 'brake',
      status: 'CLOSED',
      from: '2026-10-01T00:00:00.000Z',
      to: '2026-11-01T00:00:00.000Z',
      page: 3,
    });
  });

  it('sends the chosen verifier as verifiedBy, and nothing for Anyone (feature 23)', () => {
    expect(historyParams({ ...DEFAULT_HISTORY_FILTERS, verifierId: 'u1' }, '', ready, 1)).toMatchObject({
      verifiedBy: 'u1',
    });
    expect(historyParams(DEFAULT_HISTORY_FILTERS, '', ready, 1)?.verifiedBy).toBeUndefined();
  });

  it('keeps the verifier when the other filters change', () => {
    const params = historyParams(
      { ...DEFAULT_HISTORY_FILTERS, verifierId: 'u1', outcome: 'CLOSED' },
      '',
      ready,
      2,
    );
    expect(params).toMatchObject({ verifiedBy: 'u1', status: 'CLOSED', page: 2 });
  });

  it('starts with Anyone selected', () => {
    expect(DEFAULT_HISTORY_FILTERS.verifierId).toBe('all');
  });

  it('sends nothing while the range is incomplete or invalid', () => {
    expect(historyParams(DEFAULT_HISTORY_FILTERS, '', { status: 'incomplete' }, 1)).toBeNull();
    expect(historyParams(DEFAULT_HISTORY_FILTERS, '', { status: 'invalid', error: 'x' }, 1)).toBeNull();
  });
});

// covers: ticket list QA (Dec 2026), views proposal (c) 3: the mechanic's Finished is Repair history narrowed to me
describe('the mine filter', () => {
  it('reads ?mechanic=me from the address, and nothing else', () => {
    expect(readMine(new URLSearchParams('mechanic=me'))).toBe(true);
    expect(readMine(new URLSearchParams('mechanic=someone'))).toBe(false);
    expect(readMine(new URLSearchParams(''))).toBe(false);
    expect(MINE_CHIP_LABEL).toBe('Only my repairs');
  });

  it('adds mechanic=me to the request only when on, and keeps an unfinished range unsent', () => {
    const params = historyParams(DEFAULT_HISTORY_FILTERS, '', ready, 1);

    expect(withMine(params, true)).toMatchObject({ mechanic: 'me', page: 1 });
    expect(withMine(params, false)).not.toHaveProperty('mechanic');
    expect(withMine(null, true)).toBeNull();
  });
});

describe('the summary cards', () => {
  it('filters to a card, and back to every outcome when pressed again', () => {
    expect(outcomeAfterTile('closed', 'all')).toBe('CLOSED');
    expect(outcomeAfterTile('cancelled', 'CLOSED')).toBe('CANCELLED');
    expect(outcomeAfterTile('closed', 'CLOSED')).toBe('all');
    expect(outcomeAfterTile('finished', 'CANCELLED')).toBe('all');
    expect(outcomeAfterTile('finished', 'all')).toBe('all');
  });

  it('marks the card for the current outcome', () => {
    expect(tileSelected('finished', 'all')).toBe(true);
    expect(tileSelected('closed', 'all')).toBe(false);
    expect(tileSelected('closed', 'CLOSED')).toBe(true);
    expect(tileSelected('cancelled', 'CLOSED')).toBe(false);
  });

  it('reads the totals with every outcome, so the other cards never fall to 0', () => {
    const params = historyParams({ ...DEFAULT_HISTORY_FILTERS, outcome: 'CLOSED', verifierId: 'u1' }, 'brake', ready, 3);
    expect(totalsParams(params)).toMatchObject({ status: undefined, verifiedBy: 'u1', search: 'brake', page: 1, limit: 1 });
    expect(totalsParams(null)).toBeNull();
  });

  it('says what share was cancelled', () => {
    expect(cancelledShare({ finished: 128, cancelled: 8 })).toBe('6% of finished');
    expect(cancelledShare({ finished: 1000, cancelled: 2 })).toBe('Under 1% of finished');
    expect(cancelledShare({ finished: 5, cancelled: 0 })).toBe('0% of finished');
    expect(cancelledShare({ finished: 0, cancelled: 0 })).toBeNull();
    expect(cancelledShare(null)).toBeNull();
  });

  it('names what the table counts', () => {
    expect(historyPageInfo('CLOSED', 120, 1, 6)).toBe('120 closed repairs, page 1 of 6');
    expect(historyPageInfo('all', 1, 1, 1)).toBe('1 finished repair, page 1 of 1');
  });

  it('keeps the Closed date on one line at its full width', () => {
    expect(CLOSED_COLUMN_CLASS).toContain('whitespace-nowrap');
    expect(CLOSED_COLUMN_CLASS).toMatch(/min-w-\d+/);
  });
});
