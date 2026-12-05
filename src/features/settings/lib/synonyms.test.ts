import { describe, expect, it } from 'vitest';
import { parseWords, wordsProblem } from './synonyms';

describe('search word groups', () => {
  it('trims, lowercases and drops blanks and repeats', () => {
    expect(parseWords(' Preno, brakes,, PRENO ,wing   pump ')).toEqual(['preno', 'brakes', 'wing pump']);
  });

  it('wants 2 to 10 words of up to 40 characters', () => {
    expect(wordsProblem('preno')).toMatch(/at least 2/);
    expect(wordsProblem('a,b,c,d,e,f,g,h,i,j,k')).toMatch(/up to 10/);
    expect(wordsProblem(`preno, ${'x'.repeat(41)}`)).toMatch(/40 characters/);
    expect(wordsProblem('preno, brakes')).toBeNull();
  });
});
