import { describe, expect, it } from 'vitest';
import { notificationKind } from './notificationKind';

const tone = (type: string, severity: 'INFO' | 'WARNING' | 'CRITICAL' = 'INFO') => notificationKind({ type, severity }).tone;

describe('notificationKind', () => {
  it('tints by what the item means', () => {
    expect(tone('ticket.assigned')).toBe('act');
    expect(tone('ticket.sent_back', 'WARNING')).toBe('warning');
    expect(tone('ticket.verified')).toBe('success');
    expect(tone('report.ready')).toBe('neutral');
  });

  it('is always red when critical', () => {
    expect(tone('ticket.overdue', 'CRITICAL')).toBe('danger');
    expect(tone('ticket.priority_changed', 'CRITICAL')).toBe('danger');
  });

  it('reads the retirement answer from its severity', () => {
    expect(tone('retirement.decided', 'WARNING')).toBe('warning');
    expect(tone('retirement.decided')).toBe('success');
  });

  it('falls back on severity for a type it does not know', () => {
    expect(tone('something.new')).toBe('neutral');
    expect(tone('something.new', 'WARNING')).toBe('warning');
  });
});
