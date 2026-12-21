import { describe, expect, it } from 'vitest';
import {
  approvalPreviewText,
  approvalRuleFor,
  canBringBack,
  closeShopJobBody,
  closeShopJobSchema,
  freeMechanicsText,
  lateText,
  overAuthorizedText,
  shopDaysText,
  sendToShopBody,
  sendToShopSchema,
  type SendToShopValues,
  shopOptions,
} from './outsource';
import { toManilaInput } from './timeCorrections';

// Spec 0038, 0002 AC-15 and AC-22: the send dialog's rules and the panel's texts.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.parse('2026-12-03T02:00:00.000Z');
const local = (offsetMs: number) => toManilaInput(new Date(now + offsetMs).toISOString());

const valid: SendToShopValues = {
  vmmsProviderId: 'shop-1',
  reasonId: 'reason-1',
  reasonNote: '',
  workRequested: 'Issue 1: Gearbox grinds in third',
  sentAt: local(0),
  expectedAt: local(3 * DAY),
  authorizedAmount: '',
};

const problems = (values: Partial<SendToShopValues>) => {
  const result = sendToShopSchema(now).safeParse({ ...valid, ...values });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('sendToShopSchema', () => {
  it('accepts a complete send', () => {
    expect(problems({})).toEqual({});
  });

  it('needs a shop, a reason and 10 characters of work', () => {
    expect(Object.keys(problems({ vmmsProviderId: '', reasonId: '', workRequested: 'Fix it' })).sort()).toEqual([
      'reasonId',
      'vmmsProviderId',
      'workRequested',
    ]);
  });

  it('refuses a send date in the future or over 7 days back', () => {
    expect(problems({ sentAt: local(HOUR) }).sentAt).toMatch(/future/);
    expect(problems({ sentAt: local(-8 * DAY), expectedAt: local(DAY) }).sentAt).toMatch(/7 days back/);
  });

  it('needs the return after the send and at most 90 days out', () => {
    expect(problems({ expectedAt: local(-HOUR) }).expectedAt).toMatch(/after the send/);
    expect(problems({ expectedAt: local(91 * DAY) }).expectedAt).toMatch(/90 days/);
    expect(problems({ expectedAt: '' }).expectedAt).toBeDefined();
  });

  it('takes an amount above 0, at most 10,000,000, with two decimals', () => {
    expect(problems({ authorizedAmount: '20,000.50' })).toEqual({});
    expect(problems({ authorizedAmount: '0' }).authorizedAmount).toBeDefined();
    expect(problems({ authorizedAmount: '10000001' }).authorizedAmount).toBeDefined();
    expect(problems({ authorizedAmount: '12.345' }).authorizedAmount).toMatch(/two decimals/);
  });
});

describe('sendToShopBody', () => {
  it('leaves blank optional fields out and sends the amount as a number', () => {
    const body = sendToShopBody({ ...valid, reasonNote: '  ', authorizedAmount: '20,000' }, 'v1');
    expect(body.reasonNote).toBeUndefined();
    expect(body.authorizedAmount).toBe(20000);
    expect(body.lastUpdatedAt).toBe('v1');
    expect(body.expectedAt).toBe(new Date(now + 3 * DAY).toISOString());
  });
});

describe('lateText', () => {
  const job = (expectedOffset: number, state = 'AT_SHOP') => ({ state, expectedAt: new Date(now + expectedOffset).toISOString() });

  it('says nothing before the return date or once the truck is back', () => {
    expect(lateText(job(DAY), now)).toBeNull();
    expect(lateText(job(-3 * DAY, 'AWAITING_APPROVAL'), now)).toBeNull();
  });

  it('counts whole days late', () => {
    expect(lateText(job(-HOUR), now)).toBe('Late today');
    expect(lateText(job(-DAY - HOUR), now)).toBe('1 day late');
    expect(lateText(job(-3 * DAY), now)).toBe('3 days late');
  });
});

describe('freeMechanicsText', () => {
  it('reads plainly for 0, 1 and many', () => {
    expect(freeMechanicsText(0)).toBe('No in house mechanic is free right now.');
    expect(freeMechanicsText(1)).toBe('1 in house mechanic is free right now.');
    expect(freeMechanicsText(4)).toBe('4 in house mechanics are free right now.');
  });
});

describe('approvalRuleFor (0004 AC-41, the same rule as the server)', () => {
  const policy = { threshold: 20000, overAuthorizedPercent: 10 };

  it('follows the threshold and the share over the authorized amount', () => {
    expect(approvalRuleFor(20000, null, policy)).toBe('THRESHOLD');
    expect(approvalRuleFor(19999.99, null, policy)).toBeNull();
    expect(approvalRuleFor(11500, 10000, policy)).toBe('OVER_AUTHORIZED');
    expect(approvalRuleFor(11000, 10000, policy)).toBeNull();
    expect(approvalRuleFor(30000, 20000, policy)).toBe('BOTH');
  });

  it('says why in the preview (0003 AC-34)', () => {
    expect(approvalPreviewText(null, policy, null)).toBeNull();
    expect(approvalPreviewText('THRESHOLD', policy, null)).toBe('Needs approval: ₱20,000.00 or more.');
    expect(approvalPreviewText('OVER_AUTHORIZED', policy, 10000)).toBe('Needs approval: more than 10% over the authorized ₱10,000.00.');
  });
});

describe('closeShopJobSchema (0003 AC-32, AC-40)', () => {
  const sentAt = new Date(now - 2 * DAY).toISOString();
  const check = (values: Record<string, string>) => {
    const result = closeShopJobSchema(now, sentAt).safeParse({ finalCost: '8,000', returnedAt: local(-HOUR), inspectionNote: '', ...values });
    return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
  };

  it('accepts a cost and a return between the send and now', () => {
    expect(check({})).toEqual({});
  });

  it('needs a cost above 0 and a return not before the send nor in the future', () => {
    expect(check({ finalCost: '' }).finalCost).toBe('Enter the final cost from the receipt.');
    expect(check({ returnedAt: local(-3 * DAY) }).returnedAt).toBe('The truck can’t return before it was sent.');
    expect(check({ returnedAt: local(DAY) }).returnedAt).toMatch(/future/);
  });

  it('sends the receipts, the cost as a number and a trimmed note', () => {
    const body = closeShopJobBody({ finalCost: '8,000.50', returnedAt: local(-HOUR), inspectionNote: ' ok ' }, ['r1'], 'v2');
    expect(body).toMatchObject({ receiptIds: ['r1'], finalCost: 8000.5, inspectionNote: 'ok', lastUpdatedAt: 'v2' });
  });
});

describe('the approval panel texts (0004 AC-42)', () => {
  it('compares days at the shop with days promised', () => {
    const sentAt = '2026-12-01T00:00:00Z';
    expect(shopDaysText({ sentAt, expectedAt: '2026-12-04T00:00:00Z', returnedAt: '2026-12-05T00:00:00Z' })).toBe('4 days at the shop, 3 promised');
    expect(shopDaysText({ sentAt, expectedAt: '2026-12-04T00:00:00Z', returnedAt: null })).toBeNull();
  });

  it('says how far the cost is from the authorized amount', () => {
    expect(overAuthorizedText(11500, 10000)).toBe('₱1,500.00 over the authorized amount (15%)');
    expect(overAuthorizedText(9000, 10000)).toBe('₱1,000.00 under the authorized amount');
    expect(overAuthorizedText(9000, null)).toBeNull();
  });
});

describe('canBringBack (0002 AC-29, 0038 AC-7)', () => {
  const t = (bringBack: boolean, state: string | null) =>
    ({ can: { bringBack }, outsourceJob: state ? { state } : null }) as never;

  it('offers it at the shop, or with no open job, never while it waits for approval', () => {
    expect(canBringBack(t(true, 'AT_SHOP'))).toBe(true);
    expect(canBringBack(t(true, null))).toBe(true);
    expect(canBringBack(t(true, 'AWAITING_APPROVAL'))).toBe(false);
    expect(canBringBack(t(false, 'AT_SHOP'))).toBe(false);
  });
});

describe('shopOptions (spec 0040, AC-2)', () => {
  const shop = (id: string, near?: boolean) => ({ id, name: id, contactPerson: null, phone: null, address: null, near });

  it('lists the near shops first and keeps the rest', () => {
    const rows = shopOptions({ garageName: 'Pulilan', shops: [shop('a', false), shop('b', true)] });
    expect(rows.map((r) => [r.value, r.group])).toEqual([
      ['b', 'Near Pulilan'],
      ['a', 'Other shops'],
    ]);
  });

  it('is one plain list with none near, or from an older backend', () => {
    const rows = shopOptions({ shops: [shop('a'), shop('b')] });
    expect(rows.map((r) => [r.value, r.group])).toEqual([
      ['a', undefined],
      ['b', undefined],
    ]);
  });
});
