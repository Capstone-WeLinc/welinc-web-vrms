import { describe, expect, it } from 'vitest';
import type { SummaryTile } from '@/lib/api/reportsApi';
import { captionText, splitFilters, splitTiles, tileText } from './reportView';

const tile = (id: string, label: string, type: SummaryTile['type'], value: number | null): SummaryTile => ({ id, label, type, value });

const completed = [
  tile('closed', 'Repairs closed', 'int', 42),
  tile('onTimePercent', 'On time', 'percent', 86),
  tile('late', 'Late', 'int', 6),
  tile('avgTurnaround', 'Average turnaround days', 'decimal', 1.6),
  tile('totalCost', 'Total cost', 'peso', 100000),
];

describe('splitTiles', () => {
  it('picks the headline and caption by id, whatever order the server sends', () => {
    const h = splitTiles('completed-repairs', completed)!;
    expect(h.head.id).toBe('onTimePercent');
    expect(h.caption.map((t) => t.id)).toEqual(['closed', 'late']);
    expect(h.details.map((t) => t.id)).toEqual(['avgTurnaround', 'totalCost']);
  });
  it('falls back to the first tile when the headline is hidden', () => {
    const h = splitTiles('repair-costs', [tile('tickets', 'Tickets closed', 'int', 12)])!;
    expect(h.head.id).toBe('tickets');
    expect(h.caption).toEqual([]);
  });
  it('is null with no tiles', () => {
    expect(splitTiles('repair-costs', [])).toBeNull();
  });
});

describe('text', () => {
  it('reads a percent as value plus label', () => {
    expect(tileText(completed[1])).toEqual({ figure: '86%', label: 'closed on time' });
  });
  it('words the closed count as "36 of 42" beside an on time headline', () => {
    expect(captionText('completed-repairs', completed[0], completed)).toBe('36 of 42');
    expect(captionText('completed-repairs', completed[2], completed)).toBe('6 late');
  });
});

describe('splitFilters', () => {
  it('shows the first five and folds the rest', () => {
    const r = splitFilters(['period', 'dateBy', 'garageId', 'status', 'priority', 'vehicleId', 'mechanicId', 'categoryId', 'sourcing', 'shopId', 'verifiedBy', 'dueResult']);
    expect(r.panel).toHaveLength(5);
    expect(r.panel[0]).toBe('period');
    expect(r.more.length).toBe(7);
  });
  it('has no More filters for a short list', () => {
    expect(splitFilters(['period', 'garageId', 'mechanicId']).more).toEqual([]);
  });
});
