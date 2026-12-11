import { describe, expect, it } from 'vitest';
import { navClosedKey, readClosed } from './useNavOpen';

describe('useNavOpen storage', () => {
  it('keys the closed groups per user', () => {
    expect(navClosedKey('u1')).not.toBe(navClosedKey('u2'));
  });

  it('reads nothing without a user or without storage (node has no localStorage)', () => {
    expect(readClosed(null)).toEqual([]);
    expect(readClosed(navClosedKey('u1'))).toEqual([]);
  });
});
