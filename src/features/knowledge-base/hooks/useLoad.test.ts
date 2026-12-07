import { describe, expect, it } from 'vitest';
import { previousToKeep } from './useLoad';

const sameGuide = (previous: string, next: string) => previous.split('|')[0] === next.split('|')[0];
const ready = (key: string) => ({ key: `0:${key}`, status: 'ready', data: `data for ${key}` });

describe('previousToKeep', () => {
  it('keeps the last answer while the same guide loads a new period', () => {
    expect(previousToKeep(ready('g1|12m'), 'g1|30d', sameGuide)).toBe('data for g1|12m');
  });

  it('keeps nothing when another guide loads', () => {
    expect(previousToKeep(ready('g1|12m'), 'g2|12m', sameGuide)).toBeNull();
  });

  it('keeps nothing without the option, after an error, or with no key', () => {
    expect(previousToKeep(ready('g1|12m'), 'g1|30d')).toBeNull();
    expect(previousToKeep({ key: '0:g1|12m', status: 'error' }, 'g1|30d', sameGuide)).toBeNull();
    expect(previousToKeep(ready('g1|12m'), null, sameGuide)).toBeNull();
  });
});
