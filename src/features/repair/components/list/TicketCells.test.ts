import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ticket } from '../../../../test/ticketFixture';
import { ticketColumns } from '../../lib/ticketColumns';
import { DueCell, IssueCell, MechanicCell, MechanicNameCell, PriorityCell, QuoteCell, SentByCell } from './TicketCells';

const html = (node: ReactElement) => renderToStaticMarkup(createElement(TooltipProvider, null, node));
const mechanic = (name: string, i: number) => ({ id: `m${i}`, name });

describe('Mechanic cell', () => {
  it('shows one mechanic as initials and the name', () => {
    const out = html(createElement(MechanicCell, { ticket: ticket({ mechanics: [mechanic('Juan dela Cruz', 1)] }) }));
    expect(out).toContain('>JC<');
    expect(out).toContain('Juan dela Cruz');
  });

  it('shows at most 2 initials then "+N", with every name for screen readers', () => {
    const names = ['Ana Reyes', 'Ben Santos', 'Carl Lim', 'Dina Cruz'];
    const out = html(createElement(MechanicCell, { ticket: ticket({ mechanics: names.map(mechanic) }) }));
    expect(out).toContain('>AR<');
    expect(out).toContain('>BS<');
    expect(out).not.toContain('>CL<');
    expect(out).toContain('+2');
    expect(out).toContain('Ana Reyes, Ben Santos, Carl Lim, Dina Cruz');
  });

  it('says Unassigned with nobody on it', () => {
    expect(html(createElement(MechanicCell, { ticket: ticket({ mechanics: [] }) }))).toContain('Unassigned');
  });
});

// covers: list board r2, rows B
describe('Issue cell', () => {
  it('names the root cause on one line and keeps the full text', () => {
    const out = html(createElement(IssueCell, { ticket: ticket({ issueDescription: '[Clutch] Clutch disc worn: slips on climbs, [Brakes] Pads worn: 2 mm' }) }));
    expect(out).toMatch(/truncate[^>]*>Clutch disc worn</);
    expect(out).toContain('+1 more');
    expect(out).not.toContain('slips on climbs');
  });

  it('marks a changed ticket with a dot that says so, and none otherwise', () => {
    const changed = html(createElement(IssueCell, { ticket: ticket({ changedSinceSeen: true }) }));
    expect(changed).toContain('bg-primary');
    expect(changed).toContain('Changed since you last opened it.');
    expect(html(createElement(IssueCell, { ticket: ticket() }))).not.toContain('bg-primary');
  });

  it('writes the flags as text, the bad ones red', () => {
    const out = html(createElement(IssueCell, { ticket: ticket({ transferPending: true, isRepeatRepair: true, fromVmmsWorkOrder: 'WO-9' }) }));
    expect(out).toContain('Transfer requested');
    expect(out).toMatch(/text-destructive[^>]*>Came back</);
    expect(out).toContain('>From VMMMS<');
    expect(out).toContain('From VMMMS work order WO-9');
  });
});

