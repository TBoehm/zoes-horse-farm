import { describe, expect, it } from 'vitest';
import { COATS, DEFAULT_APPEARANCE, MARKINGS, SIZES } from './appearance.js';

describe('horse appearance values', () => {
  it('offers the seven coats in order, the five original ones first', () => {
    expect(COATS).toEqual(['chestnut', 'bay', 'black', 'grey', 'pinto', 'dun', 'palomino']);
  });

  it('keeps the four head markings unchanged', () => {
    expect(MARKINGS).toEqual(['none', 'star', 'blaze', 'snip']);
  });

  it('offers the sizes horse and pony, frozen', () => {
    expect(SIZES).toEqual(['horse', 'pony']);
    expect(Object.isFrozen(SIZES)).toBe(true);
  });

  it('the default appearance is a bay horse with a star, frozen', () => {
    expect(DEFAULT_APPEARANCE).toEqual({ coat: 'bay', marking: 'star', size: 'horse' });
    expect(Object.isFrozen(DEFAULT_APPEARANCE)).toBe(true);
  });
});
