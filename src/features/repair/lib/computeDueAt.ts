import type { PriorityLevel } from '../../../types';

// Web mirror of the server's spec 0030 computeDueAt (spec 0048, AC-9).
// due-vectors.json is the backend's file, byte for byte, so the two calculations stay identical.

const HOUR_MS = 3_600_000;
export const DEFAULT_MAX_ISSUE_HOURS = 2160;

export interface DueIssueInput {
  /** Median hours from past closed repairs when the guide meets min_samples, else null. */
  guideTypicalHours?: number | null;
  /** Guide's author-set estimate, else null. */
  guideEstimatedHours?: number | null;
  /** Issue category's fixHours, else null. */
  categoryFixHours?: number | null;
}

export interface DueSettingsInput {
  priorityHours: Record<PriorityLevel, number>;
  maxIssueHours: number;
  /** When false, guide hours are ignored and only categoryFixHours counts (spec 0030, AC-3). */
  knowledgeEnabled?: boolean;
}

export interface ComputeDueAtInput {
  priority: PriorityLevel;
  issues: readonly DueIssueInput[];
  settings: DueSettingsInput;
  /** Anchor timestamp (ISO string or Date). Defaults to `now` for new tickets. */
  createdAt?: string | Date;
  /** Current clock instant (ISO string or Date). */
  now: string | Date;
}

export interface ComputeDueAtResult {
  dueAt: string;
  source: 'PRIORITY' | 'ISSUE_TYPE';
  priorityHours: number;
  issueHours: number;
  escalated: boolean;
}

function validHours(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return value;
}

/** Spec 0030, AC-3: guide typicalHours, else guide estimatedHours, else category fixHours, else 0. */
export function issueFixHours(issue: DueIssueInput, knowledgeEnabled = true): number {
  if (knowledgeEnabled) {
    const typical = validHours(issue.guideTypicalHours);
    if (typical !== null) return typical;
    const estimated = validHours(issue.guideEstimatedHours);
    if (estimated !== null) return estimated;
  }
  return validHours(issue.categoryFixHours) ?? 0;
}

/** Sum of issue hours, rounded to 2 decimal places and capped at maxIssueHours. */
export function sumIssueHours(
  issues: readonly DueIssueInput[],
  maxIssueHours: number = DEFAULT_MAX_ISSUE_HOURS,
  knowledgeEnabled = true,
): number {
  const raw = issues.reduce((acc, issue) => acc + issueFixHours(issue, knowledgeEnabled), 0);
  const rounded = Math.round(raw * 100) / 100;
  const cap = Number.isFinite(maxIssueHours) && maxIssueHours >= 0 ? maxIssueHours : DEFAULT_MAX_ISSUE_HOURS;
  return Math.min(rounded, cap);
}

/**
 * Pure mirror of the server's spec 0030 due date rule:
 * 1. priorityHours = setting for priority
 * 2. issueHours = capped sum of issue hours (rounded to 2 decimals)
 * 3. hours = max(priorityHours, issueHours); source = ISSUE_TYPE only when issueHours > priorityHours
 * 4. dueAt = createdAt + hours; if dueAt < now, escalates to now + priorityHours with source PRIORITY
 */
export function computeDueAt({ priority, issues, settings, createdAt, now }: ComputeDueAtInput): ComputeDueAtResult {
  const nowMs = new Date(now).getTime();
  const anchorMs = createdAt !== undefined ? new Date(createdAt).getTime() : nowMs;
  const priorityHours = settings.priorityHours[priority];
  const issueHours = sumIssueHours(issues, settings.maxIssueHours, settings.knowledgeEnabled ?? true);
  const source: 'PRIORITY' | 'ISSUE_TYPE' = issueHours > priorityHours ? 'ISSUE_TYPE' : 'PRIORITY';
  const hours = Math.max(priorityHours, issueHours);

  const computedMs = anchorMs + Math.round(hours * HOUR_MS);
  if (computedMs < nowMs) {
    return {
      dueAt: new Date(nowMs + priorityHours * HOUR_MS).toISOString(),
      source: 'PRIORITY',
      priorityHours,
      issueHours,
      escalated: true,
    };
  }

  return {
    dueAt: new Date(computedMs).toISOString(),
    source,
    priorityHours,
    issueHours,
    escalated: false,
  };
}
