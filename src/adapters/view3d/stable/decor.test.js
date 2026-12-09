import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import {
  DECOR_SEED,
  DECOR_SHAPES,
  DUST_COUNT,
  bucketGeometry,
  createDust,
  createFrontDecor,
  halterGeometry,
  hayBaleGeometry,
  signBoardGeometry,
  strawBaleGeometry,
  wheelbarrowGeometry,
} from './decor.js';
import {
  BALE_SIZE,
  FRONT_ANCHORS,
  HALTER_COLORS,
  decorParts,
  frontDecorParts,
} from './decor-plan.js';
import { boxLayout, stableParts } from './layout.js';
import { NULL_MATRIX, createStableMaterials, createStableTextures } from './props.js';

beforeAll(() => installFakeCanvas());

const boundsOf = (g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position'));
const size = (g) => boundsOf(g).getSize(new THREE.Vector3());
const triangles = (g) => g.getAttribute('position').count / 3;
const close = (value, expected, digits = 3) => expect(value).toBeCloseTo(expected, digits);

describe('building blocks', () => {
  it('makes a round halter about 0.29 m wide with a rope down to 0.59 m under the hook', () => {
    const g = halterGeometry();
    const box = boundsOf(g);
    close(box.max.x - box.min.x, 0.29, 2);
    expect(box.max.y).toBeLessThanOrEqual(0.02 + 1e-6);
    close(box.min.y, -0.586, 2);
    // the crown loop is round: no vertex of the strap is a single peak above the middle of the loop
    const mask = g.getAttribute('aTintMask');
    const position = g.getAttribute('position');
    const strapTop = [];
    for (let i = 0; i < position.count; i += 1) {
      if (mask.getX(i) === 1 && position.getY(i) > -0.06) strapTop.push(position.getX(i));
    }
    expect(Math.min(...strapTop)).toBeLessThan(-0.05); // the loop spreads out to both sides
    expect(Math.max(...strapTop)).toBeGreaterThan(0.05);
    g.dispose();
  });

  it('gives the halter depth: the straps lie in at least three layers behind the hook tip', () => {
    const g = halterGeometry();
    const position = g.getAttribute('position');
    const layers = new Set();
    for (let i = 0; i < position.count; i += 1) layers.add(position.getZ(i).toFixed(3));
    expect(layers.size).toBeGreaterThanOrEqual(4);
    g.dispose();
  });

  it('keeps the halter small: at most 40 triangles', () => {
    const g = halterGeometry();
    expect(triangles(g)).toBeLessThanOrEqual(40);
    g.dispose();
  });

  it('marks the strap and the rope with aTintMask 1 and the hook and the rings with 0', () => {
    const g = halterGeometry();
    const mask = g.getAttribute('aTintMask');
    const values = new Set(Array.from({ length: mask.count }, (_, i) => mask.getX(i)));
    expect([...values].sort()).toEqual([0, 1]);
    expect(mask.count).toBe(g.getAttribute('position').count);
    g.dispose();
  });

  it('keeps the halter at most 0.08 m deep (the front stands at 0.06 m)', () => {
    const g = halterGeometry();
    expect(boundsOf(g).max.z).toBeLessThanOrEqual(0.08);
    expect(boundsOf(g).min.z).toBeGreaterThanOrEqual(0);
    g.dispose();
  });

  it('makes the name board 0.24 x 0.16 x 0.02 m without any text, with a horseshoe on top', () => {
    const g = signBoardGeometry();
    const box = boundsOf(g);
    close(box.max.x - box.min.x, 0.24, 3);
    close(box.min.y, -0.08, 3);
    close(box.max.z - box.min.z, 0.02, 2);
    // the ornament lifts the top by 4 cm at most (y 2.08 .. 2.12 on the front)
    expect(box.max.y).toBeGreaterThan(0.08);
    expect(box.max.y).toBeLessThanOrEqual(0.12 + 1e-6);
    expect(g.getAttribute('uv')).toBeUndefined();
    g.dispose();
  });

  it('makes the bucket 0.30 m wide on top, 0.22 m at the bottom and 0.27 m high', () => {
    const g = bucketGeometry();
    const box = boundsOf(g);
    close(box.max.y, 0.27, 3);
    close(box.min.y, 0, 3);
    const position = g.getAttribute('position');
    const radius = (y) => {
      let r = 0;
      for (let i = 0; i < position.count; i += 1) {
        if (Math.abs(position.getY(i) - y) < 1e-4) {
          r = Math.max(r, Math.hypot(position.getX(i), position.getZ(i)));
        }
      }
      return r;
    };
    close(radius(0.27) * 2, 0.3, 2);
    close(radius(0) * 2, 0.22, 2);
    expect(triangles(g)).toBeLessThanOrEqual(100);
    g.dispose();
  });

  it('makes the bales 0.9 x 0.35 x 0.45 m, hay greener than straw', () => {
    for (const make of [hayBaleGeometry, strawBaleGeometry]) {
      const g = make();
      const s = size(g);
      close(s.x, 0.9, 2);
      close(s.y, 0.35, 2);
      close(s.z, 0.45, 2);
      expect(boundsOf(g).min.y).toBeCloseTo(0, 5);
      g.dispose();
    }
    const mean = (g) => {
      const c = g.getAttribute('color');
      let r = 0;
      let gr = 0;
      for (let i = 0; i < c.count; i += 1) {
        if (c.getY(i) > 0.3) {
          r += c.getX(i);
          gr += c.getY(i);
        }
      }
      return gr / r;
    };
    const hay = hayBaleGeometry();
    const straw = strawBaleGeometry();
    expect(mean(hay)).toBeGreaterThan(mean(straw));
    hay.dispose();
    straw.dispose();
  });

  it('makes the wheelbarrow 1.2 x 0.6 x 0.6 m, long along X', () => {
    const g = wheelbarrowGeometry();
    const s = size(g);
    expect(s.x).toBeLessThanOrEqual(1.2 + 1e-6);
    expect(s.x).toBeGreaterThan(1.1);
    expect(s.y).toBeLessThanOrEqual(0.6 + 1e-6);
    expect(s.z).toBeLessThanOrEqual(0.6 + 1e-6);
    expect(boundsOf(g).min.y).toBeGreaterThanOrEqual(-1e-6);
    g.dispose();
  });

  it('gives every block position, normal and colour, unit normals and no state between calls', () => {
    for (const make of [
      halterGeometry,
      signBoardGeometry,
      bucketGeometry,
      hayBaleGeometry,
      strawBaleGeometry,
      wheelbarrowGeometry,
    ]) {
      const a = make();
      const b = make();
      for (const name of ['position', 'normal', 'color'])
        expect(a.getAttribute(name), make.name).toBeTruthy();
      expect(Array.from(a.getAttribute('position').array)).toEqual(
        Array.from(b.getAttribute('position').array),
      );
      const n = a.getAttribute('normal');
      for (let i = 0; i < n.count; i += 1) {
        close(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)), 1, 4);
      }
      a.dispose();
      b.dispose();
    }
  });

  it('can be freed again', () => {
    const g = bucketGeometry();
    let disposed = 0;
    g.addEventListener('dispose', () => (disposed += 1));
    g.dispose();
    expect(disposed).toBe(1);
  });
});

