import { describe, expect, it } from 'vitest';
import { recurringHintText } from './recurringHint';

describe('recurringHintText (spec 0036, AC-14)', () => {
  it('names the category, the count, the window and the last repair', () => {
    expect(recurringHintText({ categoryName: 'Brakes', count: 3, lastRepairNumber: 'REP-20261102-0004' }, 90)).toBe(
      'Brakes, 3 repairs in 90 days, last REP-20261102-0004',
    );
  });
});
