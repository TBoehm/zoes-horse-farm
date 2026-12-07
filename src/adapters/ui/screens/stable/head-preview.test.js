// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { COATS, MARKINGS } from '../../../../domain/horse/appearance.js';
import { coatParams } from '../../../view3d/horse/coats.js';
import { headPreviewMarkup, markingShapeIds, toHex } from './head-preview.js';

const parse = (markup) => new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;

describe('head preview (front view)', () => {
  it('converts 0..1 colours to hex', () => {
    expect(toHex([0, 0.5, 1])).toBe('#0080ff');
    expect(toHex([2, -1, 0.2])).toBe('#ff0033');
  });

  it('draws the chosen marking and no other one, for every marking', () => {
    for (const marking of MARKINGS) {
      const svg = parse(headPreviewMarkup({ coat: 'bay', marking, size: 'horse' }));
      const drawn = [...svg.querySelectorAll('[data-marking-shape]')].map((n) =>
        n.getAttribute('data-marking-shape'),
      );
      expect(drawn, marking).toEqual(markingShapeIds(marking));
      expect(svg.getAttribute('data-marking')).toBe(marking);
    }
    expect(markingShapeIds('none')).toEqual([]);
    expect(markingShapeIds('star')).toEqual(['star']);
    expect(markingShapeIds('blaze')).toEqual(['blaze']);
    expect(markingShapeIds('snip')).toEqual(['snip']);
  });

  it('uses the coat colour of the 3D horse for the face, for every coat', () => {
    const seen = new Set();
    for (const coat of COATS) {
      const svg = parse(headPreviewMarkup({ coat, marking: 'none', size: 'horse' }));
      const face = svg.querySelector('[data-part="face"]').getAttribute('fill');
      expect(face, coat).toBe(toHex(coatParams(coat).base));
      seen.add(face);
    }
    expect(seen.size).toBe(COATS.length);
  });

  it('marks size and keeps a pony head smaller than a horse head', () => {
    const horse = parse(headPreviewMarkup({ coat: 'bay', marking: 'star', size: 'horse' }));
    const pony = parse(headPreviewMarkup({ coat: 'bay', marking: 'star', size: 'pony' }));
    expect(horse.getAttribute('data-size')).toBe('horse');
    expect(pony.getAttribute('data-size')).toBe('pony');
    const scale = (n) => Number(n.querySelector('[data-part="head"]').getAttribute('data-scale'));
    expect(scale(pony)).toBeLessThan(scale(horse));
  });

  it('is decorative: hidden from assistive technology and without text', () => {
    const svg = parse(headPreviewMarkup({ coat: 'grey', marking: 'blaze', size: 'pony' }));
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.textContent.trim()).toBe('');
  });
});
