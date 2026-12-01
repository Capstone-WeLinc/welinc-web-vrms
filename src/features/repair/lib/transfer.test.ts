import { describe, expect, it } from 'vitest';
import { isOtherReason, needsReplacement, transferCandidates, transferNoteProblem } from './transfer';

const m = (id: string) => ({ id, name: id, isAvailable: true, openCount: 0, busy: false });

describe('transfer rules (spec 0034)', () => {
  it('AC-2: needs a note only with Other, and at most 500 characters', () => {
    expect(isOtherReason(' other ')).toBe(true);
    expect(transferNoteProblem('Other', '  ')).not.toBeNull();
    expect(transferNoteProblem('Too much work', '')).toBeNull();
    expect(transferNoteProblem('Too much work', 'x'.repeat(501))).not.toBeNull();
  });

  it('AC-5: leaves out everyone on the ticket, and needs a replacement only when the requester is alone', () => {
    expect(transferCandidates([m('a'), m('b'), m('c')], ['a', 'c']).map((x) => x.id)).toEqual(['b']);
    expect(needsReplacement(1)).toBe(true);
    expect(needsReplacement(2)).toBe(false);
  });
});
