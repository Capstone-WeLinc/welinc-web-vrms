import { describe, expect, it } from 'vitest';
import { rootCausesFor } from './repairOptions';

describe('rootCausesFor', () => {
  it('offers the causes of the picked system, then the shared ones', () => {
    const brakes = rootCausesFor('Brakes');
    expect(brakes).toContain('Worn pads or shoes');
    expect(brakes).not.toContain('Coolant leak');
    expect(brakes.slice(-3)).toEqual(['Wear and tear', 'Impact damage', 'Unknown']);
  });

  it('gives a system with no list of its own the general causes', () => {
    expect(rootCausesFor('General')).toEqual(['Hydraulic leak', 'Electrical fault', 'Overheating', 'Wear and tear', 'Impact damage', 'Unknown']);
    expect(rootCausesFor(undefined)).toContain('Unknown');
  });
});
