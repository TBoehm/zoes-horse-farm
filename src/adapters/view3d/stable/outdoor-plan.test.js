// The yard of STA-028: the geometry of the parts, the free ground of the led pairs, the box of the
// camera, and that no ray of a camera in the yard or in the aisle ends in the background.
import { describe, expect, it } from 'vitest';
import { hitBoxes, hitTriangles, lookDirection } from '../../../../tests/support/ray-cast.js';
import { decorParts } from './decor-plan.js';
import {
  FEED_STAND,
  LEAD_FREE,
  STABLE_LAYOUT,
  YARD,
  YARD_CAMERA,
  leadFreeOverlaps,
  stableParts,
} from './layout.js';
import {
  OUTDOOR_COLORS,
  PORTIONS,
  groundHeight,
  outdoorGeometry,
  outdoorParts,
  outdoorSolids,
} from './outdoor-plan.js';
import { STABLE_LIMITS } from './stable-budget.js';

const LEVELS = ['low', 'medium', 'high'];
const inside = (v, [a, b], margin = 0) => v >= a + margin && v <= b - margin;

describe('YARD', () => {
  it('lays the round inside the fence, the island inside the round and the lane on the line of the entrance', () => {
    const { fence, island, ring, lane, gate, paving } = YARD;
    expect(ring.x - ring.sandOuter).toBeGreaterThan(fence.x0);
    expect(ring.z + ring.sandOuter).toBeLessThan(fence.z1);
    expect(ring.z - ring.sandOuter).toBeGreaterThan(fence.z0);
    expect(island.radius).toBeLessThan(ring.sandInner);
    expect(ring.sandInner).toBeLessThan(ring.radius);
    expect(ring.radius).toBeLessThan(ring.sandOuter);
    // the lane runs on the line of the aisle through the opening and meets the round at its south point
    expect(lane.z).toBe(STABLE_LAYOUT.aisle.entrance.z);
    expect(ring.z + ring.radius).toBeCloseTo(lane.z, 9);
    expect(lane.xEnd).toBeCloseTo(ring.x, 9);
    expect(lane.z - lane.halfWidth).toBeGreaterThan(0.5);
    expect(lane.z + lane.halfWidth).toBeLessThan(3.5);
    // the way to the gate leaves the round at its west point and reaches the gate in the north fence
    expect(gate.path.x).toBeCloseTo(ring.x - ring.radius, 9);
    expect(gate.z).toBe(fence.z0);
    expect(gate.x - gate.width / 2).toBeGreaterThan(fence.x0);
    expect(paving.x1).toBe(0);
  });

  it('keeps the ground of the led pairs inside the sand of the round, the lane and the way to the gate', () => {
    const [ring] = LEAD_FREE.rings;
    expect(ring.r0).toBeGreaterThanOrEqual(YARD.ring.sandInner);
    expect(ring.r1).toBeLessThanOrEqual(YARD.ring.sandOuter);
    const [lane, gatePath] = LEAD_FREE.rects;
    expect(lane.z0).toBeGreaterThanOrEqual(YARD.lane.z - YARD.lane.halfWidth);
    expect(lane.z1).toBeLessThanOrEqual(YARD.lane.z + YARD.lane.halfWidth);
    expect(gatePath.x0).toBeGreaterThanOrEqual(YARD.gate.path.x - YARD.gate.path.halfWidth);
    expect(gatePath.x1).toBeLessThanOrEqual(YARD.gate.path.x + YARD.gate.path.halfWidth);
    // under the opening of the entrance (y up to 3.0)
    expect(LEAD_FREE.height).toBeLessThan(3.0);
  });

  it('keeps the box of the camera inside the fence and in front of the building', () => {
    const { fence } = YARD;
    expect(YARD_CAMERA.x[0]).toBeGreaterThanOrEqual(fence.x0 + 0.8);
    expect(YARD_CAMERA.x[1]).toBeLessThanOrEqual(-1.2);
    expect(YARD_CAMERA.z[0]).toBeGreaterThanOrEqual(fence.z0 + 0.8);
    expect(YARD_CAMERA.z[1]).toBeLessThanOrEqual(fence.z1 - 0.8);
  });
});

