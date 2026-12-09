import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  BOARD_WINDOW,
  HALTER_COLORS,
  YARD_FREE,
  decorParts,
  frontDecorParts,
  partViolations,
} from './decor-plan.js';
import { BOX_WINDOW, STABLE_LAYOUT, aisleWindowX, boxLayout, stableParts } from './layout.js';

const LEVELS = ['low', 'medium', 'high'];
const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const BOX_COUNT = BOXES.length;
const names = (level) => decorParts(level).map((p) => p.name);
const byName = (level, name) => decorParts(level).find((p) => p.name === name);
const rel = (v, box) => +(v - boxLayout(box).x0).toFixed(6);

describe('decorParts', () => {
  it('lists parts in the format of the fixed parts, frozen, with a prio', () => {
    for (const level of LEVELS) {
      const list = decorParts(level);
      expect(list.length).toBeGreaterThan(50);
      for (const p of list) {
        expect(Object.isFrozen(p), p.name).toBe(true);
        expect(['A', 'B', 'C']).toContain(p.prio);
        expect(['shell', 'wood', 'metal', 'light', 'paving', 'bales', 'glow']).toContain(
          p.material,
        );
        for (const axis of ['x', 'y', 'z']) expect(p.min[axis], p.name).toBeLessThan(p.max[axis]);
      }
      expect(new Set(names(level)).size).toBe(names(level).length);
    }
  });

  it('holds only the priorities of the level: A, then A and B, then A, B and C', () => {
    const prios = (level) => [...new Set(decorParts(level).map((p) => p.prio))].sort();
    expect(prios('low')).toEqual(['A']);
    expect(prios('medium')).toEqual(['A', 'B']);
    expect(prios('high')).toEqual(['A', 'B', 'C']);
    for (const name of names('low')) expect(names('medium')).toContain(name);
    for (const name of names('medium')) expect(names('high')).toContain(name);
  });

  it('lays a grate of bars of about 0.5 m over the gutter from medium up (A4)', () => {
    expect(names('low')).not.toContain('gutterGrate');
    for (const level of ['medium', 'high']) {
      const grate = byName(level, 'gutterGrate');
      expect(grate.shape).toBe('grate');
      expect((grate.max.x - grate.min.x) / grate.cells).toBeCloseTo(0.5, 1);
    }
  });

  it('takes an unknown level as low', () => {
    expect(names('ultra')).toEqual(names('low'));
  });

  it('has every thing of the table on its level', () => {
    const all = names('high');
    const has = (re) => all.filter((n) => re.test(n));
    expect(has(/^window\.\d\.frame\.left$/)).toHaveLength(9); // A8
    expect(has(/^window\.\d\.sill$/)).toHaveLength(9);
    expect(has(/^boxLamp\.\d$/)).toHaveLength(8); // A12
    expect(has(/^boxWindow\.\d\.frame|^boxWindow\.\d\.left/).length).toBeGreaterThan(0);
    expect(has(/^boxWindow\.\d\.outlook$/)).toHaveLength(8); // A11
    expect(has(/^gutter$/)).toHaveLength(1); // A4
    expect(has(/^plinthTrim$/)).toHaveLength(1); // A5
    expect(has(/^ceilingBand$/)).toHaveLength(1); // A6
    expect(has(/^entrance\.horseshoe$/)).toHaveLength(1); // A10
    expect(has(/^yard\.paving$/)).toHaveLength(1);
    expect(has(/^extinguisher\./)).toHaveLength(2); // A16
    expect(has(/^noticeBoard\.0$/)).toHaveLength(1);
    expect(has(/^halterRack\./)).toHaveLength(2);
    expect(has(/^toolRack\.4$/)).toHaveLength(1);
    expect(has(/^horseshoe\.\d$/)).toHaveLength(2);
    for (const n of [
      'washBay.ring.side',
      'washBay.ring.aisle',
      'washBay.shelf',
      'washBay.bucket',
    ]) {
      expect(all, n).toContain(n); // A19
    }
  });

  it('puts the extinguishers, racks and horseshoes into the gaps of the aisle wall', () => {
    const gap = (g) => [2.6 + g * 3.6, 4.8 + g * 3.6];
    const inGap = (p, g) => p.min.x >= gap(g)[0] - 1e-9 && p.max.x <= gap(g)[1] + 1e-9;
    expect(inGap(byName('low', 'extinguisher.0'), 0)).toBe(true);
    expect(inGap(byName('low', 'extinguisher.7'), 7)).toBe(true);
    expect(inGap(byName('low', 'noticeBoard.0'), 0)).toBe(true);
    expect(inGap(byName('low', 'halterRack.2'), 2)).toBe(true);
    expect(inGap(byName('low', 'halterRack.5'), 5)).toBe(true);
    expect(inGap(byName('low', 'toolRack.4'), 4)).toBe(true);
    expect(inGap(byName('low', 'horseshoe.3'), 3)).toBe(true);
    expect(inGap(byName('low', 'horseshoe.6'), 6)).toBe(true);
    const e = byName('low', 'extinguisher.0');
    expect(e.max.x - e.min.x).toBeCloseTo(0.11, 9);
    expect([e.min.y, e.max.y]).toEqual([0.9, 1.4]);
    const board = byName('low', 'noticeBoard.0');
    expect(board.max.x - board.min.x).toBeCloseTo(0.9, 9);
    expect(board.max.y - board.min.y).toBeCloseTo(0.6, 9);
  });

  it('shows the yard, the glow and the trees from medium up, the cat, nest and straws only on high', () => {
    const only = (level, re) => names(level).filter((n) => re.test(n));
    for (const re of [/^bale\./, /^wheelbarrow$/, /^planter\./, /^glow\./, /^tree\./, /^hedge\./]) {
      expect(only('low', re), String(re)).toEqual([]);
      expect(only('medium', re).length, String(re)).toBeGreaterThan(0);
    }
    for (const re of [/^cat$/, /^swallowNest$/, /^straws\./]) {
      expect(only('low', re)).toEqual([]);
      expect(only('medium', re)).toEqual([]);
      expect(only('high', re).length).toBeGreaterThan(0);
    }
    expect(only('medium', /^bale\./)).toHaveLength(6);
    expect(decorParts('medium').filter((p) => p.shape === 'hayBale')).toHaveLength(2);
    expect(decorParts('medium').filter((p) => p.shape === 'strawBale')).toHaveLength(4);
  });

  it('lets the frame of a window of the aisle go through the whole wall, so that no strip of the view shows between frame and reveal', () => {
    const frames = decorParts('low').filter((p) => /^window\.\d+\.frame\./.test(p.name));
    expect(frames.length).toBeGreaterThan(0);
    for (const p of frames) {
      expect(p.max.z, p.name).toBeCloseTo(STABLE_LAYOUT.aisle.z1 + STABLE_LAYOUT.box.wall, 9);
    }
  });

  it('lets the meadow of the yard run on past the corners of the building (no wedge of background)', () => {
    const north = decorParts('low').find((p) => p.name === 'yard.meadow.north');
    const south = decorParts('low').find((p) => p.name === 'yard.meadow.south');
    for (const m of [north, south]) {
      expect(m.min.x).toBeLessThanOrEqual(-0.1);
      expect(m.max.x).toBeGreaterThanOrEqual(3);
    }
    expect(north.min.z).toBeLessThanOrEqual(-4.6);
    expect(north.max.z).toBeCloseTo(-3.6, 9);
    expect(south.min.z).toBeCloseTo(4.1, 9);
    expect(south.max.z).toBeGreaterThanOrEqual(7);
  });

  it('shows another tree at every window of the aisle (height and seed are not the same next to each other)', () => {
    const trees = decorParts('medium').filter((p) => /^tree\./.test(p.name));
    for (let i = 1; i < trees.length; i += 1) {
      const [a, b] = [trees[i - 1], trees[i]];
      expect(a.seed, b.name).not.toBe(b.seed);
      expect(a.max.y, b.name).not.toBeCloseTo(b.max.y, 3);
    }
    expect(new Set(trees.map((p) => p.max.y.toFixed(3))).size).toBeGreaterThan(2);
  });

  it('puts no warm floor spot on the wash bay and none on top of another (no stacked blobs)', () => {
    const glows = decorParts('high').filter((p) => /^glow\.(floor|entrance)/.test(p.name));
    for (const g of glows) expect(g.max.x, g.name).toBeLessThan(STABLE_LAYOUT.washBay.x0);
    for (const a of glows) {
      for (const b of glows) {
        if (a !== b)
          expect(a.max.x <= b.min.x || b.max.x <= a.min.x, `${a.name} ${b.name}`).toBe(true);
      }
    }
  });

  it('lets the yard paving reach the plane of the view outside (no gap that shows the background)', () => {
    const paving = byName('low', 'yard.paving');
    const outlook = stableParts('low').find((p) => p.name === 'entrance.outlook');
    expect(paving.min.x).toBeLessThanOrEqual(outlook.max.x + 1e-9);
  });

  it('surrounds the opening of the entrance with the view outside: no ray from the aisle leaves the world', () => {
    // a camera in the aisle in front of box 1 (x 0.8 .. 3.6, y 1.2 .. 1.8), on the side of the boxes
    // (z 0.3, 0.7) or of the aisle wall (z 3.3 .. 4.0), looks at a slant through the opening (x 0,
    // z 0.5 .. 3.5, y up to 2.9): the first thing behind the wall must always be a part (the hills,
    // the wings, the paving, the meadow, a thing of the yard)
    const parts = [...stableParts('high'), ...decorParts('high')].map((p) => ({
      name: p.name,
      box: new THREE.Box3(
        new THREE.Vector3(p.min.x, p.min.y, p.min.z),
        new THREE.Vector3(p.max.x, p.max.y, p.max.z),
      ),
    }));
    const firstHit = (from, dir) => {
      let best = null;
      for (const { name, box } of parts) {
        const at = new THREE.Ray(from, dir).intersectBox(box, new THREE.Vector3());
        if (at && (!best || at.distanceTo(from) < best.distance)) {
          best = { name, distance: at.distanceTo(from) };
        }
      }
      return best;
    };
    const seen = new Set();
    for (const cx of [0.8, 1.8, 2.7, 3.6]) {
      for (const cz of [0.3, 0.7, 3.3, 3.65, 4.0]) {
        for (const cy of [1.2, 1.5, 1.8]) {
          const cam = new THREE.Vector3(cx, cy, cz);
          for (let z = 0.5; z <= 3.5; z += 0.25) {
            for (let y = 0.1; y <= 2.9; y += 0.4) {
              const dir = new THREE.Vector3(0, y, z).sub(cam).normalize();
              // start behind the outer face of the entrance wall (x = -0.1)
              const from = cam.clone().addScaledVector(dir, (cx + 0.11) / -dir.x);
              if (from.y < 0) continue; // this ray meets the floor of the aisle first
              const hit = firstHit(from, dir);
              expect(hit, `from ${cx} ${cy} ${cz} through z ${z} y ${y}`).not.toBeNull();
              seen.add(hit.name);
            }
          }
        }
      }
    }
    // the wings, the hills and the ground are really what the rays meet
    for (const name of [
      'entrance.outlook',
      'entrance.outlook.north',
      'entrance.outlook.south',
      'yard.paving',
    ]) {
      expect(seen.has(name), name).toBe(true);
    }
  });

  it('shows the view outside through every window to the fixed cameras: no ray through a window leaves the world', () => {
    // the fixed cameras of the pictures of STA-025 (eye, target, vertical fov), each at the aspect
    // of the pictures (1.6) and of a small phone in landscape (568 x 320)
    const poses = [
      { eye: [0.5, 1.7, 3.3], target: [11, 1.3, -0.3], fov: 78 }, // aisle
      { eye: [6.0, 1.6, 2.2], target: [-3.0, 1.0, 2.4], fov: 70 }, // entrance
      {
        eye: [boxLayout(4).x0 + 3.55, 1.45, 3.7],
        target: [boxLayout(4).x0 + 3.55, 1.25, -2],
        fov: 80,
      }, // boxes
      { eye: [26.8, 1.8, 3.4], target: [31, 0.9, 1.8], fov: 75 }, // wash
      ...BOXES.map((b) => {
        const cx = boxLayout(b).center.x;
        return { eye: [cx, 1.6, 3.6], target: [cx, 1.0, -2.0], fov: 62 }; // close-N
      }),
    ];
    const cameras = poses.flatMap(({ eye, target, fov }) =>
      [1.6, 568 / 320].map((aspect) => {
        const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 80);
        cam.position.set(...eye);
        cam.lookAt(...target);
        cam.updateMatrixWorld(true);
        const frustum = new THREE.Frustum().setFromProjectionMatrix(
          new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
        );
        return { from: cam.position.clone(), frustum, name: `${eye} ${fov} ${aspect.toFixed(2)}` };
      }),
    );
    const all = [...stableParts('low'), ...decorParts('low')];
    const outlooks = all
      .filter((p) => /^window\.\d$|^boxWindow\.\d\.outlook$/.test(p.name))
      .map((p) => new THREE.Box3(new THREE.Vector3().copy(p.min), new THREE.Vector3().copy(p.max)));
    expect(outlooks).toHaveLength(17);
    // the openings: the inner and the outer face of the wall (aisle wall z 4.0 .. 4.1, rear wall
    // z -3.5 .. -3.6) and the rectangle of the window
    const openings = [
      ...Array.from({ length: BOX_COUNT + 1 }, (_, i) => {
        const [x0, x1] = aisleWindowX(i);
        return { name: `window.${i}`, x0, x1, y0: 1.5, y1: 2.6, inner: 4.0, outer: 4.1 };
      }),
      ...BOXES.map((b) => {
        const x0 = boxLayout(b).x0;
        return {
          name: `boxWindow.${b}`,
          x0: x0 + BOX_WINDOW.dx0,
          x1: x0 + BOX_WINDOW.dx1,
          y0: BOX_WINDOW.y0,
          y1: BOX_WINDOW.y1,
          inner: -3.5,
          outer: -3.6,
        };
      }),
    ];
    const N = 12;
    const inside = (o, p) =>
      p.x >= o.x0 - 1e-9 && p.x <= o.x1 + 1e-9 && p.y >= o.y0 - 1e-9 && p.y <= o.y1 + 1e-9;
    let rays = 0;
    for (const o of openings) {
      for (const { from, frustum, name } of cameras) {
        for (let i = 0; i <= N; i += 1) {
          for (let j = 0; j <= N; j += 1) {
            const x = o.x0 + ((o.x1 - o.x0) * i) / N;
            const y = o.y0 + ((o.y1 - o.y0) * j) / N;
            const at = new THREE.Vector3(x, y, o.outer);
            const dir = at.clone().sub(from);
            // the ray must come from inside, be seen by the camera and pass the inner face too
            if (Math.sign(dir.z) !== Math.sign(o.outer - from.z) || !frustum.containsPoint(at)) {
              continue;
            }
            const innerAt = from.clone().addScaledVector(dir, (o.inner - from.z) / dir.z);
            if (!inside(o, innerAt)) continue;
            rays += 1;
            const ray = new THREE.Ray(at, dir.normalize());
            expect(
              outlooks.some((box) => ray.intersectsBox(box)),
              `${o.name} from ${name} at x ${x.toFixed(2)} y ${y.toFixed(2)}`,
            ).toBe(true);
          }
        }
      }
    }
    expect(rays).toBeGreaterThan(1000);
  });

  it('puts the same things in every box, the same relative to x0', () => {
    const family = (prefix) =>
      BOXES.map((b) =>
        decorParts('high')
          .filter((p) => new RegExp(`^${prefix}\\.${b}(\\.|$)`).test(p.name))
          .map((p) => [
            p.name.replace(`.${b}`, ''),
            p.material,
            p.shape,
            rel(p.min.x, b),
            rel(p.max.x, b),
            p.min.y,
            p.max.y,
            p.min.z,
            p.max.z,
          ]),
      );
    // the view behind the box window is outside the box: it joins the views of the neighbours (the
    // last one is longer, see the next test), so it is the same in every box only inside the box
    const inBox = (row) => row.filter((p) => p[0] !== 'boxWindow.outlook');
    for (const prefix of ['boxLamp', 'boxWindow', 'straws']) {
      const [first, ...others] = family(prefix).map(inBox);
      expect(first.length, prefix).toBeGreaterThan(0);
      for (const other of others) expect(other, prefix).toEqual(first);
    }
  });

  it('joins the views behind the box windows without a gap, with one ridge of hills on every level', () => {
    for (const level of LEVELS) {
      const views = BOXES.map((b) => byName(level, `boxWindow.${b}.outlook`));
      for (let i = 0; i + 1 < views.length; i += 1) {
        expect(views[i].max.x, views[i].name).toBe(views[i + 1].min.x);
        expect(Boolean(views[i].mirror)).not.toBe(Boolean(views[i + 1].mirror));
      }
      for (const [b, view] of views.entries()) {
        // the view covers its window with room for a slanted look
        expect(view.min.x, view.name).toBeLessThan(boxLayout(b + 1).x0 + BOX_WINDOW.dx0 - 1);
        expect(view.max.x, view.name).toBeGreaterThan(boxLayout(b + 1).x0 + BOX_WINDOW.dx1 + 1);
        // the near ridge would stand below the window (the hills reach 0.18 of the height)
        expect(view.ridges, view.name).toBe(1);
        expect(view.min.y + 0.18 * (view.max.y - view.min.y)).toBeLessThan(BOX_WINDOW.y0);
      }
    }
  });
});

