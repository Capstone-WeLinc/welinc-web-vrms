import { describe, expect, it } from 'vitest';
import { detailText, groupContext, rowTime, targetPath, titleParts } from './notificationDisplay';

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

describe('rowTime', () => {
  // Dec 12, 10:50 in Manila
  const now = new Date('2026-12-12T02:50:00Z');

  it('shows the clock for today', () => {
    expect(rowTime('2026-12-12T02:42:00Z', now)).toBe('10:42');
  });

  it('says Yesterday, then the short date', () => {
    expect(rowTime('2026-12-11T09:00:00Z', now)).toBe('Yesterday');
    expect(rowTime('2026-12-09T01:00:00Z', now)).toBe('Dec 9');
    expect(rowTime('2025-12-09T01:00:00Z', now)).toBe('Dec 9, 2025');
  });

  it('counts Manila days, not the device zone', () => {
    // 23:30 on Dec 11 in UTC is 07:30 on Dec 12 in Manila
    expect(rowTime('2026-12-11T23:30:00Z', now)).toBe('07:30');
  });
});

describe('titleParts', () => {
  const ticket = { repairNumber: 'R-24-0187', plate: 'ncv 3390' };

  it('puts the plate where the ticket number was', () => {
    expect(titleParts('R-24-0187 closed', ticket)).toEqual({ before: '', plate: 'NCV 3390', after: ' closed' });
    expect(titleParts('Assigned to R-24-0187', ticket)).toEqual({ before: 'Assigned to ', plate: 'NCV 3390', after: '' });
  });

  it('uses a plate already in the title', () => {
    expect(titleParts('VMMS retired ncv 3390', ticket)).toEqual({ before: 'VMMS retired ', plate: 'NCV 3390', after: '' });
  });

  it('puts the plate in front when the title names neither', () => {
    expect(titleParts('Your clock stopped', ticket)).toEqual({ before: '', plate: 'NCV 3390', after: ': Your clock stopped' });
  });

  it('keeps the title of a group with no ticket', () => {
    expect(titleParts('Report subscription paused', null)).toEqual({ before: 'Report subscription paused', plate: null, after: '' });
  });
});

describe('detailText', () => {
  it('is the message, with the update count when there are several', () => {
    expect(detailText('Brake inspection', null, 1)).toBe('Brake inspection');
    expect(detailText('Brake inspection', null, 3)).toBe('Brake inspection, 3 updates');
  });

  it('says where a non ticket item lives', () => {
    expect(detailText('Weekly safety is ready', 'Reports', 1)).toBe('Reports: Weekly safety is ready');
  });
});
