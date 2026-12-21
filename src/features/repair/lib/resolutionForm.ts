import { z } from 'zod';
import type { IssueResolution, RepairIssue } from '../../../types';

// Spec 0004's note dialog, plus spec 0007's per issue "What fixed it" on the move to
// For verification (AC-30). The limits match update-repair-status.dto.ts.

/** The server's limit on remarks, cancellation and unlock reasons, and on a resolution note. */
export const NOTE_MAX = 500;

export type ResolutionRow = {
  issueId: string;
  linked: boolean;
  followedKnownFix: boolean;
  resolutionNote: string;
  /** Text in the form, a number in the payload. */
  hoursSpent: string;
};

/** Spec 0029 (child 0005), AC-28 and AC-31: what the close asks for. Text in the form. */
export type CloseRow = {
  odometer: string;
  outcome: 'REPAIRED' | 'BEYOND_REPAIR';
  reason: string;
  /** Optional, pesos; text in the form. */
  cost: string;
};

export type NoteFormValues = { note: string; resolutions: ResolutionRow[]; close?: CloseRow };

/** The largest reading Postgres stores (int4). */
const ODOMETER_MAX = 2_147_483_647;

const resolutionRow = z
  .object({
    issueId: z.string(),
    linked: z.boolean(),
    followedKnownFix: z.boolean(),
    resolutionNote: z.string().max(NOTE_MAX, `Keep it to ${NOTE_MAX} characters or fewer.`),
    hoursSpent: z
      .string()
      .trim()
      .refine((v) => v === '' || (Number(v) >= 0.25 && Number(v) <= 200), 'Hours spent must be 0.25 to 200.')
      .refine((v) => v === '' || Number.isInteger(Number(v) * 4), 'Hours spent go in steps of 0.25.'),
  })
  .superRefine((row, ctx) => {
    const note = row.resolutionNote.trim();
    if (!row.linked && (note.length < 5 || note.length > NOTE_MAX)) {
      ctx.addIssue({ code: 'custom', path: ['resolutionNote'], message: 'Say what fixed it, in 5 to 500 characters.' });
    }
  });

/** `minLength` counts trimmed characters, as the server does (Return to mechanic: 5, spec 0014, AC-16). */
export function noteFormSchema(requiredMessage: string | undefined, minLength = 1, closingFrom?: number) {
  return z.object({
    // Only the move to Closed sends it (spec 0029, child 0005)
    close: closeRow(closingFrom ?? 0).optional(),
    note: z
      .string()
      // Counted after trimming, as the server does: a pasted paragraph with a trailing newline is fine
      .refine((note) => note.trim().length <= NOTE_MAX, `Keep it to ${NOTE_MAX} characters or fewer.`)
      .refine((note) => !requiredMessage || note.trim().length >= minLength, requiredMessage ?? ''),
    resolutions: z.array(resolutionRow),
  });
}

/** Whether a required note is long enough to send; the submit waits for it (spec 0014, AC-16). */
export function noteLongEnough(note: string | undefined, minLength: number) {
  const length = (note ?? '').trim().length;
  return length >= minLength && length <= NOTE_MAX;
}

/**
 * Spec 0014, AC-18: after a Return to mechanic the dialog opens with each issue's saved note, hours and
 * "Followed the guide". Spec 0039: when `hoursSpent` is not saved yet and `suggestedHours` carries a valid
 * value for that issue, prefill `hoursSpent` with it.
 */
export function resolutionDefaults(
  issues: RepairIssue[] | undefined,
  suggestedHours?: { issueId: string; hours: number }[],
): ResolutionRow[] {
  const suggested = new Map((suggestedHours ?? []).map((row) => [row.issueId, row.hours]));
  return (issues ?? []).map((issue) => {
    const fallback = suggested.get(issue.id);
    const hours =
      issue.hoursSpent != null
        ? String(issue.hoursSpent)
        : fallback != null && fallback >= 0.25
          ? String(fallback)
          : '';
    return {
      issueId: issue.id,
      linked: issue.knowledgeEntry != null,
      followedKnownFix: issue.followedKnownFix ?? true,
      resolutionNote: issue.resolutionNote ?? '',
      hoursSpent: hours,
    };
  });
}

