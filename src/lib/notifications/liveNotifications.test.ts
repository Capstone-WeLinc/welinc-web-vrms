import { describe, expect, it } from 'vitest';
import { onItsTicketPage, toastId, toastKind } from './liveNotifications';
import { titleWithCount } from './tabTitle';

// covers: spec 0031 AC-6 (the tab title prefix), AC-15 (toast suppression on the item's ticket
// page, one toast per item)

describe('titleWithCount', () => {
  it('puts the count before the page title, 99+ above 99, nothing at 0', () => {
    expect(titleWithCount('Repair tickets · VRMS', 3)).toBe('(3) Repair tickets · VRMS');
    expect(titleWithCount('Repair tickets · VRMS', 120)).toBe('(99+) Repair tickets · VRMS');
    expect(titleWithCount('Repair tickets · VRMS', 0)).toBe('Repair tickets · VRMS');
  });
});

describe('onItsTicketPage', () => {
  const item = { repairTicketId: 'a1b2' };

  it("is true only on that ticket's own page", () => {
    expect(onItsTicketPage('/repairs/a1b2', item)).toBe(true);
    expect(onItsTicketPage('/repairs/a1b2/', item)).toBe(true);
    expect(onItsTicketPage('/repairs/zz99', item)).toBe(false);
    expect(onItsTicketPage('/repairs', item)).toBe(false);
    expect(onItsTicketPage('/repairs/a1b2/edit', item)).toBe(false);
  });

  it('never hides an item with no ticket', () => {
    expect(onItsTicketPage('/repairs/a1b2', { repairTicketId: null })).toBe(false);
  });
});

describe('toast shape', () => {
  it('gives warnings and critical items the warning toast, the rest info', () => {
    expect(toastKind({ severity: 'INFO' })).toBe('info');
    expect(toastKind({ severity: 'WARNING' })).toBe('warning');
    expect(toastKind({ severity: 'CRITICAL' })).toBe('warning');
  });

  it('keys the toast by item, so one item never stacks twice', () => {
    expect(toastId({ id: 'n1' })).toBe(toastId({ id: 'n1' }));
    expect(toastId({ id: 'n1' })).not.toBe(toastId({ id: 'n2' }));
  });
});