describe('outdoorParts', () => {
  it('has the same parts for the same level and a few more trees on the higher levels', () => {
    for (const level of LEVELS) expect(outdoorParts(level)).toBe(outdoorParts(level));
    const trees = (level) => outdoorParts(level).filter((p) => p.kind === 'tree').length;
    expect(trees('low')).toBeLessThanOrEqual(trees('medium'));
    expect(trees('medium')).toBeLessThanOrEqual(trees('high'));
  });

  it('has the round, the island with its tree, the lane, the way to the gate, the fence, the gate, the building and the backdrop', () => {
    const names = outdoorParts('low').map((p) => p.name);
    for (const name of [
      'ground',
      'yard.paving',
      'yard.lane',
      'yard.ring',
      'yard.gatePath',
      'island',
      'island.tree',
      'gate.post.0',
      'gate.post.1',
      'building.gable',
      'building.roof',
      'building.north.lower',
      'building.south.upper',
      'backdrop',
      'backdrop.dome',
    ]) {
      expect(names, name).toContain(name);
    }
    expect(names.some((n) => n.startsWith('fence.'))).toBe(true);
    expect(names.some((n) => n.startsWith('tree.'))).toBe(true);
  });

  // the one exception is the feeding place of the stable (STA-032b, rule 46): parts named `feed.*`
  it('does not look like a paddock: no horses, no hay, no water, no shelter, no gate into the meadow, only the feeding place', () => {
    for (const level of LEVELS) {
      for (const p of outdoorParts(level)) {
        if (/^feed\./.test(p.name)) continue;
        expect(p.name, p.name).not.toMatch(/horse|pony|hay|feed|trough|water|shelter|stand/i);
      }
      // the one gate leads to the riding arena (north fence); the fence of the sides has no gap
      const gates = outdoorParts(level).filter((p) => /^gate\.post/.test(p.name));
      expect(gates).toHaveLength(2);
      for (const g of gates) expect(g.min.z).toBeCloseTo(YARD.gate.z - 0.1, 9);
      const rails = outdoorParts(level).filter((p) => /^fence\.(west|south)\.rail/.test(p.name));
      expect(rails.length).toBeGreaterThan(0);
    }
  });

  it('shows of the riding arena only the gate, a piece of fence and the sand', () => {
    const arenaParts = outdoorParts('high').filter((p) => p.min.z < YARD.gate.z - 0.6);
    for (const p of arenaParts) {
      expect(p.name, p.name).toMatch(/^(arena\.|fence\.arena|gate\.leaf|ground|backdrop|tree\.)/);
    }
  });
});

describe('the free ground (LEAD_FREE) and the box of the camera (YARD_CAMERA)', () => {
  const solids = (level) => outdoorSolids(level);

  it('has no solid part of the yard on the ground of the led pairs', () => {
    for (const level of LEVELS) {
      for (const p of solids(level)) {
        expect(leadFreeOverlaps(p), `${level} ${p.name}`).toBe(false);
      }
    }
  });

  it('has no part of the stable or its decoration on the ground of the led pairs', () => {
    for (const level of LEVELS) {
      for (const p of [...stableParts(level), ...decorParts(level)]) {
        // the building is not in front of the entrance (x > 0 inside, the front wall around the opening)
        expect(leadFreeOverlaps(p), `${level} ${p.name}`).toBe(false);
      }
    }
  });

  it('has nothing solid in the box of the camera and none of its keep-out discs reaching a part', () => {
    for (const level of LEVELS) {
      for (const p of solids(level)) {
        const hit =
          p.min.x <= YARD_CAMERA.x[1] + 0.3 &&
          p.max.x >= YARD_CAMERA.x[0] - 0.3 &&
          p.min.z <= YARD_CAMERA.z[1] + 0.3 &&
          p.max.z >= YARD_CAMERA.z[0] - 0.3 &&
          p.max.y >= YARD_CAMERA.y[0] - 0.3 &&
          p.min.y <= YARD_CAMERA.y[1] + 0.3;
        const keep = YARD_CAMERA.keepOut.some(
          (d) =>
            Math.hypot(
              Math.max(p.min.x - d.x, 0, d.x - p.max.x),
              Math.max(p.min.z - d.z, 0, d.z - p.max.z),
            ) < d.r,
        );
        // the island, its tree, the roof's hull and the building are not in the box either
        if (!hit) continue;
        expect(keep, `${level} ${p.name}`).toBe(true);
      }
    }
  });

  it('keeps the box of the camera at least 1 m inside the backdrop', () => {
    const b = YARD.backdrop;
    for (const x of YARD_CAMERA.x) {
      for (const z of YARD_CAMERA.z) {
        expect(Math.hypot(x - b.x, z - b.z)).toBeLessThan(b.radius - 1);
      }
    }
  });
});

