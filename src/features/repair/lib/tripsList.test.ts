import { describe, expect, it } from 'vitest';
import { leavesBeforeDue, nextTrip } from './tripsList';

const trip = { bookingNumber: 'B1', jobOrderNumber: null, serviceDate: '2026-12-04', dispatchTime: '15:30', status: 'CONFIRMED' };

describe('next trip', () => {
  it('is the first trip, or null', () => {
    expect(nextTrip({ available: true, items: [trip] })).toBe(trip);
    expect(nextTrip({ available: true, items: [] })).toBeNull();
    expect(nextTrip({ available: false })).toBeNull();
    expect(nextTrip(null)).toBeNull();
  });
});

describe('leavesBeforeDue', () => {
  it('compares the Manila dispatch time with the due time', () => {
    expect(leavesBeforeDue(trip, '2026-12-04T09:00:00Z')).toBe(true); // due 17:00 Manila
    expect(leavesBeforeDue(trip, '2026-12-04T06:00:00Z')).toBe(false); // due 14:00 Manila
    expect(leavesBeforeDue(trip, null)).toBe(false);
  });

  it('reads unpadded and padded BMS times', () => {
    const at = (dispatchTime: string) => ({ ...trip, dispatchTime });
    // 6:30 Manila is 22:30Z the day before
    expect(leavesBeforeDue(at('6:30'), '2026-12-03T22:31:00Z')).toBe(true);
    expect(leavesBeforeDue(at('6:30'), '2026-12-03T22:29:00Z')).toBe(false);
    expect(leavesBeforeDue(at('06:30'), '2026-12-03T22:31:00Z')).toBe(true);
    expect(leavesBeforeDue(at('06:30'), '2026-12-03T22:29:00Z')).toBe(false);
    // 18:05 Manila is 10:05Z
    expect(leavesBeforeDue(at('18:05'), '2026-12-04T10:06:00Z')).toBe(true);
    expect(leavesBeforeDue(at('18:05'), '2026-12-04T10:04:00Z')).toBe(false);
  });
});
