import { describe, expect, it } from 'vitest';
import { formatLogged } from './timeLog';

describe('formatLogged', () => {
  it('writes hours and zero padded minutes', () => {
    expect(formatLogged(3900)).toBe('1 h 05 m');
    expect(formatLogged(15300)).toBe('4 h 15 m');
  });
  it('drops the empty part', () => {
    expect(formatLogged(2100)).toBe('35 m');
    expect(formatLogged(7200)).toBe('2 h');
    expect(formatLogged(0)).toBe('0 m');
  });
});
