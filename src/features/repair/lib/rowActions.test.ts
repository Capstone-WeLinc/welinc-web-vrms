import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import type { TicketCan } from '../../../types';
import { rowMenuItems } from './rowActions';

const NONE = ticket().can;
const can = (flags: Partial<TicketCan>) => ({ ...NONE, ...flags });
const labels = (...args: Parameters<typeof rowMenuItems>) => rowMenuItems(...args).map((item) => item.label);
const viewer = { approver: false, assignedToMe: false };

describe('row menu', () => {
  it('offers only Copy ticket ID with no flags, and never Open read only', () => {
    expect(labels(ticket(), viewer)).toEqual(['Copy ticket ID']);
    expect(labels(ticket({ can: can({ assign: true, editDueDate: true }) }), viewer)).not.toContain('Open read only');
  });

  it('says Assign or Change mechanics from the row', () => {
    expect(labels(ticket({ status: 'OPEN', can: can({ assign: true }) }), viewer)).toContain('Assign mechanics');
    expect(labels(ticket({ mechanics: [{ id: 'm1', name: 'Ana' }], can: can({ assign: true }) }), viewer)).toContain('Change mechanics');
  });

  it('hides mechanics on a locked finished ticket, shows them once unlocked', () => {
    expect(labels(ticket({ status: 'CLOSED', can: can({ assign: true }) }), viewer)).not.toContain('Assign mechanics');
    expect(labels(ticket({ status: 'CLOSED', isUnlocked: true, can: can({ assign: true }) }), viewer)).toContain('Assign mechanics');
  });

  it('offers Change due date from the flag, except on hold', () => {
    expect(labels(ticket({ can: can({ editDueDate: true }) }), viewer)).toContain('Change due date');
    expect(labels(ticket({ status: 'ON_HOLD', can: can({ editDueDate: true }) }), viewer)).not.toContain('Change due date');
  });

  it('offers Put on hold by the detail page rule', () => {
    const working = ticket({ status: 'IN_PROGRESS', can: can({ work: true }) });
    expect(labels(working, { approver: true, assignedToMe: false })).toContain('Put on hold');
    expect(labels(working, { approver: false, assignedToMe: true })).toContain('Put on hold');
    expect(labels(working, viewer)).not.toContain('Put on hold');
    expect(labels({ ...working, hold: { id: 'h', reasonName: 'Parts' } as never }, { approver: true, assignedToMe: false })).not.toContain('Put on hold');
  });

  it('keeps a steady order with Copy ticket ID last', () => {
    const all = ticket({ status: 'IN_PROGRESS', mechanics: [{ id: 'm1', name: 'Ana' }], can: can({ assign: true, editDueDate: true, work: true }) });
    expect(labels(all, { approver: true, assignedToMe: false })).toEqual(['Change mechanics', 'Change due date', 'Put on hold', 'Move to another garage', 'Copy ticket ID']);
  });

  it('offers the shop, status and cancel actions from the flags, Cancel last', () => {
    const open = ticket({ status: 'OPEN', can: can({ administer: true, outsource: true }) });
    expect(labels(open, { ...viewer, overrides: true })).toEqual(['Send to outside shop', 'Change status', 'Copy ticket ID', 'Cancel ticket']);
    expect(labels(ticket({ status: 'OUTSOURCED', can: can({ bringBack: true }) }), viewer)).toEqual(['Bring back in house', 'Copy ticket ID']);
    expect(labels(ticket({ status: 'CLOSED', can: can({ administer: true }) }), viewer)).not.toContain('Cancel ticket');
  });

  it('offers Move to another garage only in a movable status', () => {
    expect(labels(ticket({ status: 'OPEN', can: can({ assign: true }) }), viewer)).toContain('Move to another garage');
    expect(labels(ticket({ status: 'FOR_VERIFICATION', can: can({ assign: true }) }), viewer)).not.toContain('Move to another garage');
  });
});
