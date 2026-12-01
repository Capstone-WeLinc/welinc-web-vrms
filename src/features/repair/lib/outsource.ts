import { z } from 'zod';
import type { SendToShopBody } from '../../../lib/api/outsourceApi';
import { localToIso } from './dueDateEdit';

// Spec 0038, 0002 AC-15: the Send to outside shop dialog's rules. The server checks the same
// ranges against its own clock and wins; these catch the obvious mistakes before a send.

const DAY_MS = 24 * 60 * 60 * 1000;
/** A clock a little ahead of the server's is not "in the future" (the server allows 2 minutes). */
const SKEW_MS = 60 * 1000;

export const REASON_NOTE_MAX = 500;
export const WORK_MIN = 10;
export const WORK_MAX = 2000;
export const MAX_SENT_BACK_DAYS = 7;
export const MAX_EXPECTED_DAYS = 90;
export const AMOUNT_MAX = 10_000_000;

/** `now` is passed in so the rule is testable; the dialog passes the time it opened. */
export function sendToShopSchema(now: number) {
  return z
    .object({
      vmmsProviderId: z.string().min(1, 'Pick the shop.'),
      reasonId: z.string().min(1, 'Pick a reason.'),
      reasonNote: z.string().trim().max(REASON_NOTE_MAX, `Keep the note to ${REASON_NOTE_MAX} characters.`),
      workRequested: z
        .string()
        .trim()
        .min(WORK_MIN, `Describe the work in ${WORK_MIN} to ${WORK_MAX} characters.`)
        .max(WORK_MAX, `Describe the work in ${WORK_MIN} to ${WORK_MAX} characters.`),
      sentAt: z.string(),
      expectedAt: z.string(),
      authorizedAmount: z.string().trim(),
    })
    .superRefine((values, ctx) => {
      const sent = new Date(values.sentAt).getTime();
      const expected = new Date(values.expectedAt).getTime();
      if (!values.sentAt || Number.isNaN(sent)) {
        ctx.addIssue({ code: 'custom', path: ['sentAt'], message: 'Enter a date and time.' });
      } else if (sent > now + SKEW_MS) {
        ctx.addIssue({ code: 'custom', path: ['sentAt'], message: 'The send date can’t be in the future.' });
      } else if (sent < now - MAX_SENT_BACK_DAYS * DAY_MS) {
        ctx.addIssue({ code: 'custom', path: ['sentAt'], message: `The send date can be at most ${MAX_SENT_BACK_DAYS} days back.` });
      }
      if (!values.expectedAt || Number.isNaN(expected)) {
        ctx.addIssue({ code: 'custom', path: ['expectedAt'], message: 'Enter the date the shop promised.' });
      } else if (!Number.isNaN(sent)) {
        if (expected <= sent) {
          ctx.addIssue({ code: 'custom', path: ['expectedAt'], message: 'The expected return must be after the send date.' });
        } else if (expected > sent + MAX_EXPECTED_DAYS * DAY_MS) {
          ctx.addIssue({
            code: 'custom',
            path: ['expectedAt'],
            message: `The expected return can be at most ${MAX_EXPECTED_DAYS} days after the send date.`,
          });
        }
      }
      if (values.authorizedAmount !== '') {
        const amount = Number(values.authorizedAmount.replace(/,/g, ''));
        if (!Number.isFinite(amount) || amount <= 0 || amount > AMOUNT_MAX) {
          ctx.addIssue({ code: 'custom', path: ['authorizedAmount'], message: 'Enter an amount above 0 and at most 10,000,000.' });
        } else if (Math.round(amount * 100) !== amount * 100) {
          ctx.addIssue({ code: 'custom', path: ['authorizedAmount'], message: 'Use at most two decimals.' });
        }
      }
    });
}
export type SendToShopValues = z.infer<ReturnType<typeof sendToShopSchema>>;

/** The request body: blank optional fields left out, dates as ISO, the amount as a number. */
export function sendToShopBody(values: SendToShopValues, lastUpdatedAt: string): SendToShopBody {
  const note = values.reasonNote.trim();
  const amount = values.authorizedAmount.trim();
  return {
    vmmsProviderId: values.vmmsProviderId,
    reasonId: values.reasonId,
    reasonNote: note || undefined,
    workRequested: values.workRequested.trim(),
    sentAt: localToIso(values.sentAt),
    expectedAt: localToIso(values.expectedAt),
    authorizedAmount: amount ? Number(amount.replace(/,/g, '')) : undefined,
    lastUpdatedAt,
  };
}

/** 0002 AC-22: "3 days late" once the expected return has passed on a job still at the shop, else null. */
export function lateText(job: { state: string; expectedAt: string }, now: number): string | null {
  if (job.state !== 'AT_SHOP') return null;
  const late = now - new Date(job.expectedAt).getTime();
  if (!(late > 0)) return null;
  const days = Math.floor(late / DAY_MS);
  if (days < 1) return 'Late today';
  return days === 1 ? '1 day late' : `${days} days late`;
}

/** 0002 AC-15: "N in house mechanics are free right now". */
export function freeMechanicsText(count: number): string {
  if (count === 0) return 'No in house mechanic is free right now.';
  return count === 1 ? '1 in house mechanic is free right now.' : `${count} in house mechanics are free right now.`;
}