describe('free spaces', () => {
  it('lets no part of any level break a rule of the free aisle, box, wall, wash bay or yard', () => {
    for (const level of LEVELS) {
      for (const p of decorParts(level))
        expect(partViolations(p), `${level} ${p.name}`).toEqual([]);
    }
  });

  it('finds the violations that it is for', () => {
    const box = (min, max) => ({
      min: { x: min[0], y: min[1], z: min[2] },
      max: { x: max[0], y: max[1], z: max[2] },
    });
    expect(partViolations(box([10, 1, 2], [10.2, 1.2, 2.2]))).toContain('aisle');
    expect(partViolations(box([10, 0, 1], [10.2, 0.01, 2.2]))).not.toContain('aisle');
    expect(partViolations(box([10, 2.7, 1], [10.2, 3, 2.2]))).not.toContain('aisle');
    expect(partViolations(box([2.7, 1, 3.8], [3, 1.4, 4]))).toContain('aisle'); // z 3.8 < 3.85
    expect(partViolations(box([9.6, 1, 3.86], [9.7, 1.4, 4]))).toContain('wall'); // not between windows
    expect(partViolations(box([10, 1, 3.86], [10.3, 1.4, 4]))).toEqual([]); // gap 2: 9.8 .. 12.0
    expect(partViolations(box([13.5, 1, 3.9], [13.6, 1.4, 4]))).toEqual([]); // gap 3
    expect(partViolations(box([1.5, 1, 3.9], [1.6, 1.4, 4]))).toContain('wall'); // before a box camera
    expect(partViolations(box([1.5, 1, 3.96], [1.6, 1.4, 4]))).not.toContain('wall');
    expect(partViolations(box([0.5, 0.1, -3.5], [0.9, 0.5, -3.1]))).toContain('box'); // on the floor
    expect(partViolations(box([0.2, 1, -3.5], [0.6, 1.4, -3.4]))).toContain('box'); // head space
    expect(partViolations(box([2, 1, -3.5], [2.1, 1.4, -3.4]))).toContain('box'); // not flush
    expect(partViolations(box([2, 2.5, -3.5], [2.1, 2.9, -3.4]))).not.toContain('box'); // over 2.4 m
    expect(partViolations(box([3.7, 1, 0.02], [4, 1.5, 0.14]))).toContain('front'); // in the grid band
    expect(partViolations(box([3.7, 0.5, 0.02], [4, 1, 0.14]))).not.toContain('front'); // on the plate
    expect(partViolations(box([4.8, 0.5, 0.02], [5.1, 1, 0.14]))).toContain('front'); // not on the plate
    expect(partViolations(box([3.7, 0.5, 0.02], [4, 1, 0.3]))).toContain('front'); // too deep
    expect(partViolations(box([4.1, 1.9, 0.01], [4.2, 2.1, 0.09]))).not.toContain('front'); // the board
    expect(partViolations(box([31, 0.5, 1.8], [31.2, 0.9, 2.2]))).toContain('wash');
    expect(partViolations(box([-1, 0.5, 1.8], [-0.8, 0.9, 2.2]))).toContain('yard');
    expect(partViolations(box([-1, -0.1, 1.8], [-0.8, 0, 2.2]))).toEqual([]); // flat paving
  });

  it('keeps the yard free for the way of the arrival and the opening of the entrance', () => {
    expect(YARD_FREE).toHaveLength(2);
    for (const level of ['medium', 'high']) {
      for (const p of decorParts(level).filter((q) => q.min.x < 0 && q.max.y > 0.02)) {
        for (const r of YARD_FREE) {
          const inside =
            p.min.x <= r.max.x &&
            p.max.x >= r.min.x &&
            p.min.y <= r.max.y &&
            p.max.y >= r.min.y &&
            p.min.z <= r.max.z &&
            p.max.z >= r.min.z;
          expect(inside, `${level} ${p.name}`).toBe(false);
        }
      }
    }
  });

  it('puts nothing operable in or on a box: no hay, water, food, blanket, saddle, tack or tool', () => {
    const banned =
      /hay|water|feed|food|blanket|saddle|bridle|pitchfork|fork|broom|shovel|sponge|brush/i;
    for (const p of decorParts('high')) {
      const inBox = p.max.z <= 0 && p.min.z >= -3.5 && p.max.x <= 28.8;
      if (inBox) {
        expect(p.name, p.name).not.toMatch(banned);
        expect(['bales', 'glow']).not.toContain(p.material);
      }
    }
    for (const p of frontDecorParts()) expect(p.name).not.toMatch(banned);
  });

  it('keeps the tools of the aisle wall, the wheelbarrow and the bales out of every close view of a box', () => {
    const parts = decorParts('high').filter(
      (p) => p.name === 'toolRack.4' || p.name === 'wheelbarrow' || p.material === 'bales',
    );
    expect(parts.length).toBe(8);
    const corners = (p) =>
      [p.min.x, p.max.x].flatMap((x) =>
        [p.min.y, p.max.y].flatMap((y) =>
          [p.min.z, p.max.z].map((z) => new THREE.Vector3(x, y, z)),
        ),
      );
    for (const [w, h] of [
      [568, 320],
      [1280, 800],
    ]) {
      for (const fov of [58, 62]) {
        for (const b of BOXES) {
          const cx = boxLayout(b).center.x;
          for (const y of [1.3, 1.7]) {
            for (const z of [2.5, 3.9]) {
              const cam = new THREE.PerspectiveCamera(fov, w / h, 0.1, 80);
              cam.position.set(cx, y, z);
              cam.lookAt(cx, 1.0, -2.0);
              cam.updateMatrixWorld(true);
              const frustum = new THREE.Frustum().setFromProjectionMatrix(
                new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
              );
              for (const p of parts) {
                const box = new THREE.Box3().setFromPoints(corners(p));
                expect(frustum.intersectsBox(box), `box ${b} ${p.name} ${w}x${h} ${fov}`).toBe(
                  false,
                );
              }
            }
          }
        }
      }
    }
  });

  it('leaves the sight lines from the cameras of the aisle to the horse and the bars of every box free', () => {
    // The cameras of the tests of STA-012: x in the middle of the box, y 1.3 or 1.7, z 2.5 or 3.9.
    // The targets: the body and the head of the horse at its place and the grid band of the front.
    const parts = decorParts('high').filter((p) => p.max.y > 0.02);
    const hits = (from, to, p) => {
      const box = new THREE.Box3(
        new THREE.Vector3(p.min.x, p.min.y, p.min.z),
        new THREE.Vector3(p.max.x, p.max.y, p.max.z),
      );
      const ray = new THREE.Ray(from, to.clone().sub(from).normalize());
      const at = ray.intersectBox(box, new THREE.Vector3());
      return at !== null && at.distanceTo(from) < from.distanceTo(to) - 1e-6;
    };
    for (const b of BOXES) {
      const l = boxLayout(b);
      const place = l.place.horse;
      const targets = [];
      for (const dx of [-1.2, -0.8, -0.4, 0, 0.4, 0.8]) {
        for (const y of [0.4, 0.9, 1.4, 1.65]) {
          targets.push(new THREE.Vector3(place.x + dx, y, place.z));
        }
      }
      for (let u = 0.15; u < 3.5; u += 0.3) {
        for (const y of [1.3, 1.75, 2.15]) targets.push(new THREE.Vector3(l.x0 + u, y, 0.03));
      }
      for (const y of [1.3, 1.7]) {
        for (const z of [2.5, 3.9]) {
          const from = new THREE.Vector3(l.center.x, y, z);
          for (const to of targets) {
            for (const p of parts) {
              expect(
                hits(from, to, p),
                `box ${b} ${p.name} from ${from.toArray()} to ${to.toArray()}`,
              ).toBe(false);
            }
          }
        }
      }
    }
  });

  it('shows the bales to the arrival camera of the entrance', () => {
    const cam = new THREE.PerspectiveCamera(70, 1.6, 0.1, 80);
    cam.position.set(6.0, 1.6, 2.2);
    cam.lookAt(-3, 1.0, 2.4);
    cam.updateMatrixWorld(true);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
    const seen = decorParts('medium').filter((p) =>
      frustum.intersectsBox(
        new THREE.Box3(
          new THREE.Vector3(p.min.x, p.min.y, p.min.z),
          new THREE.Vector3(p.max.x, p.max.y, p.max.z),
        ),
      ),
    );
    expect(seen.some((p) => p.name.startsWith('bale.'))).toBe(true);
  });

  it('shows both flower pots through the opening of the entrance camera', () => {
    const cam = new THREE.PerspectiveCamera(70, 1.6, 0.1, 80);
    cam.position.set(6.0, 1.6, 2.2);
    cam.lookAt(-3, 1.0, 2.4);
    cam.updateMatrixWorld(true);
    const ndc = (x, y, z) => new THREE.Vector3(x, y, z).project(cam);
    const range = (pts) => {
      const xs = pts.map((v) => v.x);
      const ys = pts.map((v) => v.y);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    };
    // the opening as seen from the camera: the inner edge of the wall (x = -0.1) is the narrow one
    const hole = range(
      [-0.1, 0].flatMap((x) => [0.5, 3.5].flatMap((z) => [0, 3.0].map((y) => ndc(x, y, z)))),
    );
    const narrow = range([0.5, 3.5].flatMap((z) => [0, 3.0].map((y) => ndc(-0.1, y, z))));
    const pots = decorParts('medium').filter((p) => /^planter\./.test(p.name));
    expect(pots).toHaveLength(2);
    for (const p of pots) {
      const box = range(
        [p.min.x, p.max.x].flatMap((x) =>
          [p.min.y, p.max.y].flatMap((y) => [p.min.z, p.max.z].map((z) => ndc(x, y, z))),
        ),
      );
      const w =
        Math.min(box.x1, Math.min(hole.x1, narrow.x1)) -
        Math.max(box.x0, Math.max(hole.x0, narrow.x0));
      expect(w / (box.x1 - box.x0), p.name).toBeGreaterThan(0.9);
    }
  });
});

