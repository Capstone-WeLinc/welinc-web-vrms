import { describe, expect, it } from 'vitest';
import cases from './computeDueAt.cases.json';
import vectors from './due-vectors.json';
import { computeDueAt, DEFAULT_MAX_ISSUE_HOURS, type ComputeDueAtInput, type ComputeDueAtResult } from './computeDueAt';
import type { PriorityLevel } from '../../../types';

/** The backend's own shape: due-vectors.json is a byte for byte copy of its file. */
interface SharedVector {
  name: string;
  now: string;
  priority: PriorityLevel;
  priorityHours: Record<PriorityLevel, number>;
  issueHours: number[];
  expected: { dueAt: string; source: string; issueHours: number };
}

interface WebCase {
  name: string;
  input: ComputeDueAtInput;
  expected: ComputeDueAtResult;
}

describe('computeDueAt shared vectors (spec 0048 AC-9, same file as the backend)', () => {
  for (const vector of vectors as SharedVector[]) {
    it(vector.name, () => {
      const result = computeDueAt({
        priority: vector.priority,
        issues: vector.issueHours.map((hours) => ({ categoryFixHours: hours })),
        settings: { priorityHours: vector.priorityHours, maxIssueHours: DEFAULT_MAX_ISSUE_HOURS },
        now: vector.now,
      });
      expect({ dueAt: result.dueAt, source: result.source, issueHours: result.issueHours }).toEqual(vector.expected);
    });
  }
});

describe('computeDueAt web cases (spec 0030: fallbacks, knowledge off, cap, rounding)', () => {
  for (const vector of cases as WebCase[]) {
    it(vector.name, () => {
      expect(computeDueAt(vector.input)).toEqual(vector.expected);
    });
  }

  it('adds the escalation hours without rounding them, as the server does', () => {
    const result = computeDueAt({
      priority: 'CRITICAL',
      issues: [],
      settings: { priorityHours: { CRITICAL: 0.0000005, HIGH: 24, MEDIUM: 72, LOW: 168 }, maxIssueHours: 2160 },
      createdAt: '2026-12-01T00:00:00.000Z',
      now: '2026-12-10T00:00:00.000Z',
    });
    // 1.8 ms: Date truncates to 1, Math.round would give 2
    expect(result.dueAt).toBe('2026-12-10T00:00:00.001Z');
  });
});