describe('the mesh', () => {
  it('stays within the triangle limit of the level and does not use more than the level above', () => {
    let before = 0;
    for (const level of LEVELS) {
      const { triangles } = outdoorGeometry(level);
      expect(triangles, level).toBeLessThanOrEqual(STABLE_LIMITS[level].outdoorTriangles);
      expect(triangles, level).toBeGreaterThanOrEqual(before);
      before = triangles;
    }
  });

  it('has finite positions, unit normals that agree with the winding and colours in 0..1', () => {
    for (const level of LEVELS) {
      const { position: p, normal: n, color: c, triangles } = outdoorGeometry(level);
      expect(p.length).toBe(triangles * 9);
      expect(n.length).toBe(triangles * 9);
      expect(c.length).toBe(triangles * 9);
      let bad = 0;
      for (let t = 0; t < triangles; t += 1) {
        const i = t * 9;
        const e1 = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
        const e2 = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
        const cr = [
          e1[1] * e2[2] - e1[2] * e2[1],
          e1[2] * e2[0] - e1[0] * e2[2],
          e1[0] * e2[1] - e1[1] * e2[0],
        ];
        const along = cr[0] * n[i] + cr[1] * n[i + 1] + cr[2] * n[i + 2];
        if (!(along > 0)) bad += 1;
        expect(Math.hypot(n[i], n[i + 1], n[i + 2])).toBeCloseTo(1, 4);
      }
      expect(bad, level).toBe(0);
      expect(p.every(Number.isFinite)).toBe(true);
      expect(c.every((v) => v >= 0 && v <= 1.0001)).toBe(true);
    }
  });

  it('lays the meadow flat inside the backdrop and a little higher at its foot', () => {
    expect(groundHeight(YARD.ring.x, YARD.ring.z)).toBe(0);
    expect(groundHeight(YARD.fence.x0, YARD.fence.z0)).toBe(0);
    const b = YARD.backdrop;
    expect(groundHeight(b.x + b.radius, b.z)).toBeGreaterThan(0.2);
    expect(groundHeight(b.x + b.radius, b.z)).toBeLessThan(1.2);
  });

  it('colours the meadow with the lawn colour of the stable decoration', () => {
    expect(OUTDOOR_COLORS.grass).toBe(0x7fae62);
  });
});

describe('no background', () => {
  /** What a ray meets first: the mesh of the yard or a box of the stable. */
  function seen(level, origin, dir) {
    const mesh = outdoorGeometry(level);
    const boxes = [...stableParts(level), ...decorParts(level)];
    return Math.min(hitTriangles(mesh, origin, dir), hitBoxes(boxes, origin, dir));
  }

  it('ends every ray of a camera in the box of the yard on the ground, the building, a part or the backdrop', () => {
    for (const level of LEVELS) {
      let rays = 0;
      for (const x of [-15.5, -12, -8, -4, -1.4]) {
        for (const z of [-7.5, -4, 0, 4, 8.5]) {
          for (const y of [1.0, 1.7, 2.4]) {
            for (let yaw = 0; yaw < 360; yaw += 12) {
              for (const pitch of [-35, -15, 0, 15, 30, 55]) {
                const dir = lookDirection((yaw * Math.PI) / 180, (pitch * Math.PI) / 180);
                const d = seen(level, [x, y, z], dir);
                rays += 1;
                expect(
                  Number.isFinite(d),
                  `${level} ${x} ${y} ${z} yaw ${yaw} pitch ${pitch}`,
                ).toBe(true);
              }
            }
          }
        }
      }
      expect(rays).toBeGreaterThan(1000);
    }
  });

  it('shows the yard and the backdrop to a camera in the aisle that looks through the opening at a slant', () => {
    for (const level of LEVELS) {
      for (const cx of [0.8, 1.8, 3.6]) {
        for (const cz of [0.3, 0.7, 3.3, 3.8]) {
          for (const cy of [1.2, 1.6, 1.8]) {
            for (let z = 0.5; z <= 3.5; z += 0.25) {
              for (let y = 0.1; y <= 2.9; y += 0.4) {
                const from = [cx, cy, cz];
                const dir = [-cx, y - cy, z - cz];
                const len = Math.hypot(...dir);
                const unit = dir.map((v) => v / len);
                // start behind the outer face of the entrance wall (x = -0.1)
                const t = (cx + 0.11) / -unit[0];
                const origin = from.map((v, i) => v + unit[i] * t);
                if (origin[1] < 0) continue;
                const d = seen(level, origin, unit);
                expect(
                  Number.isFinite(d),
                  `${level} from ${cx} ${cy} ${cz} through z ${z} y ${y}`,
                ).toBe(true);
              }
            }
          }
        }
      }
    }
  });
});

