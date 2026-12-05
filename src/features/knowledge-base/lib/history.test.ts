import { describe, expect, it } from 'vitest';
import { statusChangeLabel } from './history';

describe('statusChangeLabel', () => {
  it('tells a first publish from a reactivation', () => {
    expect(statusChangeLabel({ from: 'DRAFT', to: 'ACTIVE' })).toBe('Published');
    expect(statusChangeLabel({ from: 'INACTIVE', to: 'ACTIVE' })).toBe('Reactivated');
    expect(statusChangeLabel({ from: 'ACTIVE', to: 'INACTIVE' })).toBe('Deactivated');
    expect(statusChangeLabel({ from: null, to: 'REVIEWED' })).toBe('Marked reviewed');
  });
});
