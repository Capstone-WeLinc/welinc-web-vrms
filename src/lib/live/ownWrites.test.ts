import { beforeEach, describe, expect, it } from 'vitest';
import { clearOwnWrites, isOwnRecent, noteOwnWrite, onOwnWrite, OWN_WRITE_MS, ticketIdOfWrite } from './ownWrites';

// covers: spec 0037 AC-12

describe('own writes', () => {
  beforeEach(clearOwnWrites);

  it('finds the ticket from a repairs path, attachments included', () => {
    expect(ticketIdOfWrite('/vrms/repairs/t1/status', undefined)).toBe('t1');
    expect(ticketIdOfWrite('/vrms/repairs/t1/attachments', {})).toBe('t1');
  });

  it('falls back to the answer repairTicketId, else null', () => {
    expect(ticketIdOfWrite('/vrms/transfer-requests/x/approve', { repairTicketId: 't2' })).toBe('t2');
    expect(ticketIdOfWrite('/vrms/settings', {})).toBeNull();
  });

  it('suppresses that ticket for 3 seconds', () => {
    noteOwnWrite('t1', 1_000);
    expect(isOwnRecent('t1', 1_000 + OWN_WRITE_MS - 1)).toBe(true);
    expect(isOwnRecent('t1', 1_000 + OWN_WRITE_MS)).toBe(false);
    expect(isOwnRecent('t2', 1_500)).toBe(false);
  });

  it('a write with no ticket suppresses every flash', () => {
    noteOwnWrite(null, 1_000);
    expect(isOwnRecent('t9', 2_000)).toBe(true);
    expect(isOwnRecent(undefined, 2_000)).toBe(true);
  });
});

describe('onOwnWrite', () => {
  it('tells listeners which ticket was written, until they unsubscribe', () => {
    const heard: (string | null)[] = [];
    const off = onOwnWrite((id) => heard.push(id));
    noteOwnWrite('t1', 1_000);
    noteOwnWrite(null, 1_000);
    off();
    noteOwnWrite('t2', 1_000);
    expect(heard).toEqual(['t1', null]);
  });
});
