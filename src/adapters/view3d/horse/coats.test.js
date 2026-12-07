import { describe, expect, it } from 'vitest';
import { COATS, MARKINGS } from '../../../domain/horse/appearance.js';
import { DORSAL, coatParams, markingIndex, normalizeAppearance } from './coats.js';
import { applyAppearance, createCoatUniforms } from './material.js';

describe('coat colours and markings', () => {
  it('offers the seven coats and four head markings of rule 43', () => {
    expect(COATS).toEqual(['chestnut', 'bay', 'black', 'grey', 'pinto', 'dun', 'palomino']);
    expect(MARKINGS).toEqual(['none', 'star', 'blaze', 'snip']);
  });

  it('default is bay with star; invalid values fall back to the default', () => {
    expect(normalizeAppearance()).toEqual({ coat: 'bay', marking: 'star' });
    expect(normalizeAppearance({ coat: 'zebra', marking: 'x' })).toEqual({
      coat: 'bay',
      marking: 'star',
    });
    expect(normalizeAppearance({ coat: 'grey', marking: 'none' })).toEqual({
      coat: 'grey',
      marking: 'none',
    });
  });

  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

  it('chestnut: reddish, long hair lighter than the coat', () => {
    const p = coatParams('chestnut');
    expect(p.base[0]).toBeGreaterThan(p.base[2] * 2);
    expect(lum(p.hair)).toBeGreaterThan(lum(p.base));
    expect(p.points).toBe(0);
  });

  it('bay: brown coat, black long hair and black lower legs', () => {
    const p = coatParams('bay');
    expect(lum(p.hair)).toBeLessThan(0.08);
    expect(p.points).toBe(1);
    expect(lum(p.pointColor)).toBeLessThan(0.08);
    expect(lum(p.base)).toBeGreaterThan(0.15);
  });

  it('black is black, grey is light with dapples, pinto has white patches', () => {
    expect(lum(coatParams('black').base)).toBeLessThan(0.1);
    const g = coatParams('grey');
    expect(lum(g.base)).toBeGreaterThan(0.7);
    expect(g.dapple).toBe(1);
    expect(lum(g.muzzle)).toBeLessThan(0.3);
    expect(coatParams('pinto').pinto).toBe(1);
  });

  it('markings are clear on dark coats and barely visible on the grey', () => {
    const contrast = (coat) => lum(coatParams(coat).white) - lum(coatParams(coat).base);
    expect(contrast('bay')).toBeGreaterThan(0.5);
    expect(contrast('grey')).toBeLessThan(0.2);
  });

  const saturation = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(...c);
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  it('dun: sandy body with a black mane and tail, dark legs and a dark dorsal stripe', () => {
    const p = coatParams('dun');
    expect(p.base[0]).toBeGreaterThan(p.base[1]);
    expect(p.base[1]).toBeGreaterThan(p.base[2]);
    expect(lum(p.base)).toBeGreaterThan(0.4);
    expect(lum(p.base)).toBeLessThan(0.7);
    expect(lum(p.hair)).toBeLessThan(0.08);
    expect(p.points).toBe(1);
    expect(lum(p.pointColor)).toBeLessThan(0.08);
    expect(p.dorsal).toBe(1);
  });

  it('only the dun has a dorsal stripe', () => {
    for (const coat of COATS) expect(coatParams(coat).dorsal, coat).toBe(coat === 'dun' ? 1 : 0);
  });

  it('makes the dorsal stripe wider at the withers than at the tail root, both of a sensible width', () => {
    const [root, withers] = DORSAL.width; // half widths in metres
    expect(withers).toBeGreaterThan(root);
    expect(root).toBeGreaterThanOrEqual(0.01);
    expect(withers).toBeLessThanOrEqual(0.08);
    expect(DORSAL.widthZ[0]).toBeLessThan(DORSAL.widthZ[1]);
    expect(DORSAL.solid).toBeGreaterThan(0);
    expect(DORSAL.solid).toBeLessThan(1);
    // the stripe fades in after the tail root and out before the neck: its limits are in order
    expect(DORSAL.zRear[0]).toBeLessThan(DORSAL.zRear[1]);
    expect(DORSAL.zFront[0]).toBeLessThan(DORSAL.zFront[1]);
    expect(DORSAL.zRear[1]).toBeLessThan(DORSAL.zFront[0]);
    expect(DORSAL.strength).toBeLessThanOrEqual(1);
  });

  it('palomino: golden body with a pale mane and tail', () => {
    const p = coatParams('palomino');
    expect(p.base[0]).toBeGreaterThan(p.base[1]);
    expect(p.base[1]).toBeGreaterThan(p.base[2]);
    expect(p.base[2]).toBeLessThan(0.5 * p.base[0]);
    expect(lum(p.hair)).toBeGreaterThan(0.8);
    expect(p.points).toBe(0);
  });

  it('dun is less saturated than palomino', () => {
    expect(saturation(coatParams('dun').base)).toBeLessThan(
      saturation(coatParams('palomino').base),
    );
  });

  it('dun and palomino are recognisable against every other coat (body or mane/tail clearly differs)', () => {
    for (const a of ['dun', 'palomino']) {
      for (const b of COATS.filter((coat) => coat !== a)) {
        const pa = coatParams(a);
        const pb = coatParams(b);
        const clear = distance(pa.base, pb.base) >= 0.3 || distance(pa.hair, pb.hair) >= 0.5;
        expect(clear, `${a} vs ${b}`).toBe(true);
      }
    }
  });

  it('markings are clear on dun and palomino', () => {
    for (const coat of ['dun', 'palomino']) {
      const p = coatParams(coat);
      expect(lum(p.white) - lum(p.base), coat).toBeGreaterThan(0.25);
    }
  });

  it('applyAppearance sets the palette of every coat (body colour differs per coat)', () => {
    const seen = new Set();
    for (const coat of COATS) {
      const uniforms = createCoatUniforms();
      applyAppearance(uniforms, { coat });
      seen.add(uniforms.uBase.value.getHex());
      expect(uniforms.uPoints.value, coat).toBe(coatParams(coat).points);
      expect(uniforms.uPinto.value, coat).toBe(coatParams(coat).pinto);
      expect(uniforms.uDorsal.value, coat).toBe(coatParams(coat).dorsal);
    }
    expect(seen.size).toBe(COATS.length);
  });

  it('guard: the five original coats keep their values', () => {
    const expected = {
      chestnut: {
        base: [0.52, 0.24, 0.1],
        hair: [0.72, 0.45, 0.22],
        points: 0,
        dapple: 0,
        pinto: 0,
      },
      bay: { base: [0.36, 0.19, 0.09], hair: [0.035, 0.03, 0.028], points: 1, dapple: 0, pinto: 0 },
      black: {
        base: [0.075, 0.068, 0.068],
        hair: [0.03, 0.028, 0.028],
        points: 0.6,
        dapple: 0,
        pinto: 0,
      },
      grey: {
        base: [0.86, 0.86, 0.84],
        hair: [0.9, 0.89, 0.86],
        points: 0.55,
        dapple: 1,
        pinto: 0,
      },
      pinto: { base: [0.33, 0.17, 0.08], hair: [0.08, 0.06, 0.05], points: 0, dapple: 0, pinto: 1 },
    };
    for (const [coat, values] of Object.entries(expected)) {
      const p = coatParams(coat);
      for (const key of Object.keys(values)) expect(p[key], `${coat}.${key}`).toEqual(values[key]);
    }
  });

  it('markingIndex: none 0, star 1, blaze 2, snip 3', () => {
    expect(MARKINGS.map(markingIndex)).toEqual([0, 1, 2, 3]);
    expect(markingIndex('foo')).toBe(1);
  });
});
