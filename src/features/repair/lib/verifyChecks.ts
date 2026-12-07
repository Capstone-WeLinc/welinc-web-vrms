import type { VerifyChecks, VerifyFlag, VerifyIssueChecks } from '../../../types';

/** Spec 0039, AC-25: the one place a flag becomes words on the review panel. */
export function flagLabel(flag: VerifyFlag, issue?: VerifyIssueChecks): string {
  switch (flag) {
    case 'STEPS_NOT_TICKED':
      return issue ? `${issue.stepsUnticked} of ${issue.stepsTotal} steps not ticked` : 'Steps not ticked';
    case 'NO_FIX_NOTE':
      return 'No fix note';
    case 'NO_AFTER_PHOTO':
      return 'No After photo';
    case 'OVER_USUAL':
      return 'Over usual time';
    case 'UNDER_USUAL':
      return 'Under usual time';
    case 'TYPED_MORE':
      return 'Typed more than logged';
    case 'TYPED_LESS':
      return 'Typed less than logged';
    case 'NO_TIME_LOGGED':
      return 'No time logged';
    default:
      // A flag a newer server sends: shown neutrally, never a crash
      return 'Check this';
  }
}

/** "3 things to look at", "1 thing to look at", "Nothing to look at". */
export function checksHeading(count: number): { count: string | null; text: string } {
  if (count <= 0) return { count: null, text: 'Nothing to look at' };
  return { count: String(count), text: count === 1 ? 'thing to look at' : 'things to look at' };
}

/** The checks of one issue, or null when the server sent none for it. */
export function checksFor(checks: VerifyChecks | undefined, issueId: string): VerifyIssueChecks | null {
  return checks?.issues.find((i) => i.issueId === issueId) ?? null;
}
