import { describe, expect, it } from 'vitest';
import { exampleFor, SETTING_EXAMPLES } from './settingExamples';

describe('setting examples', () => {
  it('prefixes the sentence', () => {
    expect(exampleFor('ai.pause_minutes')).toMatch(/^For example: /);
  });
  it('has none for an unknown key', () => {
    expect(exampleFor('nope')).toBeNull();
  });
  it('is one sentence per key without the prefix baked in', () => {
    for (const text of Object.values(SETTING_EXAMPLES)) expect(text.startsWith('For example')).toBe(false);
  });
});