describe('front decoration', () => {
  const front = frontDecorParts();
  const get = (name) => front.find((p) => p.name === name);

  it('has the name board, the hook and the halter, all prio A, relative to x0 = 0', () => {
    expect(front.map((p) => p.name)).toEqual(['nameBoard', 'hook', 'halter']);
    for (const p of front) expect(p.prio).toBe('A');
    expect(Object.isFrozen(front)).toBe(true);
  });

  it('keeps everything on the left plate and in front of it by at most 0.15 m', () => {
    const plate = boxLayout(1).front.plates[0];
    for (const p of front) {
      expect(p.min.x, p.name).toBeGreaterThanOrEqual(plate.x0);
      expect(p.max.x, p.name).toBeLessThanOrEqual(plate.x1);
      expect(p.min.z, p.name).toBeGreaterThanOrEqual(STABLE_LAYOUT.front.thickness - 1e-9);
      expect(p.max.z, p.name).toBeLessThanOrEqual(0.15);
    }
  });

  it('puts only the name board into the grid band between 1.2 and 2.2 m', () => {
    for (const p of front) {
      if (p.name !== 'nameBoard') expect(p.max.y, p.name).toBeLessThanOrEqual(1.2);
    }
  });

  it('puts the board into the free window of the head, behind the sign anchor, centred on it', () => {
    const board = get('nameBoard');
    const sign = boxLayout(1).sign;
    expect(board.min.x).toBeGreaterThanOrEqual(BOARD_WINDOW.dx0);
    expect(board.max.x).toBeLessThanOrEqual(BOARD_WINDOW.dx1 + 1e-9);
    expect(board.min.y).toBeGreaterThanOrEqual(BOARD_WINDOW.y0);
    expect(board.max.y).toBeLessThanOrEqual(BOARD_WINDOW.y1 + 1e-9);
    expect(board.max.z).toBeLessThan(BOARD_WINDOW.zMax);
    expect(board.max.z).toBeLessThan(sign.z);
    expect((board.min.x + board.max.x) / 2).toBeCloseTo(sign.x, 9);
    expect(board.max.x - board.min.x).toBeCloseTo(0.24, 9);
  });

  it('breaks no rule of the fronts at any box', () => {
    for (let b = 1; b <= STABLE_LAYOUT.box.count; b += 1) {
      const x0 = boxLayout(b).x0;
      for (const p of front) {
        const moved = {
          min: { ...p.min, x: p.min.x + x0 },
          max: { ...p.max, x: p.max.x + x0 },
        };
        expect(partViolations(moved), `box ${b} ${p.name}`).toEqual([]);
      }
    }
  });

  it('has eight different accent colours for the halters', () => {
    expect(HALTER_COLORS).toHaveLength(8);
    expect(new Set(HALTER_COLORS).size).toBe(8);
    expect(Object.isFrozen(HALTER_COLORS)).toBe(true);
  });
});
