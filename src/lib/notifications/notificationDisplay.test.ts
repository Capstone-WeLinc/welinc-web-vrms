import { describe, expect, it } from 'vitest';
import { groupContext, targetPath } from './notificationDisplay';

describe('targetPath', () => {
  it('opens the ticket', () => {
    expect(targetPath({ type: 'REPAIR_TICKET', id: 't 1' })).toBe('/repairs/t%201');
  });

  it('opens the guide an unsafe flag was about', () => {
    expect(targetPath({ type: 'KNOWLEDGE_ENTRY', id: 'e-1' })).toBe('/knowledge-base/e-1');
  });

  it('does not navigate for an unknown type or no target', () => {
    expect(targetPath({ type: 'SOMETHING_NEW', id: 'x' })).toBeNull();
    expect(targetPath(null)).toBeNull();
  });
});

describe('groupContext', () => {
  it('names where a non ticket item lives', () => {
    expect(groupContext({ type: 'KNOWLEDGE_ENTRY', id: 'e' })).toBe('Knowledge base');
    expect(groupContext({ type: 'REFERRAL', id: 'r' })).toBe('Referrals');
    expect(groupContext({ type: 'REPORT', id: 's' })).toBe('Reports');
    expect(groupContext({ type: 'REPORT_SUBSCRIPTIONS', id: 's' })).toBe('Reports');
  });

  it('adds nothing for a ticket, an unknown type or no target', () => {
    expect(groupContext({ type: 'REPAIR_TICKET', id: 't' })).toBeNull();
    expect(groupContext({ type: 'SOMETHING_NEW', id: 'x' })).toBeNull();
    expect(groupContext(null)).toBeNull();
  });
});