/**
 * Whether an issue has a "What fixed it" to show: resolved, or saved and then returned
 * (resolvedAt cleared, the notes kept; spec 0014, AC-21).
 */
export function hasSavedResolution(issue: RepairIssue) {
  return issue.resolvedAt != null || issue.resolutionNote != null || issue.hoursSpent != null;
}

/** True when every unlinked issue has a note the server accepts; the submit waits for it (AC-30). */
export function requiredNotesValid(rows: ResolutionRow[] | undefined) {
  return (rows ?? []).every((row) => {
    const length = row.resolutionNote.trim().length;
    return row.linked || (length >= 5 && length <= NOTE_MAX);
  });
}

export function toResolutions(rows: ResolutionRow[]): IssueResolution[] {
  return rows.map((row) => {
    const note = row.resolutionNote.trim();
    return {
      issueId: row.issueId,
      ...(note ? { resolutionNote: note } : {}),
      ...(row.hoursSpent.trim() ? { hoursSpent: Number(row.hoursSpent) } : {}),
      ...(row.linked ? { followedKnownFix: row.followedKnownFix } : {}),
    };
  });
}

/** What the person typed in a move's dialog, held when the move was refused. */
export interface KeptNote {
  note: string;
  resolutions?: IssueResolution[];
}

/** The dialog's rows with the typed text put back over the ticket's; blanks leave the ticket's. */
export function withKept(rows: ResolutionRow[], kept: IssueResolution[] | undefined): ResolutionRow[] {
  return rows.map((row) => {
    const typed = kept?.find((k) => k.issueId === row.issueId);
    if (!typed) return row;
    return {
      ...row,
      resolutionNote: typed.resolutionNote ?? row.resolutionNote,
      hoursSpent: typed.hoursSpent != null ? String(typed.hoursSpent) : row.hoursSpent,
      followedKnownFix: typed.followedKnownFix ?? row.followedKnownFix,
    };
  });
}

/**
 * Spec 0029 (child 0005), AC-31: the closing reading is a whole number, at least the opening one.
 * AC-28: beyond repair needs a reason of 5 to 500 characters, as the server checks.
 */
export function closeRow(opening: number) {
  return z
    .object({
      odometer: z
        .string()
        .trim()
        .refine((v) => /^\d+$/.test(v), 'Enter the reading in whole kilometres.')
        .refine((v) => !/^\d+$/.test(v) || Number(v) >= opening, `At least the opening reading, ${opening.toLocaleString('en-US')} km.`)
        .refine((v) => Number(v) <= ODOMETER_MAX, 'That reading is too large.'),
      outcome: z.enum(['REPAIRED', 'BEYOND_REPAIR']),
      reason: z.string(),
      // The server's limits: 0 to 99,999,999.99, at most 2 decimals
      cost: z
        .string()
        .trim()
        .refine((v) => v === '' || /^\d+(\.\d{1,2})?$/.test(v.replace(/,/g, '')), 'Enter an amount in pesos, like 385000.')
        .refine((v) => v === '' || Number(v.replace(/,/g, '')) <= 99_999_999.99, 'That amount is too large.'),
    })
    .superRefine((row, ctx) => {
      const reason = row.reason.trim();
      if (row.outcome === 'BEYOND_REPAIR' && (reason.length < 5 || reason.length > NOTE_MAX)) {
        ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Say why, in 5 to 500 characters.' });
      }
    });
}

/** The close's starting values: the opening reading, repaired. */
export function closeDefaults(opening: number): CloseRow {
  return { odometer: String(opening), outcome: 'REPAIRED', reason: '', cost: '' };
}

/** The close's part of the status body. */
export function toCloseExtras(close: CloseRow) {
  return {
    closingOdometer: Number(close.odometer.trim()),
    ...(close.outcome === 'BEYOND_REPAIR' && {
      closeOutcome: 'BEYOND_REPAIR' as const,
      beyondRepairReason: close.reason.trim(),
      ...(close.cost.trim() && { estimatedRepairCost: Number(close.cost.trim().replace(/,/g, '')) }),
    }),
  };
}

export type CloseExtras = ReturnType<typeof toCloseExtras>;
