import { describe, expect, it } from 'vitest';
import { phoneCell, phoneSlots, type Column } from './types';

type Row = { name: string };
const col = (id: string, mobile?: Column<Row>['mobile'], extra: Partial<Column<Row>> = {}): Column<Row> => ({
  id,
  header: id,
  mobile,
  cell: (row) => `${id}:${row.name}`,
  ...extra,
});

describe('phone slots', () => {
  const columns = [col('title', 'title'), col('sub', 'subtitle'), col('badge', 'badge'), col('a'), col('meta', 'meta'), col('gone', 'hidden')];

  it('puts meta columns on the last line in rows', () => {
    const slots = phoneSlots(columns, 'rows');
    expect(slots.title?.id).toBe('title');
    expect(slots.subtitles.map((c) => c.id)).toEqual(['sub']);
    expect(slots.badges.map((c) => c.id)).toEqual(['badge']);
    expect(slots.fields.map((c) => c.id)).toEqual(['a']);
    expect(slots.meta.map((c) => c.id)).toEqual(['meta']);
  });

  it('reads meta as a field on cards', () => {
    const slots = phoneSlots(columns);
    expect(slots.fields.map((c) => c.id)).toEqual(['a', 'meta']);
    expect(slots.meta).toEqual([]);
  });

  it('uses the phone cell when a column has one', () => {
    expect(phoneCell(col('x'), { name: 'n' })).toBe('x:n');
    expect(phoneCell(col('x', 'field', { mobileCell: () => 'short' }), { name: 'n' })).toBe('short');
  });
});
