// The yard of STA-028: the geometry of the parts, the free ground of the led pairs, the box of the
// camera, and that no ray of a camera in the yard or in the aisle ends in the background.
import { describe, expect, it } from 'vitest';
import { hitBoxes, hitTriangles, lookDirection } from '../../../../tests/support/ray-cast.js';
import { decorParts } from './decor-plan.js';
import {
  FEED_STAND,
  LEAD_FREE,
  PASTURE,
  STABLE_LAYOUT,
  YARD,
  YARD_CAMERA,
  leadFreeOverlaps,
  stableParts,
} from './layout.js';
import {
  BLOB_WOBBLE,
  OUTDOOR_COLORS,
  PORTIONS,
  groundHeight,
  hillHeights,
  outdoorGeometry,
  outdoorParts,
  outdoorSolids,
  partsGeometry,
} from './outdoor-plan.js';
import { CAMERA_FOV, FULL_VIEW, pastureShot } from './stable-camera.js';
import { STABLE_LIMITS } from './stable-budget.js';

const LEVELS = ['low', 'medium', 'high'];
const WHOLE = (w, h) => ({ x: 0, y: 0, width: w, height: h, viewWidth: w, viewHeight: h });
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
      // the hedges and trees behind the fence of the pasture (STA-033d) lie in the same band of the map
      expect(p.name, p.name).toMatch(
        /^(arena\.|fence\.arena|gate\.leaf|ground|backdrop|tree\.|hedge\.)/,
      );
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

// --- STA-033d: what the pasture view shows beyond the fence (rule 42) ------------------------------------------------

const luma = (hex) =>
  0.299 * ((hex >> 16) & 255) + 0.587 * ((hex >> 8) & 255) + 0.114 * (hex & 255);

describe('the fence of the yard shows wood (STA-033d)', () => {
  // the piece of the east fence of the yard that is the west fence of the pasture (from the north corner of the
  // yard to the building) belongs to this mesh: only its colours change, no part is added
  it.each(LEVELS)(
    'gives every post two tones, a lighter cut on top, and the rails tones on %s',
    (level) => {
      const posts = outdoorParts(level).filter((p) => /^fence\..*\.post\./.test(p.name));
      expect(posts.length).toBeGreaterThan(10);
      for (const p of posts) {
        expect(p.color, p.name).not.toBe(p.topColor);
        expect(luma(p.topColor), p.name).toBeGreaterThan(luma(p.color));
      }
      const east = outdoorParts(level).filter((p) => p.name.startsWith('fence.east.north.'));
      expect(east.length).toBeGreaterThan(0);
      const rails = east.filter((p) => p.name.includes('.rail.'));
      expect(new Set(rails.map((r) => r.color)).size).toBeGreaterThanOrEqual(2);
    },
  );

  it('has as many parts and triangles in the fence of the yard as before the new colours', () => {
    // measured before STA-033d (posts: 5 faces, rails: 3 faces; the same list of runs)
    const expected = {
      low: { west: 142, north: 130, east: 108, south: 142 },
      medium: { west: 186, north: 152, east: 108, south: 164 },
      high: { west: 208, north: 152, east: 108, south: 186 },
    };
    for (const level of LEVELS) {
      for (const [side, triangles] of Object.entries(expected[level])) {
        const parts = outdoorParts(level).filter((p) => p.name.startsWith(`fence.${side}.`));
        expect(partsGeometry(parts, level).triangles, `${level} ${side}`).toBe(triangles);
      }
    }
  });
});

