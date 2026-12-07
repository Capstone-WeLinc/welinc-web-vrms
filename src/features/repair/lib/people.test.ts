import { describe, expect, it } from 'vitest';
import { initialsOf } from './people';

describe('initialsOf', () => {
  it('uses the first and last word', () => {
    expect(initialsOf('Juan dela Cruz')).toBe('JC');
    expect(initialsOf('Mark Reyes')).toBe('MR');
  });
  it('handles one word and nothing', () => {
    expect(initialsOf('Liza')).toBe('L');
    expect(initialsOf('  ')).toBe('?');
  });
});
