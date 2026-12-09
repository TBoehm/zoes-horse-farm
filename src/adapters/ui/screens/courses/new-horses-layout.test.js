import { describe, expect, it } from 'vitest';
import { newHorsesForm } from './new-horses-layout.js';

const TABLET = { width: 1024, height: 768 };
const PHONE = { width: 568, height: 320 };

describe('newHorsesForm', () => {
  it('on a tablet one or two new horses keep one chip each', () => {
    expect(newHorsesForm(1, TABLET)).toBe('chips');
    expect(newHorsesForm(2, TABLET)).toBe('chips');
  });

  it('on a tablet three or more share one line with their count', () => {
    expect(newHorsesForm(3, TABLET)).toBe('count');
    expect(newHorsesForm(8, TABLET)).toBe('count');
  });

  it('on a phone the chips stay, whatever the count', () => {
    expect(newHorsesForm(3, PHONE)).toBe('chips');
    expect(newHorsesForm(3, { width: 667, height: 375 })).toBe('chips');
  });
});
