import { describe, expect, it } from 'vitest';
import { averageDays, dialable, NO_RETURNS, onTimeText } from './outsideShops';

// Spec 0038, 0001 AC-10 and AC-11: the Outside shops section's wording.

describe('outside shop numbers', () => {
  it('reads days against the promise, or nothing before the first return', () => {
    expect(averageDays({ avgDaysAtShop: 4.25, avgDaysPromised: 4 })).toEqual({ took: '4.3 days', promised: '4.0 promised' });
    expect(averageDays({ avgDaysAtShop: null, avgDaysPromised: null })).toBeNull();
    expect(onTimeText(0.5)).toBe('50%');
    expect(onTimeText(null)).toBe(NO_RETURNS);
  });

  it('dials a phone number, and leaves other text alone', () => {
    expect(dialable('0917 555 0134')).toBe('09175550134');
    expect(dialable('+63 (2) 8555-0134')).toBe('+63285550134');
    expect(dialable('ask at the gate')).toBeNull();
    expect(dialable('0917 555 0134 / 0918 555 0177')).toBeNull();
    expect(dialable(null)).toBeNull();
  });
});