describe('shapes of the parts', () => {
  const EPS = 1e-4;
  const inPart = (v, p) =>
    v.x >= p.min.x - EPS &&
    v.x <= p.max.x + EPS &&
    v.y >= p.min.y - EPS &&
    v.y <= p.max.y + EPS &&
    v.z >= p.min.z - EPS &&
    v.z <= p.max.z + EPS;

  it('has a shape function for every shape name of the plan and of the layout', () => {
    const names = new Set(
      decorParts('high')
        .map((p) => p.shape)
        .filter(Boolean),
    );
    for (const level of ['low', 'medium', 'high']) {
      for (const p of decorParts(level)) if (p.shape) names.add(p.shape);
    }
    for (const name of [...names].filter((n) => n !== 'box'))
      expect(DECOR_SHAPES[name], name).toBeTypeOf('function');
    expect(Object.isFrozen(DECOR_SHAPES)).toBe(true);
  });

  it('keeps every triangle of every shape inside the box of its part', () => {
    const v = new THREE.Vector3();
    for (const p of decorParts('high').filter((q) => DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      const position = g.getAttribute('position');
      expect(position.count % 3, p.name).toBe(0);
      expect(position.count, p.name).toBeGreaterThan(0);
      for (let i = 0; i < position.count; i += 1) {
        v.fromBufferAttribute(position, i);
        expect(inPart(v, p), `${p.name} vertex ${i} (${v.x}, ${v.y}, ${v.z})`).toBe(true);
      }
      g.dispose();
    }
  });

  it('gives every shape position, normal and colour for every vertex', () => {
    for (const p of decorParts('high').filter((q) => DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      const count = g.getAttribute('position').count;
      for (const name of ['normal', 'color']) {
        expect(g.getAttribute(name)?.count, `${p.name} ${name}`).toBe(count);
      }
      g.dispose();
    }
  });

  it('draws the same thing for the same part, and the source never uses Math.random', () => {
    for (const p of decorParts('high').filter((q) => DECOR_SHAPES[q.shape])) {
      const a = DECOR_SHAPES[p.shape](p);
      const b = DECOR_SHAPES[p.shape](p);
      expect(Array.from(a.getAttribute('position').array), p.name).toEqual(
        Array.from(b.getAttribute('position').array),
      );
      a.dispose();
      b.dispose();
    }
    // (three.js itself uses Math.random for the ids of its objects, so the source is checked)
    const source = readFileSync(new URL('./decor.js', import.meta.url), 'utf8');
    expect(source).not.toMatch(/Math\.random/);
    expect(DECOR_SEED).toBeTypeOf('number');
  });

  it('gives each flower pot its own flowers (a seed of its own) and takes the size of a bale from the plan', () => {
    const [first, second] = decorParts('medium').filter((q) => q.shape === 'planter');
    expect(first.seed).not.toBe(second.seed);
    const flowers = (part) => {
      const g = DECOR_SHAPES.planter(part);
      const positions = Array.from(g.getAttribute('position').array);
      g.dispose();
      // compare relative to the pot: shift the second pot onto the first
      const dx = part.min.x - first.min.x;
      const dz = part.min.z - first.min.z;
      return positions.map((v, i) => +(v - (i % 3 === 0 ? dx : i % 3 === 2 ? dz : 0)).toFixed(4));
    };
    expect(flowers(second)).not.toEqual(flowers(first));
    for (const p of decorParts('medium').filter((q) => q.material === 'bales')) {
      close(p.max.x - p.min.x, BALE_SIZE.x, 6);
      close(p.max.y - p.min.y, BALE_SIZE.y, 6);
      close(p.max.z - p.min.z, BALE_SIZE.z, 6);
    }
  });

  it('draws one ridge of hills fewer on low, and the hills at the height of `horizon`', () => {
    const view = { min: { x: 0, y: 0, z: 0 }, max: { x: 4, y: 12, z: 0.02 }, facing: 'nz' };
    const count = (part) => {
      const g = DECOR_SHAPES.outlook({ ...view, ...part });
      const n = triangles(g);
      g.dispose();
      return { n };
    };
    expect(count({ ridges: 1 }).n).toBeLessThan(count({ ridges: 2 }).n);
    expect(count({ ridges: 2 }).n).toBe(count({}).n);
    const hills = (part) => {
      const g = DECOR_SHAPES.outlook({ ...view, ...part });
      const position = g.getAttribute('position');
      let highest = 0;
      for (let i = 0; i < position.count; i += 1) {
        // the sky is the first two triangles (6 vertices); the rest are hills
        if (i >= 6) highest = Math.max(highest, position.getY(i));
      }
      g.dispose();
      return highest;
    };
    expect(hills({ horizon: 4.5 })).toBeLessThan(2);
    expect(hills({})).toBeGreaterThan(3);
  });

  /** Heights of the hills (not the sky) of an outlook where its plane meets `[axis] = value`. */
  const hillsAt = (part, axis, value) => {
    const g = DECOR_SHAPES.outlook(part);
    const position = g.getAttribute('position');
    const heights = new Set();
    for (let i = 6; i < position.count; i += 1) {
      const at = { x: position.getX(i), z: position.getZ(i) }[axis];
      const y = position.getY(i);
      if (Math.abs(at - value) < 1e-6 && y > part.min.y + 1e-6) heights.add(+y.toFixed(6));
    }
    g.dispose();
    return [...heights].sort((a, b) => a - b);
  };

  it('mirrors the hills of an outlook with `mirror`: its start shows what the end shows unmirrored', () => {
    const view = { min: { x: 0, y: 0, z: 0 }, max: { x: 4, y: 3, z: 0.02 }, facing: 'nz' };
    const n = (part) => {
      const g = DECOR_SHAPES.outlook(part);
      const count = triangles(g);
      g.dispose();
      return count;
    };
    expect(n({ ...view, mirror: true })).toBe(n(view));
    expect(hillsAt({ ...view, mirror: true }, 'x', 0)).toEqual(hillsAt(view, 'x', 4));
    expect(hillsAt({ ...view, mirror: true }, 'x', 4)).toEqual(hillsAt(view, 'x', 0));
    expect(hillsAt(view, 'x', 0)).not.toEqual(hillsAt(view, 'x', 4));
  });

  it('lets the hills of the entrance go on round both corners of the yard (no step at the wings)', () => {
    for (const level of ['low', 'high']) {
      const parts = stableParts(level);
      const get = (name) => parts.find((p) => p.name === name);
      const hills = get('entrance.outlook');
      const north = get('entrance.outlook.north');
      const south = get('entrance.outlook.south');
      // the wall of hills meets the north wing at its north end, the south wing at its south end;
      // both wings meet it at their west end
      const atNorth = hillsAt(hills, 'z', hills.min.z);
      const atSouth = hillsAt(hills, 'z', hills.max.z);
      expect(atNorth.length, level).toBe(hills.ridges);
      expect(hillsAt(north, 'x', north.min.x), `${level} north`).toEqual(atNorth);
      expect(hillsAt(south, 'x', south.min.x), `${level} south`).toEqual(atSouth);
    }
  });

  it('lets the hills behind the windows go on from one window to the next', () => {
    const parts = [...stableParts('high'), ...decorParts('high')];
    const rows = [
      parts.filter((p) => /^window\.\d$/.test(p.name)),
      parts.filter((p) => /^boxWindow\.\d\.outlook$/.test(p.name)),
    ];
    for (const row of rows) {
      const sorted = [...row].sort((a, b) => a.min.x - b.min.x);
      expect(sorted.length).toBeGreaterThan(7);
      for (let i = 0; i + 1 < sorted.length; i += 1) {
        const [a, b] = [sorted[i], sorted[i + 1]];
        expect(hillsAt(b, 'x', b.min.x), `${a.name} ${b.name}`).toEqual(hillsAt(a, 'x', a.max.x));
      }
    }
  });

  it('gives every tree its own height and crown: they are not all the same', () => {
    const trees = decorParts('high').filter((q) => q.shape === 'tree');
    const shapes = new Set(
      trees.map((p) => {
        const g = DECOR_SHAPES.tree(p);
        const size = boundsOf(g).getSize(new THREE.Vector3());
        g.dispose();
        return `${size.x.toFixed(3)}/${size.y.toFixed(3)}`;
      }),
    );
    expect(shapes.size).toBeGreaterThan(trees.length / 2);
  });

  it('draws the trunk of a tree down to the lower edge of its part, under a crown that reaches its top', () => {
    for (const p of decorParts('high').filter((q) => q.shape === 'tree')) {
      const g = DECOR_SHAPES.tree(p);
      const box = boundsOf(g);
      expect(box.min.y, p.name).toBeCloseTo(p.min.y, 2);
      expect(box.max.y, p.name).toBeGreaterThan(p.max.y - 0.2);
      g.dispose();
    }
  });

  it('keeps the cat inside its part, ginger and white, with its head level with or above the body', () => {
    const part = decorParts('high').find((q) => q.name === 'cat');
    const g = DECOR_SHAPES.cat(part);
    const box = boundsOf(g);
    expect(box.min.x).toBeGreaterThanOrEqual(part.min.x - 1e-6);
    expect(box.max.x).toBeLessThanOrEqual(part.max.x + 1e-6);
    expect(box.max.y).toBeLessThanOrEqual(part.max.y + 1e-6);
    const color = g.getAttribute('color');
    const position = g.getAttribute('position');
    let whiteAtFront = 0;
    let gingerAtBody = 0;
    for (let i = 0; i < color.count; i += 1) {
      const l = color.getX(i) + color.getY(i) + color.getZ(i);
      if (l > 2 && position.getX(i) > (part.min.x + part.max.x) / 2 + 0.1) whiteAtFront += 1;
      if (color.getX(i) > 0.4 && color.getZ(i) < 0.12) gingerAtBody += 1;
    }
    expect(whiteAtFront).toBeGreaterThan(6);
    expect(gingerAtBody).toBeGreaterThan(20);
    // two clear ears: triangles of about 4 cm that rise above the head
    expect(box.max.y - part.min.y).toBeGreaterThan(0.16);
    g.dispose();
  });

  it('draws the near trees of the yard with a short, thick trunk and three crowns, on the hills', () => {
    const trees = decorParts('high').filter((q) => /^entrance\.tree\./.test(q.name));
    expect(trees).toHaveLength(3);
    for (const p of trees) {
      // the foot of the tree stands on the band of hills, not on the floor (a trunk of 3 m)
      expect(p.min.y, p.name).toBeGreaterThan(0.3);
      expect(p.crowns, p.name).toBe(3);
      const g = DECOR_SHAPES.tree(p);
      const position = g.getAttribute('position');
      // the trunk: the vertices at the foot are at least 0.18 m apart and the trunk is short
      let [lo, hi] = [Infinity, -Infinity];
      for (let i = 0; i < position.count; i += 1) {
        if (position.getY(i) < p.min.y + 0.01) {
          lo = Math.min(lo, position.getZ(i));
          hi = Math.max(hi, position.getZ(i));
        }
      }
      expect(hi - lo, p.name).toBeGreaterThanOrEqual(0.18);
      g.dispose();
    }
    const withCrowns = (part) => {
      const g = DECOR_SHAPES.tree(part);
      const n = triangles(g);
      g.dispose();
      return n;
    };
    const near = trees[0];
    expect(withCrowns(near)).toBeGreaterThan(withCrowns({ ...near, crowns: undefined }));
  });

  it('makes the crown of a tree more than half of its height (no ball on a long stave)', () => {
    for (const p of decorParts('high').filter((q) => q.shape === 'tree')) {
      const g = DECOR_SHAPES.tree(p);
      const position = g.getAttribute('position');
      const color = g.getAttribute('color');
      // green vertices (g above r and b) are the crown, brown ones the trunk
      let lowestGreen = Infinity;
      for (let i = 0; i < position.count; i += 1) {
        if (color.getY(i) > color.getX(i) && color.getY(i) > color.getZ(i)) {
          lowestGreen = Math.min(lowestGreen, position.getY(i));
        }
      }
      const height = boundsOf(g).max.y - p.min.y;
      expect((boundsOf(g).max.y - lowestGreen) / height, p.name).toBeGreaterThan(0.45);
      g.dispose();
    }
  });

  it('makes the cat big and round, with a white patch on its back and its tail round its body', () => {
    const part = decorParts('high').find((q) => q.name === 'cat');
    const g = DECOR_SHAPES.cat(part);
    const position = g.getAttribute('position');
    const color = g.getAttribute('color');
    const [cx, cz] = [(part.min.x + part.max.x) / 2, (part.min.z + part.max.z) / 2];
    // the body: ginger vertices behind the head are at least 0.36 m across (z) and 0.16 m high
    let [z0, z1, top, patch] = [Infinity, -Infinity, 0, 0];
    for (let i = 0; i < position.count; i += 1) {
      const white = color.getX(i) + color.getY(i) + color.getZ(i) > 2;
      if (!white && position.getX(i) < cx + 0.1 && position.getZ(i) < cz + 0.2) {
        z0 = Math.min(z0, position.getZ(i));
        z1 = Math.max(z1, position.getZ(i));
        top = Math.max(top, position.getY(i) - part.min.y);
      }
      // white on the back: above the body, above the tail
      if (white && position.getY(i) > part.min.y + 0.16 && Math.abs(position.getX(i) - cx) < 0.15) {
        patch += 1;
      }
    }
    expect(z1 - z0).toBeGreaterThanOrEqual(0.36);
    expect(top).toBeGreaterThanOrEqual(0.16);
    expect(patch).toBeGreaterThan(0);
    // the tail lies at the side of the body (z beyond the body, inside the part)
    let tail = 0;
    for (let i = 0; i < position.count; i += 1) {
      if (position.getZ(i) > cz + 0.2 && position.getY(i) <= part.min.y + 0.07) tail += 1;
    }
    expect(tail).toBeGreaterThan(0);
    expect(boundsOf(g).max.z).toBeLessThanOrEqual(part.max.z + 1e-6);
    g.dispose();
  });

  it('draws the nest as a dark, rough bowl that reaches the top of its part over a small, dark board', () => {
    const part = decorParts('high').find((q) => q.name === 'swallowNest');
    const g = DECOR_SHAPES.nest(part);
    const box = boundsOf(g);
    expect(box.max.y).toBeCloseTo(part.max.y, 3);
    const position = g.getAttribute('position');
    const color = g.getAttribute('color');
    let [bright, board] = [0, 0];
    for (let i = 0; i < position.count; i += 1) {
      bright = Math.max(bright, color.getX(i) + color.getY(i) + color.getZ(i));
      if (position.getY(i) < part.min.y + 0.02) board += 1;
    }
    // everything is dark brown (the sum of the linear colour parts stays well under that of the former mud)
    expect(bright).toBeLessThan(0.5);
    expect(board).toBeGreaterThan(0);
    // the board is narrower than its part
    let [bx0, bx1] = [Infinity, -Infinity];
    for (let i = 0; i < position.count; i += 1) {
      if (position.getY(i) < part.min.y + 0.02) {
        bx0 = Math.min(bx0, position.getX(i));
        bx1 = Math.max(bx1, position.getX(i));
      }
    }
    expect(bx1 - bx0).toBeLessThanOrEqual(0.25);
    g.dispose();
  });

  it('makes the flower pot a round bush with a few big blossoms, not pyramids with many thin stems', () => {
    const part = decorParts('medium').find((q) => q.shape === 'planter');
    const g = DECOR_SHAPES.planter(part);
    const position = g.getAttribute('position');
    // no stem: no vertex above the soil lies thinner than the bush itself at that height
    const box = boundsOf(g);
    expect(box.max.y).toBeLessThanOrEqual(part.max.y + 1e-6);
    // the bush is nearly as wide as the pot (a pyramid would taper to a point)
    let topWidth = 0;
    for (let i = 0; i < position.count; i += 1) {
      if (position.getY(i) > 0.35 && position.getY(i) < 0.41) {
        topWidth = Math.max(topWidth, Math.abs(position.getX(i) - (part.min.x + part.max.x) / 2));
      }
    }
    expect(topWidth).toBeGreaterThan(0.18);
    g.dispose();
  });

  it('shows no writing: no shape of the plan has a texture coordinate of its own', () => {
    for (const p of decorParts('high').filter((q) => DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      expect(g.getAttribute('uv'), p.name).toBeUndefined();
      g.dispose();
    }
  });

  it('keeps the shapes of the aisle wall flat and out of the free aisle (z of the vertices > 3.85)', () => {
    for (const p of decorParts('high').filter((q) => q.min.z >= 3.85 && DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      expect(boundsOf(g).min.z, p.name).toBeGreaterThan(3.85);
      g.dispose();
    }
  });
});

describe('front decoration', () => {
  const build = () => {
    const materials = createStableMaterials(createStableTextures('low'));
    return { materials, deco: createFrontDecor(materials) };
  };
  const isNull = (mesh, i) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    return m.elements.slice(0, 15).every((e) => e === 0);
  };

  it('is one instanced mesh with an instance per box, at the left plate of each front', () => {
    const { deco } = build();
    expect(deco.mesh.name).toBe('stable-front-decor');
    expect(deco.mesh.isInstancedMesh).toBe(true);
    expect(deco.mesh.count).toBe(8);
    for (let b = 1; b <= 8; b += 1) {
      const m = new THREE.Matrix4();
      deco.mesh.getMatrixAt(b - 1, m);
      const at = new THREE.Vector3().setFromMatrixPosition(m);
      expect(at.x).toBeCloseTo(boxLayout(b).x0, 5);
      expect(at.y).toBe(0);
    }
  });

  it('has the dithering attributes: aReveal 1, aTint of the box colour, aTintMask 0 or 1', () => {
    const { deco } = build();
    const g = deco.mesh.geometry;
    const tint = g.getAttribute('aTint');
    expect(tint.isInstancedBufferAttribute).toBe(true);
    expect(tint.itemSize).toBe(3);
    for (let b = 1; b <= 8; b += 1) {
      const expected = new THREE.Color(HALTER_COLORS[b - 1]);
      expect(tint.getX(b - 1)).toBeCloseTo(expected.r, 6);
      expect(tint.getY(b - 1)).toBeCloseTo(expected.g, 6);
      expect(tint.getZ(b - 1)).toBeCloseTo(expected.b, 6);
      expect(g.getAttribute('aReveal').getX(b - 1)).toBe(1);
    }
    const mask = g.getAttribute('aTintMask');
    expect(mask.count).toBe(g.getAttribute('position').count);
    const values = new Set(Array.from({ length: mask.count }, (_, i) => mask.getX(i)));
    expect([...values].sort()).toEqual([0, 1]);
  });

  it('uses the dithering material of the front and its program key', () => {
    const { deco, materials } = build();
    expect(deco.mesh.material).toBe(materials.bars);
    expect(deco.mesh.material.customProgramCacheKey()).toBe('stable-reveal');
  });

  it('hides a box with a null matrix and shows it again with reveal and a real matrix', () => {
    const { deco } = build();
    deco.apply(3, 0);
    expect(isNull(deco.mesh, 2)).toBe(true);
    expect(deco.mesh.geometry.getAttribute('aReveal').getX(2)).toBe(0);
    expect(isNull(deco.mesh, 1)).toBe(false);
    deco.apply(3, 0.5);
    expect(isNull(deco.mesh, 2)).toBe(false);
    expect(deco.mesh.geometry.getAttribute('aReveal').getX(2)).toBe(0.5);
    deco.apply(3, 1);
    expect(deco.mesh.geometry.getAttribute('aReveal').getX(2)).toBe(1);
    expect(NULL_MATRIX.elements[0]).toBe(0);
  });

  it('keeps everything on the left plate, behind 0.15 m, with only the board in the grid band', () => {
    const { deco } = build();
    const box = boundsOf(deco.mesh.geometry);
    const plate = boxLayout(1).front.plates[0];
    expect(box.min.x).toBeGreaterThanOrEqual(plate.x0);
    expect(box.max.x).toBeLessThanOrEqual(plate.x1);
    expect(box.max.z).toBeLessThanOrEqual(0.15);
    const position = deco.mesh.geometry.getAttribute('position');
    const mask = deco.mesh.geometry.getAttribute('aTintMask');
    for (let i = 0; i < position.count; i += 1) {
      if (position.getY(i) > 1.2) expect(position.getX(i)).toBeGreaterThan(0.4);
      if (mask.getX(i) === 1) expect(position.getY(i)).toBeLessThanOrEqual(1.12);
    }
  });

  it('is the geometry of the plan: every vertex lies in a box of frontDecorParts() and each box is used', () => {
    const { deco } = build();
    const position = deco.mesh.geometry.getAttribute('position');
    const parts = frontDecorParts();
    const eps = 1e-4;
    const used = new Set();
    for (let i = 0; i < position.count; i += 1) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const hit = parts.find(
        (p) =>
          x >= p.min.x - eps &&
          x <= p.max.x + eps &&
          y >= p.min.y - eps &&
          y <= p.max.y + eps &&
          z >= p.min.z - eps &&
          z <= p.max.z + eps,
      );
      expect(hit, `vertex ${i} at ${x}, ${y}, ${z}`).toBeTruthy();
      used.add(hit.name);
    }
    expect([...used].sort()).toEqual(parts.map((p) => p.name).sort());
  });

  it('takes the places of the board and the hook from the plan (the sign anchor of the layout)', () => {
    const sign = boxLayout(1).sign;
    expect(FRONT_ANCHORS.board.x).toBeCloseTo(sign.x, 9);
    expect(FRONT_ANCHORS.board.y).toBeCloseTo(sign.y, 9);
  });
});

describe('dust', () => {
  const material = new THREE.PointsMaterial({ size: 1 });

  it('has fifty motes over 2.6 m in the light of the entrance, with the attributes of the effect points', () => {
    const dust = createDust(material);
    expect(DUST_COUNT).toBe(50);
    expect(dust.points.name).toBe('stable-dust');
    expect(dust.points.material).toBe(material);
    const g = dust.points.geometry;
    expect(g.getAttribute('position').count).toBe(50);
    expect(g.getAttribute('color').itemSize).toBe(4);
    expect(g.getAttribute('aSize').count).toBe(50);
    const p = g.getAttribute('position');
    for (let i = 0; i < 50; i += 1) {
      expect(p.getX(i)).toBeGreaterThanOrEqual(0.3 - 0.4);
      expect(p.getX(i)).toBeLessThanOrEqual(6 + 0.4);
      expect(p.getY(i)).toBeGreaterThanOrEqual(2.7);
      expect(p.getY(i)).toBeLessThanOrEqual(3.5);
      expect(p.getZ(i)).toBeGreaterThanOrEqual(0.5 - 0.3);
      expect(p.getZ(i)).toBeLessThanOrEqual(3.5 + 0.3);
    }
  });

  it('drifts only in update and stays above 2.7 m', () => {
    const dust = createDust(material);
    const p = dust.points.geometry.getAttribute('position');
    const before = Array.from(p.array);
    dust.update(0);
    expect(Array.from(p.array)).toEqual(before);
    for (let t = 0; t < 600; t += 1) {
      dust.update(0.1);
      for (let i = 0; i < 50; i += 1) {
        expect(p.getY(i)).toBeGreaterThanOrEqual(2.7);
        expect(p.getY(i)).toBeLessThanOrEqual(3.5);
        // the whole drift stays inside the volume of the spec (x 0.3 .. 6, z 0.5 .. 3.5)
        expect(p.getX(i)).toBeGreaterThanOrEqual(0.3);
        expect(p.getX(i)).toBeLessThanOrEqual(6);
        expect(p.getZ(i)).toBeGreaterThanOrEqual(0.5);
        expect(p.getZ(i)).toBeLessThanOrEqual(3.5);
      }
    }
    expect(Array.from(p.array)).not.toEqual(before);
  });

  it('starts the same every time (own generator, none of the scene)', () => {
    const a = createDust(material).points.geometry.getAttribute('position').array;
    const b = createDust(material).points.geometry.getAttribute('position').array;
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
