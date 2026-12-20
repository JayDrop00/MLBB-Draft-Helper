import { describe, expect, it } from 'vitest';
import { ALL_COMP_TRAITS, ALL_LANES, COMP_TRAIT_LABELS } from '../../src/shared/types';

describe('shared tactical constants', () => {
  it('defines the exact 6 wireframe composition traits in display order', () => {
    expect(ALL_COMP_TRAITS).toEqual(['zone', 'front', 'dps', 'burst', 'sustain', 'pickOff']);
    expect(COMP_TRAIT_LABELS.pickOff).toBe('Pick off');
    expect(COMP_TRAIT_LABELS.dps).toBe('DPS');
  });

  it('defines all 5 MLBB competitive lanes', () => {
    expect(ALL_LANES).toEqual(['EXP', 'Jungle', 'Mid', 'Gold', 'Roam']);
  });
});
