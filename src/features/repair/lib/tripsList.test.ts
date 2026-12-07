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
});
