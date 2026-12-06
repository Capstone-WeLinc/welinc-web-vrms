import { describe, expect, it } from 'vitest';
import { fillMatches, matchLine, matchOffers, newerVersion, partsLine, shouldRecord } from './guideMatches';

describe('guide matches', () => {
  it('reads the headline and the usual hours', () => {
    expect(matchLine({ fixedFirstTime: null, usualHours: null })).toBe('Not enough uses yet');
    expect(matchLine({ fixedFirstTime: 78, usualHours: 2.5 })).toContain('78% fixed first time, about ');
  });

  it('ranks from 1 and records each ranking once', () => {
    const matches = [{ id: 'a' }, { id: 'b' }];
    expect(matchOffers(matches).map((o) => [o.entryId, o.rank])).toEqual([['a', 1], ['b', 2]]);
    expect(shouldRecord('i1', matches)).toBe(true);
    expect(shouldRecord('i1', matches)).toBe(false);
    expect(shouldRecord('i1', [matches[1]])).toBe(true);
  });
});

describe('linked guide', () => {
  it('offers only a later version', () => {
    expect(newerVersion({ knowledgeVersion: 3, knowledgeLatestVersion: 4 })).toBe(4);
    expect(newerVersion({ knowledgeVersion: 4, knowledgeLatestVersion: 4 })).toBeNull();
    expect(newerVersion({ knowledgeVersion: null, knowledgeLatestVersion: 4 })).toBeNull();
  });

  it('lists parts with their quantity', () => {
    expect(partsLine([{ name: 'Cap seal', quantity: 1 }, { name: 'DOT 3 fluid', quantity: 2 }])).toBe('Cap seal, DOT 3 fluid ×2');
  });
});

describe('with an AI match', () => {
  it('fills the other places without repeating it', () => {
    const matches = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(fillMatches(matches, 'b').map((m) => m.id)).toEqual(['a', 'c']);
    expect(fillMatches(matches, 'x').map((m) => m.id)).toEqual(['a', 'b']);
    expect(fillMatches(matches, undefined)).toHaveLength(3);
  });
});