describe('Priority cell', () => {
  const priority = (value: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW') => html(createElement(PriorityCell, { ticket: { priority: value } }));

  it('is a pill only for Critical; High is bold, the rest grey, with no tint', () => {
    expect(priority('CRITICAL')).toContain('bg-destructive');
    expect(priority('HIGH')).toContain('font-semibold text-foreground');
    for (const value of ['HIGH', 'MEDIUM', 'LOW'] as const) expect(priority(value)).not.toContain('bg-');
    expect(priority('MEDIUM')).toContain('text-muted-foreground');
  });
});

describe('Mechanic name cell', () => {
  it('shows the first name and how many more, every name for screen readers', () => {
    const out = html(createElement(MechanicNameCell, { ticket: ticket({ mechanics: ['Ana Reyes', 'Ben Santos', 'Carl Lim'].map(mechanic) }) }));
    expect(out).toContain('>Ana Reyes<');
    expect(out).toContain('+2');
    expect(out).toContain(', Ben Santos, Carl Lim');
  });

  it('says Unassigned, or the staffing problem when there is one', () => {
    expect(html(createElement(MechanicNameCell, { ticket: ticket({ status: 'OPEN', mechanics: [] }) }))).toContain('Unassigned');
    const stuck = html(createElement(MechanicNameCell, { ticket: ticket({ status: 'IN_PROGRESS', mechanics: [], mechanicCount: 0 }) }));
    expect(stuck).toContain('No mechanic');
    expect(stuck).toContain('text-warning');
  });
});

describe('Due cell', () => {
  const now = Date.parse('2026-12-04T00:00:00.000Z');

  it('says late and soon in words with an icon', () => {
    const late = html(createElement(DueCell, { ticket: ticket({ dueAt: '2026-12-03T04:00:00.000Z' }), now }));
    expect(late).toContain('20 h overdue');
    expect(late).toContain('aria-label="Late"');
    const soon = html(createElement(DueCell, { ticket: ticket({ dueAt: '2026-12-04T09:00:00.000Z', dueSoonAt: '2026-12-03T09:00:00.000Z' }), now }));
    expect(soon).toContain('Due in 9 h');
    expect(soon).toContain('aria-label="Due soon"');
  });
});

describe('ticket columns', () => {
  const ids = (view: Parameters<typeof ticketColumns>[0]['view'], seesAll = true) =>
    ticketColumns({ view, now: 0, seesAll, showGarage: false }).map((c) => c.id);

  it('runs Issue, Priority, Truck, Mechanic, Status, Due, with no ID and no In for', () => {
    expect(ids('open')).toEqual(['issue', 'priority', 'truck', 'mechanic', 'status', 'due']);
    expect(ids('active', false)).toEqual(['issue', 'priority', 'truck', 'status', 'due']);
  });

  it('never puts Priority beside Status, and keeps Status right before Due', () => {
    for (const view of ['open', 'mine', 'atShop', 'active'] as const) {
      const list = ids(view);
      expect(Math.abs(list.indexOf('priority') - list.indexOf('status'))).toBeGreaterThan(1);
      expect(list.indexOf('due') - list.indexOf('status')).toBe(1);
    }
    const withGarage = ticketColumns({ view: 'open', now: 0, seesAll: true, showGarage: true }).map((c) => c.id);
    expect(withGarage.slice(-3)).toEqual(['garage', 'status', 'due']);
  });

  it('keeps each view its own columns, and swaps Due for Back by on hold', () => {
    expect(ids('onhold')).toEqual(['issue', 'priority', 'truck', 'mechanic', 'holdReason', 'backBy']);
    expect(ids('signoff')).toContain('waitingSince');
    expect(ids('atShop')).toContain('shop');
  });

  it('makes Due and Priority sortable', () => {
    const columns = ticketColumns({ view: 'open', now: 0, seesAll: true, showGarage: true });
    expect(columns.filter((c) => c.sortable).map((c) => c.id)).toEqual(['priority', 'due']);
    expect(columns.map((c) => c.id)).toContain('garage');
  });
});

describe('Sent by and Quote cells', () => {
  const column = (view: 'signoff' | 'atShop', id: string, seesCosts = true) =>
    ticketColumns({ view, now: 0, seesAll: true, showGarage: false, seesCosts }).find((c) => c.id === id);

  it('shows who sent it for sign off, and a dash when null', () => {
    const sent = ticket({ status: 'FOR_VERIFICATION', sentForSignOffByName: 'Ana Reyes' });
    expect(html(createElement(SentByCell, { ticket: sent }))).toContain('Ana Reyes');
    for (const name of [null, undefined, '  ']) {
      const none = ticket({ status: 'FOR_VERIFICATION', sentForSignOffByName: name });
      expect(html(createElement(SentByCell, { ticket: none }))).toContain('—');
    }
  });

  it('shows the quote in pesos, and a dash when null', () => {
    const quoted = ticket({ outsideQuote: 12500 });
    expect(html(createElement(QuoteCell, { ticket: quoted }))).toContain('₱12,500');
    for (const amount of [null, undefined, Number.NaN]) {
      const none = ticket({ outsideQuote: amount });
      expect(html(createElement(QuoteCell, { ticket: none }))).toContain('—');
    }
  });

  it('keeps the Quote column off without the costs permission', () => {
    expect(column('atShop', 'quote', false)).toBeUndefined();
    expect(column('atShop', 'shop', false)).toBeDefined();
  });
});
