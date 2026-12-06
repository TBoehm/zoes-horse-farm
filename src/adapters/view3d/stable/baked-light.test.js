import { describe, expect, it } from 'vitest';
import { BAKED_LIGHT, bakedLight, gridCells } from './baked-light.js';
import { STABLE_LAYOUT, boxLayout } from './layout.js';

const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const light = (x, y, z, n = [0, 1, 0]) => bakedLight({ x, y, z }, { x: n[0], y: n[1], z: n[2] });
const lineSet = (cells, key0, key1) =>
  [...new Set(cells.flatMap((c) => [c[key0], c[key1]]))].sort((a, b) => a - b);
const close = (a, b) => Math.abs(a - b) < 1e-9;

describe('gridCells', () => {
  it('cuts a rectangle at the multiples of the step, per axis', () => {
    const cells = gridCells({ u0: 0, u1: 3, v0: 0, v1: 2 }, { u: 1, v: 2 });
    expect(cells).toHaveLength(3);
    expect(lineSet(cells, 'u0', 'u1')).toEqual([0, 1, 2, 3]);
    expect(lineSet(cells, 'v0', 'v1')).toEqual([0, 2]);
  });

  it('takes a number as the step of both axes', () => {
    expect(gridCells({ u0: 0, u1: 2, v0: 0, v1: 2 }, 1)).toHaveLength(4);
  });

  it('cuts at absolute multiples, not from the start of the rectangle', () => {
    const cells = gridCells({ u0: 0.5, u1: 2.6, v0: 0, v1: 1 }, { u: 1, v: Infinity });
    expect(lineSet(cells, 'u0', 'u1').map((n) => +n.toFixed(6))).toEqual([0.5, 1, 2, 2.6]);
  });

  it('makes no regular cut for an infinite step, only the lines of extra', () => {
    const none = gridCells({ u0: 0, u1: 5, v0: 0, v1: 5 }, Infinity);
    expect(none).toEqual([{ u0: 0, u1: 5, v0: 0, v1: 5 }]);
    const cells = gridCells({ u0: 0, u1: 5, v0: 0, v1: 5 }, Infinity, { u: [2], v: [1, 4, 9] });
    expect(lineSet(cells, 'u0', 'u1')).toEqual([0, 2, 5]);
    expect(lineSet(cells, 'v0', 'v1')).toEqual([0, 1, 4, 5]);
  });

  it('does not make a cell of zero size when a cut lies on the edge or twice', () => {
    const cells = gridCells(
      { u0: 0, u1: 2, v0: 0, v1: 1 },
      { u: 1, v: Infinity },
      { u: [0, 1, 2] },
    );
    expect(cells).toHaveLength(2);
    for (const c of cells) expect(c.u1 - c.u0).toBeGreaterThan(0.5);
  });

  it('leaves out the cells whose middle lies in a hole and cuts along the edges of the hole', () => {
    const hole = { u0: 1.2, u1: 2.3, v0: 0.4, v1: 1.6 };
    const cells = gridCells({ u0: 0, u1: 4, v0: 0, v1: 2 }, Infinity, {}, [hole]);
    expect(lineSet(cells, 'u0', 'u1')).toEqual([0, 1.2, 2.3, 4]);
    expect(lineSet(cells, 'v0', 'v1')).toEqual([0, 0.4, 1.6, 2]);
    expect(cells).toHaveLength(9 - 1);
    for (const c of cells) {
      const mid = [(c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2];
      const inside = mid[0] > hole.u0 && mid[0] < hole.u1 && mid[1] > hole.v0 && mid[1] < hole.v1;
      expect(inside).toBe(false);
    }
  });

  it('covers the rectangle completely apart from the holes', () => {
    const rect = { u0: 0, u1: 7.3, v0: 0, v1: 3.1 };
    const hole = { u0: 2, u1: 3.5, v0: 1, v1: 2 };
    const cells = gridCells(rect, { u: 1.2, v: 1.5 }, { u: [4.4] }, [hole]);
    const area = cells.reduce((s, c) => s + (c.u1 - c.u0) * (c.v1 - c.v0), 0);
    const total = (rect.u1 - rect.u0) * (rect.v1 - rect.v0) - 1.5 * 1;
    expect(close(area, total) || Math.abs(area - total) < 1e-9).toBe(true);
  });
});

describe('bakedLight', () => {
  const x0 = (box) => boxLayout(box).x0;

  it('is a frozen table and gives a positive factor per channel', () => {
    expect(Object.isFrozen(BAKED_LIGHT)).toBe(true);
    for (const p of [
      [1, 0, 2],
      [5, 2, 4],
      [10, 3.6, 2, [0, -1, 0]],
      [30.8, 0, 2],
    ]) {
      const f = light(...p);
      expect(f).toHaveLength(3);
      for (const c of f) expect(c).toBeGreaterThan(0);
    }
  });

  it('is pure: the same input gives the same output', () => {
    expect(light(7.2, 0, 3.1)).toEqual(light(7.2, 0, 3.1));
  });

  it('puts a warm spot on the aisle floor under each of the lamps of box 1, 3, 5 and 7', () => {
    for (const lampBox of [1, 3, 5, 7]) {
      const under = lum(light(x0(lampBox) + 1.8, 0, 2.0));
      for (const otherBox of [2, 4, 6]) {
        expect(under).toBeGreaterThan(lum(light(x0(otherBox) + 1.8, 0, 2.0)));
      }
      const [r, , b] = light(x0(lampBox) + 1.8, 0, 2.0);
      expect(r).toBeGreaterThan(b); // warm
    }
  });

  it('puts a spot in front of every window of the aisle and none between two windows', () => {
    for (let box = 1; box <= 8; box += 1) {
      expect(lum(light(x0(box) + 1.8, 0, 3.6))).toBeGreaterThan(lum(light(x0(box), 0, 3.6)));
    }
  });

  it('keeps the spots within their radius (lamp 2 m, window 1.5 m)', () => {
    const base = lum(light(x0(2) + 0.9, 0, 1.0));
    expect(lum(light(x0(1) + 1.8 + 2.0, 0, 2.0))).toBeLessThanOrEqual(base + 1e-9 + 0.05);
    expect(BAKED_LIGHT.lampSpot.radius).toBeLessThanOrEqual(2);
    expect(BAKED_LIGHT.windowSpot.radius).toBeLessThanOrEqual(1.5);
  });

  it('is darker on the edges of the floor to the walls than in the same column at z = 2', () => {
    for (const x of [x0(2) + 1.8, x0(3), x0(5) + 1.8]) {
      expect(lum(light(x, 0, 0))).toBeLessThan(lum(light(x, 0, 2.0)));
      expect(lum(light(x, 0, 4.0))).toBeLessThan(lum(light(x, 0, 2.0)));
    }
  });

  it('is darker at the foot of a wall and under the ceiling than at 1.5 m', () => {
    const n = [0, 0, -1];
    for (const x of [3, 9.9, 20]) {
      const middle = lum(light(x, 1.5, 4.0, n));
      expect(lum(light(x, 0, 4.0, n))).toBeLessThan(middle);
      expect(lum(light(x, STABLE_LAYOUT.ceiling, 4.0, n))).toBeLessThan(middle);
    }
  });

  it('makes the ceiling between the beams darker than next to them', () => {
    const n = [0, -1, 0];
    const y = STABLE_LAYOUT.ceiling;
    expect(lum(light(1.9, y, 2, n))).toBeLessThan(lum(light(0.2, y, 2, n)));
    expect(lum(light(5.5, y, 2, n))).toBeLessThan(lum(light(3.8, y, 2, n)));
  });

  it('makes the floor around the drain of the wash bay clearly darker (wet), cooler than dry', () => {
    const d = STABLE_LAYOUT.washBay.drain;
    const far = lum(light(d.x + 1.5, 0, d.z));
    // every point of a ring of 0.6 m round the drain is darker than the dry floor 1.5 m away
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      expect(lum(light(d.x + Math.cos(a) * 0.6, 0, d.z + Math.sin(a) * 0.6))).toBeLessThan(
        far * 0.85,
      );
    }
    expect(lum(light(d.x, 0, d.z))).toBeLessThan(far * 0.6);
    const [r, , b] = light(d.x, 0, d.z);
    expect(b).toBeGreaterThan(r); // cool: the red part is darkened more than the blue part
  });

  it('leaves the yard and the view outside as they are', () => {
    for (const [x, y, z] of [
      [-2, 0, 2],
      [-1.5, 0.3, 3],
      [5, 2, 4.4],
      [10, 3, -3.9],
    ]) {
      expect(light(x, y, z)).toEqual([1, 1, 1]);
    }
  });

  it('is brighter inside the boxes than in the aisle and never below 1 there', () => {
    const aisleAverage =
      [0.5, 1.0, 2.0, 3.0].reduce((s, z) => s + lum(light(x0(2) + 1.0, 0, z)), 0) / 4;
    for (const [x, y, z, n] of [
      [x0(2) + 1.5, 0.12, -1.5, [0, 1, 0]],
      [x0(2) + 0.62, 0.6, -3.35, [0, 0, 1]],
      [x0(2), 1.0, -2, [1, 0, 0]],
      [x0(3) + 1.5, 3.6, -2, [0, -1, 0]],
      [x0(4) + 1.5, 0.0, -0.1, [0, 1, 0]],
      [x0(4) + 3, 2.9, -3.5, [0, 0, 1]],
    ]) {
      const f = light(x, y, z, n);
      for (const c of f) expect(c).toBeGreaterThanOrEqual(1);
      expect(lum(f)).toBeGreaterThan(aisleAverage);
    }
  });
});
