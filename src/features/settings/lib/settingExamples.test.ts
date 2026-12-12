import { describe, expect, it } from 'vitest';
import { exampleFor, SETTING_EXAMPLES } from './settingExamples';

describe('setting examples', () => {
  it('gives the plain sentence, since the button already says Example', () => {
    expect(exampleFor('ai.pause_minutes')).toBe(SETTING_EXAMPLES['ai.pause_minutes']);
  });
  it('has none for an unknown key', () => {
    expect(exampleFor('nope')).toBeNull();
  });
  it('is one sentence per key without the prefix baked in', () => {
    for (const text of Object.values(SETTING_EXAMPLES)) expect(text.startsWith('For example')).toBe(false);
  });
});
