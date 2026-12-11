import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ticket } from '../../../../test/ticketFixture';
import { ticketColumns } from '../../lib/ticketColumns';
import { FlagPills, InForCell, MechanicCell, QuoteCell, SentByCell } from './TicketCells';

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

describe('Flag pills', () => {
  it('shows 2 pills and "+N"', () => {
    const t = ticket({ truckRemoved: true, transferPending: true, changedSinceSeen: true, fromVmmsWorkOrder: 'WO-9' });
    const out = html(createElement(FlagPills, { ticket: t }));
    expect(out).toContain('Truck removed in VMMS');
    expect(out).toContain('Transfer requested');
    expect(out).not.toContain('>Changed<');
    expect(out).toContain('+2');
  });

  it('renders nothing without flags', () => {
    expect(html(createElement(FlagPills, { ticket: ticket() }))).toBe('');
  });
});

describe('In for cell', () => {
  const now = Date.parse('2026-12-04T00:00:00.000Z');

  it('turns red once the ticket is late', () => {
    const late = ticket({ createdAt: '2026-12-01T00:00:00.000Z', dueAt: '2026-12-02T00:00:00.000Z' });
    const out = html(createElement(InForCell, { ticket: late, now }));
    expect(out).toContain('3 d');
    expect(out).toContain('text-destructive');
    expect(out).toContain(', late');
  });

  it('stays plain before the due date', () => {
    const fine = ticket({ createdAt: '2026-12-01T00:00:00.000Z', dueAt: '2026-12-09T00:00:00.000Z' });
    expect(html(createElement(InForCell, { ticket: fine, now }))).not.toContain('text-destructive');
  });
});

describe('ticket columns', () => {
  const ids = (view: Parameters<typeof ticketColumns>[0]['view'], seesAll = true) =>
    ticketColumns({ view, now: 0, seesAll, showGarage: false }).map((c) => c.id);

  it('keeps the same columns per view, and swaps Due for Back by on hold', () => {
    expect(ids('open')).toEqual(['truck', 'issue', 'priority', 'status', 'mechanic', 'due', 'opened', 'id']);
    expect(ids('onhold')).toEqual(['truck', 'issue', 'priority', 'status', 'mechanic', 'holdReason', 'backBy', 'opened', 'id']);
    expect(ids('signoff')).toContain('waitingSince');
    expect(ids('atShop')).toContain('shop');
    expect(ids('active', false)).not.toContain('mechanic');
  });

  it('makes In for, Due and Priority sortable, and the ID a phone only last line', () => {
    const columns = ticketColumns({ view: 'open', now: 0, seesAll: true, showGarage: true });
    expect(columns.filter((c) => c.sortable).map((c) => c.id)).toEqual(['priority', 'due', 'opened']);
    expect(columns.find((c) => c.id === 'id')).toMatchObject({ mobile: 'meta', desktop: 'hidden' });
  });
});

describe('Sent by and Quote cells', () => {
  const column = (view: 'signoff' | 'atShop', id: string, seesCosts = true) =>
    ticketColumns({ view, now: 0, seesAll: true, showGarage: false, seesCosts }).find((c) => c.id === id);

  it('shows who sent it for sign off, and a dash or nothing when null', () => {
    const sent = ticket({ status: 'FOR_VERIFICATION', sentForSignOffByName: 'Ana Reyes' });
    expect(html(createElement(SentByCell, { ticket: sent }))).toContain('Ana Reyes');
    expect(html(column('signoff', 'sentBy')!.mobileCell!(sent) as ReactElement)).toContain('Sent by Ana Reyes');
    for (const name of [null, undefined, '  ']) {
      const none = ticket({ status: 'FOR_VERIFICATION', sentForSignOffByName: name });
      expect(html(createElement(SentByCell, { ticket: none }))).toContain('—');
      expect(column('signoff', 'sentBy')!.mobileCell!(none)).toBeNull();
    }
  });

  it('shows the quote in pesos, and a dash or nothing when null', () => {
    const quoted = ticket({ outsideQuote: 12500 });
    expect(html(createElement(QuoteCell, { ticket: quoted }))).toContain('₱12,500');
    expect(html(column('atShop', 'quote')!.mobileCell!(quoted) as ReactElement)).toContain('Quote ₱12,500');
    for (const amount of [null, undefined, Number.NaN]) {
      const none = ticket({ outsideQuote: amount });
      expect(html(createElement(QuoteCell, { ticket: none }))).toContain('—');
      expect(column('atShop', 'quote')!.mobileCell!(none)).toBeNull();
    }
  });

  it('keeps the Quote column off without the costs permission', () => {
    expect(column('atShop', 'quote', false)).toBeUndefined();
    expect(column('atShop', 'shop', false)).toBeDefined();
  });
});