describe('the tree, the hedges and the hills round the pasture (STA-033d, rule 42)', () => {
  const a = PASTURE.area;
  const B = YARD.backdrop;
  const hedges = (level) => outdoorParts(level).filter((p) => p.name.startsWith('hedge.'));

  it.each(LEVELS)(
    'stands the shade tree outside the fence with its crown over the grass, 3 m up, on %s',
    (level) => {
      const tree = outdoorParts(level).find((p) => p.name === 'tree.shade');
      expect(tree).toBeDefined();
      expect(tree.trunk.x - tree.trunk.radius).toBeGreaterThan(a.x1);
      expect(tree.crownMinY).toBeGreaterThanOrEqual(PASTURE.tree.minCrownY);
      // from the real triangles: nothing of the crown (what is not the trunk) is lower than 3 m, and it reaches over the grass
      const g = partsGeometry([tree], level);
      let lowest = Infinity;
      let overGrass = false;
      for (let i = 0; i < g.position.length; i += 3) {
        const [x, y, z] = [g.position[i], g.position[i + 1], g.position[i + 2]];
        if (Math.hypot(x - tree.trunk.x, z - tree.trunk.z) <= tree.trunk.radius + 0.05) continue;
        lowest = Math.min(lowest, y);
        if (x < a.x1 && y >= 3) overGrass = true;
      }
      expect(lowest).toBeGreaterThanOrEqual(PASTURE.tree.minCrownY - 0.05);
      expect(overGrass).toBe(true);
      expect(tree.crownMinY).toBeCloseTo(
        Math.min(...PASTURE.tree.crown.map((b) => b.y - b.ry * BLOB_WOBBLE)),
        9,
      );
    },
  );

  it.each(LEVELS)(
    'has hedges with gaps behind the north and the east fence, outside it, inside the backdrop on %s',
    (level) => {
      const list = hedges(level);
      const north = list.filter((p) => p.name.startsWith('hedge.north.'));
      const east = list.filter((p) => p.name.startsWith('hedge.east.'));
      expect(north.length).toBeGreaterThanOrEqual(PASTURE.surround.north.spans.length);
      expect(east.length).toBeGreaterThanOrEqual(PASTURE.surround.east.spans.length);
      for (const p of north) expect(p.max.z, p.name).toBeLessThan(a.z0);
      for (const p of east) expect(p.min.x, p.name).toBeGreaterThan(a.x1);
      for (const p of list) {
        const [lowH, highH] = PASTURE.surround.hedgeHeight[p.name.split('.')[1]];
        expect(p.max.y, p.name).toBeLessThanOrEqual(highH + 1e-9);
        expect(p.max.y, p.name).toBeGreaterThanOrEqual(lowH - 1e-9);
        for (const [x, z] of [
          [p.min.x, p.min.z],
          [p.max.x, p.max.z],
          [p.min.x, p.max.z],
          [p.max.x, p.min.z],
        ]) {
          expect(Math.hypot(x - B.x, z - B.z), p.name).toBeLessThan(B.radius);
        }
        expect(leadFreeOverlaps(p), p.name).toBe(false);
      }
      // gaps: between the hedges along each fence there is room to look through (at least two)
      const gapsOf = (side, key) => {
        const spans = [...side.map((p) => [p.min[key], p.max[key]])].sort((m, n) => m[0] - n[0]);
        return spans.slice(1).filter(([from], i) => from - spans[i][1] > 0.5).length;
      };
      expect(gapsOf(north, 'x')).toBeGreaterThanOrEqual(2);
      expect(gapsOf(east, 'z')).toBeGreaterThanOrEqual(1);
      // more pieces on the higher levels, the same spans
      expect(hedges('low').length).toBeLessThanOrEqual(hedges('high').length);
    },
  );

  describe('the shape of a hedge', () => {
    const vertices = (p) => {
      const g = partsGeometry([p], 'low');
      return Array.from({ length: g.position.length / 3 }, (_, i) => ({
        x: g.position[i * 3],
        y: g.position[i * 3 + 1],
        z: g.position[i * 3 + 2],
        g: g.color[i * 3 + 1],
      }));
    };

    it.each(LEVELS)(
      'rounds it off: the top is narrower than the foot, 10 triangles a piece, on %s',
      (level) => {
        for (const p of hedges(level)) {
          const v = vertices(p);
          expect(v.length, p.name).toBe(30);
          const across = p.name.startsWith('hedge.north.') ? 'z' : 'x';
          const width = (list) =>
            Math.max(...list.map((q) => q[across])) - Math.min(...list.map((q) => q[across]));
          const foot = width(v.filter((q) => q.y < 1e-9));
          const top = width(v.filter((q) => q.y > 0.3));
          expect(top, p.name).toBeLessThan(foot * 0.7);
          expect(top, p.name).toBeGreaterThan(foot * 0.3);
        }
      },
    );

    it.each(LEVELS)('is darker at the foot than on top (a gradient) on %s', (level) => {
      for (const p of hedges(level)) {
        const v = vertices(p);
        const mean = (list) => list.reduce((n, q) => n + q.g, 0) / list.length;
        expect(mean(v.filter((q) => q.y > 0.3)), p.name).toBeGreaterThan(
          mean(v.filter((q) => q.y < 1e-9)) * 1.2,
        );
      }
    });

    it.each(LEVELS)(
      'rises and falls along the top and is lower in the north than in the east on %s',
      (level) => {
        const list = hedges(level);
        const slanted = list.filter((p) => {
          const tops = vertices(p).filter((q) => q.y > 0.3);
          return Math.max(...tops.map((q) => q.y)) - Math.min(...tops.map((q) => q.y)) > 0.02;
        });
        expect(slanted.length).toBeGreaterThan(list.length / 2);
        const north = list.filter((p) => p.name.startsWith('hedge.north.'));
        const east = list.filter((p) => p.name.startsWith('hedge.east.'));
        expect(Math.max(...north.map((p) => p.max.y))).toBeLessThanOrEqual(0.75);
        expect(Math.max(...north.map((p) => p.max.y))).toBeLessThan(
          Math.min(...east.map((p) => p.max.y)),
        );
      },
    );
  });

  it.each(LEVELS)(
    'has trees of different heights behind the fence, outside it, inside the backdrop on %s',
    (level) => {
      const trees = outdoorParts(level).filter((p) => p.name.startsWith('tree.pasture.'));
      // one behind each fence on every level, more on high
      expect(trees.length).toBeGreaterThanOrEqual(2);
      expect(trees.some((t) => t.z < a.z0 - 3)).toBe(true);
      expect(trees.some((t) => t.x > a.x1 + 3)).toBe(true);
      expect(new Set(trees.map((t) => t.height)).size).toBe(trees.length);
      for (const t of trees) {
        expect(t.x > a.x1 || t.z < a.z0, t.name).toBe(true);
        expect(Math.hypot(t.x - B.x, t.z - B.z) + t.radius, t.name).toBeLessThan(B.radius);
        expect(leadFreeOverlaps(t), t.name).toBe(false);
      }
    },
  );

  it('closes the ring of hills: in every direction a hill rises above the meadow, up to the sky', () => {
    const min = 0.9 * B.scale; // the lowest crest of the near row (hillHeights) times the scale of the backdrop
    for (const level of LEVELS) {
      const backdrop = outdoorParts(level).find((p) => p.name === 'backdrop');
      const g = partsGeometry([backdrop], level);
      for (let deg = 0; deg < 360; deg += 2) {
        const t = (deg / 180) * Math.PI;
        const near = hillHeights(t).near * B.scale;
        expect(near, `${level} ${deg} deg`).toBeGreaterThan(min);
        // a ray along the ground at the height of the eye meets the ring: no hole in it
        const hit = hitTriangles(g, [B.x, 1.0, B.z], [Math.cos(t), 0, Math.sin(t)]);
        expect(hit, `${level} ${deg} deg`).toBeGreaterThan(B.radius - 0.5);
        expect(hit, `${level} ${deg} deg`).toBeLessThan(B.radius + 0.5);
        // and a ray that climbs to just under the crest still meets the hill, over the crest the sky
        const up = hitTriangles(
          g,
          [B.x, 1.0, B.z],
          [Math.cos(t) * B.radius, near - 0.3 - 1.0, Math.sin(t) * B.radius].map(
            (v, i, all) => v / Math.hypot(...all),
          ),
        );
        expect(up, `${level} ${deg} deg`).toBeLessThan(Infinity);
      }
    }
  });

  // from the viewpoint of the pasture itself: every direction across the picture (its horizontal field of
  // view) meets a hill at the horizon, and a ray under the crest of that hill meets it too
  it.each(LEVELS)(
    'has hills across the whole width of the picture of the pasture view on %s',
    (level) => {
      const g = partsGeometry([outdoorParts(level).find((p) => p.name === 'backdrop')], level);
      for (const rect of [FULL_VIEW, WHOLE(1280, 530), WHOLE(1024, 768), WHOLE(568, 320)]) {
        const pose = pastureShot(STABLE_LAYOUT, rect);
        const eye = [pose.position.x, pose.position.y, pose.position.z];
        const yaw = Math.atan2(pose.target.x - eye[0], -(pose.target.z - eye[2]));
        const halfWidth = Math.atan(
          Math.tan((CAMERA_FOV / 2 / 180) * Math.PI) * (rect.width / rect.height),
        );
        for (let k = -20; k <= 20; k += 1) {
          const offset = (k / 20) * halfWidth;
          const label = `${level} ${rect.width}x${rect.height} offset ${((offset * 180) / Math.PI).toFixed(1)} deg`;
          const flat = lookDirection(yaw + offset, 0);
          const hit = hitTriangles(g, eye, flat);
          expect(hit, label).toBeLessThan(Infinity);
          // the ring point in that direction: a ray to just under its crest meets the hill
          const at = [eye[0] + flat[0] * hit, eye[2] + flat[2] * hit];
          const t = Math.atan2(at[1] - B.z, at[0] - B.x);
          const crest = hillHeights(t).near * B.scale;
          const aim = [
            B.x + Math.cos(t) * B.radius - eye[0],
            crest - 0.3 - eye[1],
            B.z + Math.sin(t) * B.radius - eye[2],
          ];
          const len = Math.hypot(...aim);
          expect(
            hitTriangles(
              g,
              eye,
              aim.map((v) => v / len),
            ),
            label,
          ).toBeLessThan(Infinity);
        }
      }
    },
  );
});
