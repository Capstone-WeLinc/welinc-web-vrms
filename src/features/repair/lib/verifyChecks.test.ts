import { describe, expect, it } from 'vitest';
import { checksFor, checksHeading, flagLabel } from './verifyChecks';

const issue = { issueId: 'a', flags: ['STEPS_NOT_TICKED' as const], stepsTotal: 7, stepsUnticked: 1, firstUntickedStep: 'Road test', hasFixNote: true };

describe('verify checks wording', () => {
  it('counts unticked steps from the issue', () => {
    expect(flagLabel('STEPS_NOT_TICKED', issue)).toBe('1 of 7 steps not ticked');
  });
  it('words the heading', () => {
    expect(checksHeading(0)).toEqual({ count: null, text: 'Nothing to look at' });
    expect(checksHeading(1).text).toBe('thing to look at');
    expect(checksHeading(3)).toEqual({ count: '3', text: 'things to look at' });
  });
  it('finds an issue by id', () => {
    expect(checksFor({ count: 1, flags: [], afterPhotoCount: 1, issues: [issue] }, 'a')).toBe(issue);
    expect(checksFor(undefined, 'a')).toBeNull();
  });
});
