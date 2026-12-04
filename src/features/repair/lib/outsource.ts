import { z } from 'zod';
import type { CloseShopJobBody, OutsourceContext, SendToShopBody } from '../../../lib/api/outsourceApi';
import { formatPesoExact } from '../../../lib/utils/format';
import type { ApprovalRule, OutsourceApprovalPolicy, RepairTicket } from '../../../types';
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

// ── Close (0003 AC-32 to AC-34) ─────────────────────────────────────────────

export const INSPECTION_NOTE_MAX = 500;

/** Spec 0038, 0004 AC-41: mirrors the backend's approvalRuleFor (outsource-rules.ts), in cents. */
export function approvalRuleFor(finalCost: number, authorizedAmount: number | null, policy: OutsourceApprovalPolicy): ApprovalRule | null {
  const cents = Math.round(finalCost * 100);
  const threshold = cents >= Math.round(policy.threshold * 100);
  const over = authorizedAmount != null && cents * 100 > Math.round(authorizedAmount * 100) * (100 + policy.overAuthorizedPercent);
  if (threshold && over) return 'BOTH';
  if (threshold) return 'THRESHOLD';
  if (over) return 'OVER_AUTHORIZED';
  return null;
}

/** 0003 AC-34: why a close needs approval, in the dialog's words; null when it closes straight away. */
export function approvalPreviewText(rule: ApprovalRule | null, policy: OutsourceApprovalPolicy, authorizedAmount: number | null): string | null {
  if (!rule) return null;
  const threshold = `${formatPesoExact(policy.threshold)} or more`;
  const over = authorizedAmount != null ? `more than ${policy.overAuthorizedPercent}% over the authorized ${formatPesoExact(authorizedAmount)}` : '';
  if (rule === 'THRESHOLD') return `Needs approval: ${threshold}.`;
  if (rule === 'OVER_AUTHORIZED') return `Needs approval: ${over}.`;
  return `Needs approval: ${threshold}, and ${over}.`;
}

/** A typed peso amount ("20,000.50") as a number, or NaN. */
export function parsePeso(text: string): number {
  const clean = text.trim().replace(/,/g, '');
  return clean === '' ? Number.NaN : Number(clean);
}

export function closeShopJobSchema(now: number, sentAt: string) {
  return z
    .object({
      finalCost: z.string().trim(),
      returnedAt: z.string(),
      inspectionNote: z.string().trim().max(INSPECTION_NOTE_MAX, `Keep the note to ${INSPECTION_NOTE_MAX} characters.`),
    })
    .superRefine((values, ctx) => {
      const cost = parsePeso(values.finalCost);
      if (!Number.isFinite(cost) || cost <= 0 || cost > AMOUNT_MAX) {
        ctx.addIssue({ code: 'custom', path: ['finalCost'], message: 'Enter the final cost from the receipt.' });
      } else if (Math.round(cost * 100) !== cost * 100) {
        ctx.addIssue({ code: 'custom', path: ['finalCost'], message: 'Use at most two decimals.' });
      }
      const returned = new Date(values.returnedAt).getTime();
      if (!values.returnedAt || Number.isNaN(returned)) {
        ctx.addIssue({ code: 'custom', path: ['returnedAt'], message: 'Enter when the truck came back.' });
      } else if (returned < new Date(sentAt).getTime()) {
        ctx.addIssue({ code: 'custom', path: ['returnedAt'], message: 'The truck can’t return before it was sent.' });
      } else if (returned > now + SKEW_MS) {
        ctx.addIssue({ code: 'custom', path: ['returnedAt'], message: 'The return date can’t be in the future.' });
      }
    });
}
export type CloseShopJobValues = z.infer<ReturnType<typeof closeShopJobSchema>>;

export function closeShopJobBody(values: CloseShopJobValues, receiptIds: string[], lastUpdatedAt: string): CloseShopJobBody {
  const note = values.inspectionNote.trim();
  return {
    receiptIds,
    finalCost: parsePeso(values.finalCost),
    returnedAt: localToIso(values.returnedAt),
    inspectionNote: note || undefined,
    lastUpdatedAt,
  };
}

// ── Approval (0004 AC-42) ───────────────────────────────────────────────────

/** "4 days at the shop, 3 promised": whole days, at least 1 once any time passed. */
export function shopDaysText(job: { sentAt: string; expectedAt: string; returnedAt: string | null }): string | null {
  if (!job.returnedAt) return null;
  const days = (from: string, to: string) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS));
  const took = days(job.sentAt, job.returnedAt);
  const promised = days(job.sentAt, job.expectedAt);
  return `${took === 1 ? '1 day' : `${took} days`} at the shop, ${promised} promised`;
}

/** "₱1,500.00 over the authorized amount (15%)", or null without an amount or a cost. */
export function overAuthorizedText(finalCost: number | null, authorizedAmount: number | null): string | null {
  if (finalCost == null || authorizedAmount == null || authorizedAmount <= 0) return null;
  const diff = Math.round((finalCost - authorizedAmount) * 100) / 100;
  const pct = Math.round((Math.abs(diff) / authorizedAmount) * 100);
  if (diff === 0) return 'Exactly the authorized amount';
  return diff > 0
    ? `${formatPesoExact(diff)} over the authorized amount (${pct}%)`
    : `${formatPesoExact(-diff)} under the authorized amount`;
}

export const APPROVAL_RULE_TEXT: Record<ApprovalRule, string> = {
  THRESHOLD: 'The cost reached the approval amount.',
  OVER_AUTHORIZED: 'The cost went over the authorized amount by more than allowed.',
  BOTH: 'The cost reached the approval amount and went over the authorized amount.',
};

export const RETURN_REASON_MIN = 5;

/** 0002 AC-29 and 0038 AC-7: Bring back in house while the truck is at the shop, or with no open job (old data). */
export function canBringBack(ticket: Pick<RepairTicket, 'can' | 'outsourceJob'>): boolean {
  return !!ticket.can.bringBack && (!ticket.outsourceJob || ticket.outsourceJob.state === 'AT_SHOP');
}

/**
 * Spec 0040, AC-2: shops near the ticket's garage first under "Near <garage>", the rest under
 * "Other shops". With none near, one plain list.
 */
export function shopOptions(context: Pick<OutsourceContext, 'shops' | 'garageName'> | null) {
  const shops = context?.shops ?? [];
  const near = shops.filter((shop) => shop.near);
  const grouped = near.length > 0 && !!context?.garageName;
  const ordered = grouped ? [...near, ...shops.filter((shop) => !shop.near)] : shops;
  return ordered.map((shop) => ({
    value: shop.id,
    label: shop.name,
    description: shop.address ?? undefined,
    group: grouped ? (shop.near ? `Near ${context.garageName}` : 'Other shops') : undefined,
  }));
}
