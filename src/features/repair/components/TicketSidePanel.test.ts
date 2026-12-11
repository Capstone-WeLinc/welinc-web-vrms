import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import type { RepairTicket, TicketCan } from '../../../types';
import { ticketActions } from '../lib/nextAction';
import { StatusCard } from './TicketSidePanel';

const NOW = Date.parse('2026-12-12T04:00:00.000Z');
const NONE: TicketCan = {
  work: false,
  administer: false,
  verify: false,
  editCosts: false,
  unlock: false,
  assign: false,
  edit: false,
  editChecklist: false,
  editDueDate: false,
};
const ADMIN: TicketCan = { ...NONE, administer: true, verify: true, editCosts: true, unlock: true, edit: true };
const CHIEF: TicketCan = { ...NONE, verify: true, assign: true };

function renderStatusCard(
  item: RepairTicket,
  options: { readOnly?: boolean; onLock?: () => void; menuInTitle?: boolean } = {},
) {
  const actions = ticketActions(item, item.can.verify);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(StatusCard, {
        ticket: item,
        now: NOW,
        readOnly: options.readOnly ?? false,
        actions,
        onPrimary: () => {},
        onSecondary: () => {},
        onCancel: () => {},
        onPhotosBlocked: () => {},
        onLock: options.onLock,
        menuInTitle: options.menuInTitle ?? true,
      }),
    ),
  );
}

describe('StatusCard unlocked and readonly states', () => {
  it('shows the Unlocked for editing badge to whoever can still change the unlocked ticket, not to a plain mechanic', () => {
    const chiefHtml = renderStatusCard(ticket({ status: 'CLOSED', isUnlocked: true, can: CHIEF }));
    expect(chiefHtml).toContain('Unlocked for editing');

    const costsOnlyHtml = renderStatusCard(ticket({ status: 'CLOSED', isUnlocked: true, can: { ...NONE, editCosts: true } }));
    expect(costsOnlyHtml).toContain('Unlocked for editing');

    const mechanicHtml = renderStatusCard(ticket({ status: 'CLOSED', isUnlocked: true, can: { ...NONE, work: true } }));
    expect(mechanicHtml).not.toContain('Unlocked for editing');
    expect(mechanicHtml).not.toContain('Locked');
  });

  it('shows Locked only for someone who may unlock a locked finished ticket', () => {
    const adminHtml = renderStatusCard(ticket({ status: 'CLOSED', isUnlocked: false, can: ADMIN }));
    expect(adminHtml).toContain('>Locked<');
    expect(adminHtml).not.toContain('Unlocked for editing');

    const chiefHtml = renderStatusCard(ticket({ status: 'CLOSED', isUnlocked: false, can: CHIEF }));
    expect(chiefHtml).not.toContain('>Locked<');
    expect(chiefHtml).not.toContain('Unlocked for editing');
  });

  it('shows the unlocked banner and Lock ticket button in editable mode when onLock is given', () => {
    const html = renderStatusCard(ticket({ status: 'CLOSED', isUnlocked: true, can: ADMIN }), {
      readOnly: false,
      onLock: () => {},
    });
    expect(html).toContain('Unlocked for editing');
    expect(html).toContain('Unlocked for editing. Lock it again when you&#x27;re done; saving costs also locks it.');
    expect(html).toContain('>Lock ticket<');
  });

  it('shows Unlock ticket, not an editable view link, on a locked ticket in readonly mode', () => {
    const html = renderStatusCard(ticket({ id: 'rep-42', status: 'CLOSED', can: ADMIN }), { readOnly: true, onLock: undefined });
    expect(html).toContain('View only');
    expect(html).toContain('>Unlock ticket<');
    expect(html).not.toContain('Open editable view');
    expect(html).not.toContain('>Lock ticket<');
  });

  it('shows only View only in readonly mode to someone who cannot unlock', () => {
    const html = renderStatusCard(ticket({ status: 'CLOSED', can: CHIEF }), { readOnly: true });
    expect(html).toContain('View only');
    expect(html).not.toContain('Unlock ticket');
    expect(html).not.toContain('Open editable view');
  });
});
