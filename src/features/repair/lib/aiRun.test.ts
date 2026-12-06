import { describe, expect, it } from 'vitest';
import { aiRunReason } from './aiRun';

const NOW = Date.parse('2026-12-06T02:00:00.000Z');

describe('aiRunReason', () => {
  it('lets a run start while AI is usable', () => {
    expect(aiRunReason({ aiUsable: true, pausedUntil: null }, NOW)).toBeNull();
  });

  it('counts the pause in whole minutes, never under one', () => {
    expect(aiRunReason({ aiUsable: false, pausedUntil: '2026-12-06T02:04:10.000Z' }, NOW)).toBe('AI is paused, try again in 5 minutes');
    expect(aiRunReason({ aiUsable: false, pausedUntil: '2026-12-06T01:59:00.000Z' }, NOW)).toBe('AI is paused, try again in 1 minute');
  });

  it('says AI is not set up when nothing is paused', () => {
    expect(aiRunReason({ aiUsable: false, pausedUntil: null }, NOW)).toBe('AI isn’t set up');
  });
});
