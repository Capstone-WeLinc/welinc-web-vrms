import { describe, expect, it } from 'vitest';
import { DELIVERY_KIND_LABEL, deliveryDestination, deliveryFiltersFrom, lastErrorText, deliveryTitle, lastAnswer, deliveryResult, notReadyYet } from './deliveries';

// Spec 0029, AC-22: the Deliveries tab's URL filters and words.

describe('deliveries (AC-22)', () => {
  it('reads the filters from the URL, leaving out anything unknown', () => {
    expect(deliveryFiltersFrom(new URLSearchParams('status=FAILED&target=BMS&kind=nope'))).toEqual({
      status: 'FAILED',
      target: 'BMS',
      kind: undefined,
    });
  });

  it('shows the last error as code and name', () => {
    expect(lastErrorText({ lastStatusCode: 409, lastError: 'INVALID_REPAIR_EVENT' })).toBe('409 INVALID_REPAIR_EVENT');
    expect(lastErrorText({ lastStatusCode: null, lastError: 'TimeoutError' })).toBe('TimeoutError');
    expect(lastErrorText({ lastStatusCode: 503, lastError: null })).toBe('503');
    expect(lastErrorText({ lastStatusCode: null, lastError: null })).toBeNull();
  });

  it('labels REPEAT_REPAIR as Recurring issue on screen', () => {
    expect(DELIVERY_KIND_LABEL.REPEAT_REPAIR).toBe('Recurring issue');
  });
});

describe('notification email on the Deliveries tab (spec 0031, AC-25)', () => {
  it('filters by target Email and reads where each message went', () => {
    expect(deliveryFiltersFrom(new URLSearchParams('target=EMAIL&kind=NOTIFICATION_EMAIL'))).toEqual({
      status: undefined,
      target: 'EMAIL',
      kind: 'NOTIFICATION_EMAIL',
    });
    expect(deliveryDestination('EMAIL')).toBe('');
    expect(deliveryDestination('PUSH')).toBe('');
    expect(deliveryDestination('VMMS')).toBe('to VMMMS');
  });

  it('shows the SMTP code with the error', () => {
    expect(lastErrorText({ lastStatusCode: 550, lastError: 'EENVELOPE' })).toBe('550 EENVELOPE');
    expect(lastErrorText({ lastStatusCode: null, lastError: 'ETIMEDOUT' })).toBe('ETIMEDOUT');
  });
});

describe('last answer wording (spec 0045)', () => {
  const answer = (lastStatusCode: number | null, patch = {}) =>
    lastAnswer({ target: 'VMMS', status: 'FAILED', attempts: 1, lastStatusCode, ...patch });

  it('says what happened in words', () => {
    expect(answer(404)).toBe('VMMMS can’t receive this yet');
    expect(answer(403)).toBe('VMMMS didn’t let VRMS in');
    expect(answer(409)).toBe('VMMMS refused this change');
    expect(answer(503, { target: 'BMS' })).toBe('BMS is not answering');
    expect(answer(null)).toBe('VMMMS is not answering');
    expect(answer(550, { target: 'EMAIL' })).toBe('The email didn’t go out');
    expect(answer(500, { target: 'PUSH' })).toBe('The notification didn’t go out');
  });

  it('is empty when sent or not tried', () => {
    expect(answer(200, { status: 'SENT' })).toBe('');
    expect(answer(null, { status: 'PENDING', attempts: 0 })).toBe('');
  });

  it('names the message and where it went', () => {
    expect(deliveryTitle({ kind: 'REPAIR_EVENT', target: 'VMMS' })).toBe('Repair event to VMMMS');
    expect(deliveryTitle({ kind: 'NOTIFICATION_EMAIL', target: 'EMAIL' })).toBe('Notification email');
    // Two messages for one truck read apart
    const event = { kind: 'REPAIR_EVENT', target: 'VMMS' } as const;
    expect(deliveryTitle({ ...event, eventType: 'OPENED', repairStatus: 'OPEN' })).toBe('Repair event to VMMMS: Opened');
    expect(deliveryTitle({ ...event, eventType: 'STATUS_UPDATED', repairStatus: 'IN_PROGRESS' })).toBe('Repair event to VMMMS: In progress');
  });
});

describe('a register request VMMS cannot receive yet', () => {
  const row = { kind: 'REGISTER_REQUEST', status: 'FAILED', lastStatusCode: 404, waitingBehind: false } as const;

  it('reads as not ready, not as failed', () => {
    expect(deliveryResult(row)).toBe('Not ready yet');
  });

  it('keeps Failed for any other answer or message', () => {
    expect(notReadyYet({ ...row, lastStatusCode: 500 })).toBe(false);
    expect(deliveryResult({ ...row, kind: 'REPAIR_EVENT' })).toBe('Failed');
  });
});