describe('the gate path and the lane are sand', () => {
  it('has a sand part under every point of the ring, the lane and the way to the gate', () => {
    const parts = outdoorParts('low');
    const names = new Set(parts.filter((p) => p.flat).map((p) => p.name));
    for (const n of ['yard.ring', 'yard.lane', 'yard.gatePath', 'arena.sand', 'yard.paving']) {
      expect(names.has(n), n).toBe(true);
    }
    const lane = parts.find((p) => p.name === 'yard.lane');
    expect(lane.max.x).toBeCloseTo(YARD.paving.x0, 9);
    expect(inside(lane.min.z, [0.5, 3.5])).toBe(true);
  });
});

describe('the feeding place (STA-032b, rule 46)', () => {
  const feedParts = (level) => outdoorSolids(level).filter((p) => /^feed\./.test(p.name));

  it('stands on the yard next to the lane, inside the fence, in front of the building and out of the way', () => {
    const { fence, lane } = YARD;
    for (const level of LEVELS) {
      const parts = feedParts(level);
      expect(parts.length, level).toBeGreaterThanOrEqual(10);
      for (const p of parts) {
        expect(p.min.x, p.name).toBeGreaterThan(fence.x0);
        expect(p.max.x, p.name).toBeLessThan(-0.1);
        expect(p.min.z, p.name).toBeGreaterThan(lane.z + lane.halfWidth);
        expect(p.max.z, p.name).toBeLessThan(fence.z1);
        // the way of the pairs and the ground of the others stay free of it (also tested for all solids)
        expect(leadFreeOverlaps(p), `${level} ${p.name}`).toBe(false);
      }
    }
  });

  it('has a trough at the height of a manger and a roof high above the raised head of a horse', () => {
    const parts = feedParts('low');
    const roof = parts.find((p) => p.name === 'feed.roof');
    expect(roof.min.y).toBeGreaterThanOrEqual(2.2);
    expect(roof.max.x - roof.min.x).toBeGreaterThan(FEED_STAND.trough.length);
    const walls = parts.filter((p) => p.name.startsWith('feed.trough.wall'));
    expect(walls).toHaveLength(4);
    for (const w of walls) expect(w.max.y).toBeCloseTo(FEED_STAND.trough.rim, 9);
    // the pair that stands there is not under the roof: it begins in front of the forelegs
    expect(roof.min.z).toBeGreaterThan(LEAD_FREE.rects.at(-1).z1);
  });

  it('shows the portion of each kind in the trough in a colour of its own, with the same triangles', () => {
    for (const level of LEVELS) {
      const plain = outdoorGeometry(level);
      const colours = new Set();
      let triangles = null;
      for (const kind of PORTIONS) {
        const mesh = outdoorGeometry(level, { portion: kind });
        expect(mesh.triangles, `${level} ${kind}`).toBeGreaterThan(plain.triangles);
        expect(mesh.triangles, `${level} ${kind}`).toBeLessThanOrEqual(
          STABLE_LIMITS[level].outdoorTriangles,
        );
        triangles ??= mesh.triangles;
        expect(mesh.triangles).toBe(triangles);
        colours.add(mesh.color.slice(-9).join(','));
        // the same object for the same level and kind
        expect(outdoorGeometry(level, { portion: kind })).toBe(mesh);
      }
      expect(colours.size).toBe(PORTIONS.length);
      expect(outdoorGeometry(level, { portion: 'carrot' })).toBe(plain);
      expect(outdoorGeometry(level, { portion: null })).toBe(plain);
    }
  });

  it('lies inside the bowl of the trough', () => {
    for (const kind of PORTIONS) {
      const mesh = outdoorGeometry('low', { portion: kind });
      const t = FEED_STAND.trough;
      const p = mesh.position;
      for (let i = p.length - 9 * 20; i < p.length; i += 3) {
        expect(Math.abs(p[i] - FEED_STAND.x)).toBeLessThanOrEqual(t.length / 2);
        expect(Math.abs(p[i + 2] - t.z)).toBeLessThanOrEqual(t.depth / 2);
        expect(p[i + 1]).toBeLessThanOrEqual(t.rim);
      }
    }
  });
});
