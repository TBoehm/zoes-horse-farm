import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import {
  boxLayout,
  LEAD_FREE,
  leadFreeOverlaps,
  PASTURE,
  pastureDrinkSpots,
  pastureObstacles,
  pastureWornSpots,
} from './layout.js';
import { STABLE_LIMITS } from './stable-budget.js';
import {
  doorLeafVertices,
  DECOR_RULES,
  grassCells,
  LEAF_VERTICES,
  PASTURE_COLORS,
  pastureGeometry,
  pastureParts,
} from './pasture-plan.js';
import {
  DETAIL_RULES,
  detailGeometry,
  FLOWER_KINDS,
  FLOWERS_PER_GROUP,
  flowerGroups,
  freeGrass,
  tuftSpots,
} from './pasture-details.js';
import { OUTDOOR_COLORS, POST } from './outdoor-plan.js';

const LEVELS = ['low', 'medium', 'high'];

describe('the parts of the pasture', () => {
  it('has the fence on the north, east and west side, the trough, the shelter and the sand to roll on', () => {
    const names = pastureParts('low').map((p) => p.name);
    for (const prefix of [
      'pasture.fence.north.west.post',
      'pasture.fence.north.east.post',
      'pasture.fence.east.rail',
      'pasture.fence.west.post',
      'trough.bottom',
      'trough.water',
      'shelter.roof',
      'shelter.wall',
      'pasture.roll',
      'building.roof.rest',
      'building.north.upper',
    ]) {
      expect(
        names.some((n) => n.startsWith(prefix)),
        prefix,
      ).toBe(true);
    }
  });

  it('keeps every solid part inside the fence and the building side of the grass', () => {
    const a = PASTURE.area;
    for (const p of pastureParts('low')) {
      // the gate stands in the line of the fence, the shade tree outside it (STA-033d; tested below)
      if (/^(building\.|pasture\.fence|pasture\.gate|pasture\.tree)/.test(p.name)) continue;
      expect(p.min.x, p.name).toBeGreaterThanOrEqual(a.x0);
      expect(p.max.x, p.name).toBeLessThanOrEqual(a.x1);
      expect(p.min.z, p.name).toBeGreaterThanOrEqual(a.z0);
      expect(p.max.z, p.name).toBeLessThanOrEqual(a.z1);
    }
  });

  it('leaves a gap of the width of the door in the exterior wall at every paddock door', () => {
    const lower = pastureParts('low').filter((p) => p.name.startsWith('building.north.lower'));
    for (let box = 1; box <= BOX_COUNT; box += 1) {
      const d = boxLayout(box).pastureDoor;
      const middle = (d.x0 + d.x1) / 2;
      expect(
        lower.some((p) => p.min.x < middle && p.max.x > middle),
        `box ${box}`,
      ).toBe(false);
    }
  });

  it('does not put the trough on the way of a door, the sand under the shelter or the shelter on the trough', () => {
    const t = PASTURE.trough;
    const sh = PASTURE.shelter;
    const roll = PASTURE.roll;
    expect(
      Math.hypot(
        Math.max(sh.x0 - roll.x, 0, roll.x - sh.x1),
        Math.max(sh.z0 - roll.z, 0, roll.z - sh.z1),
      ),
    ).toBeGreaterThan(roll.radius);
    expect(t.x + t.length / 2).toBeLessThan(sh.x0);
  });
});

describe('the mesh', () => {
  it.each(LEVELS)('stays within the triangle limit of the pasture on %s', (level) => {
    const g = pastureGeometry(level);
    expect(g.triangles).toBeLessThanOrEqual(STABLE_LIMITS[level].pastureMeshTriangles);
    expect(g.position.length).toBe(g.triangles * 9);
    expect(g.normal.length).toBe(g.triangles * 9);
    expect(g.color.length).toBe(g.triangles * 9);
  });

  it('has finite positions and colours in 0..1, and unit normals that agree with the winding', () => {
    for (const level of LEVELS) {
      const { position: p, normal: n, color: c, triangles } = pastureGeometry(level);
      expect(p.every(Number.isFinite)).toBe(true);
      expect(c.every((v) => v >= 0 && v <= 1.0001)).toBe(true);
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
        if (!(cr[0] * n[i] + cr[1] * n[i + 1] + cr[2] * n[i + 2] > 0)) bad += 1;
        expect(Math.hypot(n[i], n[i + 1], n[i + 2])).toBeCloseTo(1, 4);
      }
      expect(bad, level).toBe(0);
    }
  });

  it('puts the 8 door leaves last, 12 triangles each', () => {
    for (const level of LEVELS) {
      const g = pastureGeometry(level);
      expect(g.position.length / 3 - g.leafFirst).toBe(BOX_COUNT * LEAF_VERTICES);
    }
  });
});

describe('doorLeafVertices', () => {
  it('is the shut leaf in the wall at 0 and swings out to the pasture (towards -Z) when it opens', () => {
    for (const box of [1, 5, BOX_COUNT]) {
      const d = boxLayout(box).pastureDoor;
      const shut = doorLeafVertices(box, 0).position;
      let farZ = 0;
      for (let v = 0; v < shut.length; v += 3) {
        expect(shut[v]).toBeGreaterThanOrEqual(d.x0 - 1e-6);
        expect(shut[v]).toBeLessThanOrEqual(d.x1 + 1e-6);
        expect(shut[v + 2]).toBeGreaterThanOrEqual(d.leaf.z0 - 1e-6);
        expect(shut[v + 2]).toBeLessThanOrEqual(d.leaf.z1 + 1e-6);
      }
      const open = doorLeafVertices(box, 1).position;
      for (let v = 0; v < open.length; v += 3) farZ = Math.min(farZ, open[v + 2]);
      // the free end, 1.2 m from the hinge, is turned by 1.75 rad: well out in front of the wall
      expect(farZ).toBeLessThan(d.hinge.z - d.width * 0.9);
    }
  });

  it('keeps the hinge in place and the leaf as long as the door is wide at every opening', () => {
    const d = boxLayout(3).pastureDoor;
    for (const openness of [0, 0.25, 0.5, 1]) {
      const { position } = doorLeafVertices(3, openness);
      let hingeTop = false;
      let longest = 0;
      for (let v = 0; v < position.length; v += 3) {
        const dx = position[v] - d.hinge.x;
        const dz = position[v + 2] - d.hinge.z;
        longest = Math.max(longest, Math.hypot(dx, dz));
        if (Math.hypot(dx, dz) < 0.05) hingeTop = true;
      }
      expect(hingeTop).toBe(true);
      expect(longest).toBeLessThan(d.width + 0.05);
      expect(longest).toBeGreaterThan(d.width - 0.05);
    }
  });

  it('turns the normals with the leaf and keeps them unit length', () => {
    const { normal } = doorLeafVertices(2, 0.6);
    for (let v = 0; v < normal.length; v += 3) {
      expect(Math.hypot(normal[v], normal[v + 1], normal[v + 2])).toBeCloseTo(1, 4);
    }
  });

  it('clamps the opening to 0..1', () => {
    expect(Array.from(doorLeafVertices(1, 7).position)).toEqual(
      Array.from(doorLeafVertices(1, 1).position),
    );
    expect(Array.from(doorLeafVertices(1, -2).position)).toEqual(
      Array.from(doorLeafVertices(1, 0).position),
    );
  });
});

// --- STA-033d: the furnishing of the pasture (rule 42) -------------------------------------------------------------

const luma = (hex) =>
  0.299 * ((hex >> 16) & 255) + 0.587 * ((hex >> 8) & 255) + 0.114 * (hex & 255);
const areaOf = (points) => {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[(i + 1) % points.length];
    sum += x0 * z1 - x1 * z0;
  }
  return Math.abs(sum) / 2;
};
const insideEllipse = (x, z, e, grow = 1) =>
  ((x - e.x) / (e.rx * grow)) ** 2 + ((z - e.z) / (e.rz * grow)) ** 2 < 1;
const part = (level, name) => pastureParts(level).find((p) => p.name === name);

describe('the grass in patches (STA-033d, rule 42)', () => {
  it.each(LEVELS)(
    'has at least three tones, none over half of the grass, each in three patches on %s',
    (level) => {
      const { cells, grid, nx, nz } = grassCells(level);
      const total = new Map();
      for (const c of cells) total.set(c.tone, (total.get(c.tone) ?? 0) + areaOf(c.part.points));
      const sum = [...total.values()].reduce((a, b) => a + b, 0);
      const a = PASTURE.area;
      // the patches cover the whole grass, without a gap and without a overlap
      expect(sum).toBeCloseTo((a.x1 - a.x0) * (a.z1 - a.z0), 6);
      expect(total.size).toBeGreaterThanOrEqual(3);
      for (const [tone, area] of total) expect(area / sum, `tone ${tone}`).toBeLessThanOrEqual(0.5);
      // patches: the cells of one tone that touch along an edge are one patch
      const seen = new Set();
      const patches = new Map();
      for (let i = 0; i < nx; i += 1) {
        for (let j = 0; j < nz; j += 1) {
          if (seen.has(`${i},${j}`)) continue;
          const tone = grid[i][j];
          patches.set(tone, (patches.get(tone) ?? 0) + 1);
          const stack = [[i, j]];
          seen.add(`${i},${j}`);
          while (stack.length) {
            const [ci, cj] = stack.pop();
            for (const [di, dj] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              const ni = ci + di;
              const nj = cj + dj;
              if (ni < 0 || nj < 0 || ni >= nx || nj >= nz || seen.has(`${ni},${nj}`)) continue;
              if (grid[ni][nj] !== tone) continue;
              seen.add(`${ni},${nj}`);
              stack.push([ni, nj]);
            }
          }
        }
      }
      for (const tone of total.keys()) {
        expect(patches.get(tone), `tone ${tone}`).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it('uses green tones, in the mesh of the pasture and flat on the ground', () => {
    const channel = (hex, shift) => (hex >> shift) & 255;
    for (const level of LEVELS) {
      const cells = pastureParts(level).filter((p) => p.name.startsWith('pasture.grass.'));
      expect(cells.length).toBeGreaterThan(0);
      for (const c of cells) {
        expect(c.y).toBeLessThan(0.02);
        // one colour per corner, between the tones of the palette
        expect(c.colors).toHaveLength(c.points.length);
        for (const hex of c.colors) {
          for (const shift of [16, 8, 0]) {
            const values = PASTURE_COLORS.grass.map((tone) => channel(tone, shift));
            expect(channel(hex, shift)).toBeGreaterThanOrEqual(Math.min(...values));
            expect(channel(hex, shift)).toBeLessThanOrEqual(Math.max(...values));
          }
        }
      }
    }
    for (const hex of PASTURE_COLORS.grass) {
      expect((hex >> 8) & 255, hex.toString(16)).toBeGreaterThan((hex >> 16) & 255);
      expect((hex >> 8) & 255, hex.toString(16)).toBeGreaterThan(hex & 255);
    }
  });

  it('keeps the tones close together: the difference of the lightest and the darkest is small', () => {
    const luma = (hex) =>
      0.2126 * ((hex >> 16) & 255) + 0.7152 * ((hex >> 8) & 255) + 0.0722 * (hex & 255);
    const lumas = PASTURE_COLORS.grass.map(luma);
    expect(Math.max(...lumas) - Math.min(...lumas)).toBeLessThanOrEqual(20);
    // the olive tone is no longer yellower than the others by much
    for (const hex of PASTURE_COLORS.grass) {
      expect(((hex >> 16) & 255) / ((hex >> 8) & 255)).toBeLessThan(0.8);
    }
  });

  it.each(LEVELS)(
    'gives the cells that share a corner the same colour there, so that the patches fade into each other on %s',
    (level) => {
      const at = new Map();
      for (const c of grassCells(level).cells) {
        c.part.points.forEach(([x, z], k) => {
          const key = `${x.toFixed(6)},${z.toFixed(6)}`;
          const seen = at.get(key) ?? new Set();
          seen.add(c.part.colors[k]);
          at.set(key, seen);
        });
      }
      expect(at.size).toBeGreaterThan(10);
      for (const [key, colors] of at) expect(colors.size, key).toBe(1);
      // and the corners are not all one colour
      expect(new Set([...at.values()].map((set) => [...set][0])).size).toBeGreaterThan(5);
    },
  );

  it('is the same on every build: no chance at run time', () => {
    for (const level of LEVELS) {
      const a = grassCells(level).cells.map((c) => [c.tone, c.part.points]);
      const b = grassCells(level).cells.map((c) => [c.tone, c.part.points]);
      expect(a).toEqual(b);
      expect(pastureGeometry(level).position).toEqual(pastureGeometry(level).position);
    }
  });
});

describe('the tufts of grass and the flowers (STA-033d, rule 42)', () => {
  it.each(LEVELS)(
    'puts every tuft and flower on free grass: not on sand, earth, under the trough or the shelter, inside the fence on %s',
    (level) => {
      const a = PASTURE.area;
      const roll = PASTURE.roll;
      const t = PASTURE.trough;
      const sh = PASTURE.shelter;
      const points = [...tuftSpots(level), ...flowerGroups(level).flatMap((g) => g.flowers)];
      expect(points.length).toBeGreaterThan(0);
      expect(pastureWornSpots().length).toBeGreaterThan(0);
      for (const p of points) {
        expect(p.x).toBeGreaterThan(a.x0);
        expect(p.x).toBeLessThan(a.x1);
        expect(p.z).toBeGreaterThan(a.z0);
        expect(p.z).toBeLessThan(a.z1);
        expect(Math.hypot(p.x - roll.x, p.z - roll.z)).toBeGreaterThan(roll.radius);
        for (const e of pastureWornSpots()) {
          expect(insideEllipse(p.x, p.z, e, 1.1), 'worn place').toBe(false);
        }
        const inRect = (x0, x1, z0, z1) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
        expect(
          inRect(t.x - t.length / 2, t.x + t.length / 2, t.z - t.depth / 2, t.z + t.depth / 2),
        ).toBe(false);
        expect(inRect(sh.x0 - 0.3, sh.x1 + 0.3, sh.z0 - 0.3, sh.z1 + 0.3)).toBe(false);
        expect(freeGrass(p.x, p.z, 0)).toBe(true);
      }
    },
  );

  it('keeps off the sand, the earth, the trough and the shelter by the same rule (freeGrass)', () => {
    const roll = PASTURE.roll;
    expect(freeGrass(roll.x, roll.z)).toBe(false);
    expect(freeGrass(roll.x + roll.radius - 0.1, roll.z)).toBe(false);
    for (const e of pastureWornSpots()) expect(freeGrass(e.x, e.z), e.name).toBe(false);
    const t = PASTURE.trough;
    expect(freeGrass(t.x, t.z + 0.2)).toBe(false);
    const sh = PASTURE.shelter;
    expect(freeGrass((sh.x0 + sh.x1) / 2, (sh.z0 + sh.z1) / 2)).toBe(false);
    // outside the fence, and the fence line itself
    expect(freeGrass(PASTURE.area.x1 + 1, -10)).toBe(false);
    expect(freeGrass(PASTURE.area.x0 + 0.2, -10)).toBe(false);
    // open grass
    expect(freeGrass(5, -17)).toBe(true);
  });

  it('spreads the tufts over the whole grass, not in one corner', () => {
    const a = PASTURE.area;
    const midX = (a.x0 + a.x1) / 2;
    const midZ = (a.z0 + a.z1) / 2;
    for (const level of LEVELS) {
      const quarters = new Set(tuftSpots(level).map((p) => `${p.x < midX}${p.z < midZ}`));
      expect(quarters.size, level).toBe(4);
    }
  });

  it('keeps every tuft and flower low: at most 0.3 m high', () => {
    for (const level of LEVELS) {
      for (const tuft of tuftSpots(level))
        expect(tuft.height).toBeLessThanOrEqual(PASTURE.tufts.maxHeight);
      const g = detailGeometry(level);
      let top = 0;
      for (let i = 1; i < g.position.length; i += 3) top = Math.max(top, g.position[i]);
      expect(top, level).toBeLessThanOrEqual(PASTURE.tufts.maxHeight);
      expect(top, level).toBeGreaterThan(0.1);
    }
  });

  it.each(LEVELS)(
    'has daisies, clover and dandelions in small groups, each with its colours, on %s',
    (level) => {
      const groups = flowerGroups(level);
      expect(new Set(groups.map((g) => g.kind))).toEqual(new Set(['daisy', 'clover', 'dandelion']));
      for (const kind of FLOWER_KINDS) {
        expect(groups.filter((g) => g.kind === kind.name).length, kind.name).toBe(
          DETAIL_RULES[level].groupsPerKind,
        );
      }
      for (const g of groups) {
        expect(g.flowers).toHaveLength(FLOWERS_PER_GROUP);
        for (const f of g.flowers)
          expect(Math.hypot(f.x - g.x, f.z - g.z), g.kind).toBeLessThan(0.5);
      }
      // the colours: daisy white with a yellow middle, clover white to pink, dandelion yellow
      const [daisy, clover, dandelion] = FLOWER_KINDS;
      expect(daisy.rim).toBe(0xffffff);
      expect((daisy.center >> 16) & 255).toBeGreaterThan(200);
      expect((daisy.center >> 8) & 255).toBeGreaterThan(180);
      expect(daisy.center & 255).toBeLessThan(100);
      expect((clover.rim >> 16) & 255).toBeGreaterThan(220);
      expect((clover.center >> 16) & 255).toBeGreaterThan((clover.center >> 8) & 255);
      expect((clover.center >> 16) & 255).toBeGreaterThan(200);
      for (const c of [dandelion.rim, dandelion.center]) {
        expect((c >> 16) & 255).toBeGreaterThan(200);
        expect((c >> 8) & 255).toBeGreaterThan(150);
        expect(c & 255).toBeLessThan(60);
      }
    },
  );

  it.each(LEVELS)(
    'has flower heads that are no triangles: a daisy with five petals or at least five rim points, a dense dandelion on %s',
    (level) => {
      const { heads } = DETAIL_RULES[level];
      const rimPoints = (kind) => heads[kind].sides * (heads[kind].star ? 2 : 1);
      expect(rimPoints('daisy')).toBeGreaterThanOrEqual(5);
      expect(rimPoints('clover')).toBeGreaterThanOrEqual(5);
      expect(rimPoints('dandelion')).toBeGreaterThanOrEqual(6);
      for (const kind of FLOWER_KINDS) expect(kind.radius, kind.name).toBeGreaterThanOrEqual(0.16);
    },
  );

  it.each(LEVELS)(
    'puts the tufts in clusters of two, wide and with four or five blades on %s',
    (level) => {
      const spots = tuftSpots(level);
      const clusters = new Map();
      for (const t of spots) clusters.set(t.cluster, [...(clusters.get(t.cluster) ?? []), t]);
      expect(clusters.size).toBe(DETAIL_RULES[level].tuftClusters);
      for (const [, members] of clusters) {
        expect(members.length).toBeLessThanOrEqual(2);
        if (members.length === 2) {
          expect(Math.hypot(members[0].x - members[1].x, members[0].z - members[1].z)).toBeLessThan(
            0.6,
          );
        }
      }
      expect(DETAIL_RULES[level].blades).toBeGreaterThanOrEqual(4);
      expect(DETAIL_RULES[level].blades).toBeLessThanOrEqual(5);
      // wide: the foot of a tuft is far from its tips (the blades lean out about 0.35 m), though it is low
      const g = detailGeometry(level);
      const tuftTriangles = spots.length * DETAIL_RULES[level].blades;
      const first = spots[0];
      let reach = 0;
      for (let i = 0; i < DETAIL_RULES[level].blades * 3; i += 1) {
        reach = Math.max(
          reach,
          Math.hypot(g.position[i * 3] - first.x, g.position[i * 3 + 2] - first.z),
        );
      }
      expect(reach).toBeGreaterThanOrEqual(0.3);
      expect(tuftTriangles).toBeLessThan(g.triangles);
    },
  );

  it('is the same on every build, and gives low fewer than medium and medium at most as many as high', () => {
    const count = (level) =>
      tuftSpots(level).length + flowerGroups(level).length * FLOWERS_PER_GROUP;
    expect(tuftSpots('low')).toEqual(tuftSpots('low'));
    expect(detailGeometry('medium').position).toEqual(detailGeometry('medium').position);
    expect(count('low')).toBeLessThan(count('medium'));
    expect(count('medium')).toBeLessThanOrEqual(count('high'));
    expect(tuftSpots('low').length).toBeLessThan(tuftSpots('medium').length);
    expect(tuftSpots('medium').length).toBeLessThanOrEqual(tuftSpots('high').length);
  });

  it('has the right number of finite triangles, in the colours of the grass and the flowers', () => {
    for (const level of LEVELS) {
      const g = detailGeometry(level);
      expect(g.position.length).toBe(g.triangles * 9);
      expect(g.color.length).toBe(g.triangles * 9);
      expect(g.position.every(Number.isFinite)).toBe(true);
      expect(g.color.every((v) => v >= 0 && v <= 1.0001)).toBe(true);
      expect(g.triangles).toBeGreaterThan(0);
    }
  });

  it.each(LEVELS)(
    'keeps the mesh of the pasture and its tufts within pastureMeshTriangles on %s',
    (level) => {
      const total = pastureGeometry(level).triangles + detailGeometry(level).triangles;
      expect(total).toBeLessThanOrEqual(STABLE_LIMITS[level].pastureMeshTriangles);
    },
  );
});

describe('the worn places (STA-033d, rule 42)', () => {
  const earth = (level) => pastureParts(level).filter((p) => p.name.startsWith('pasture.earth.'));

  it.each(LEVELS)(
    'has one in front of every paddock door, at the drinking place, in front of the open side of the shelter and inside the gate on %s',
    (level) => {
      const byName = new Map(earth(level).map((p) => [p.name, p]));
      for (let box = 1; box <= BOX_COUNT; box += 1) {
        const d = boxLayout(box).pastureDoor;
        const p = byName.get(`pasture.earth.door.${box}`);
        expect(p, `door ${box}`).toBeDefined();
        expect(p.min.x).toBeLessThan((d.x0 + d.x1) / 2);
        expect(p.max.x).toBeGreaterThan((d.x0 + d.x1) / 2);
        // in front of the wall, on the grass
        expect(p.max.z).toBeLessThanOrEqual(PASTURE.area.z1 + 1e-9);
        expect(p.min.z).toBeLessThan(PASTURE.area.z1 - 0.5);
      }
      const trough = byName.get('pasture.earth.trough');
      const bowlX = PASTURE.trough.x + PASTURE.trough.spots[0];
      expect(trough.min.x).toBeLessThan(bowlX);
      expect(trough.max.x).toBeGreaterThan(bowlX);
      const [drink] = pastureDrinkSpots('horse');
      expect(trough.min.z).toBeLessThan(drink.origin.z);
      expect(trough.max.z).toBeGreaterThan(drink.origin.z);
      const shelter = byName.get('pasture.earth.shelter');
      const sh = PASTURE.shelter;
      expect(shelter.min.z).toBeGreaterThanOrEqual(sh.z1 - 1e-9);
      expect(shelter.min.x).toBeLessThan((sh.x0 + sh.x1) / 2);
      expect(shelter.max.x).toBeGreaterThan((sh.x0 + sh.x1) / 2);
      const gate = byName.get('pasture.earth.gate');
      expect(gate.min.z).toBeGreaterThanOrEqual(PASTURE.area.z0 - 1e-9);
      expect(gate.min.x).toBeLessThan((PASTURE.gate.x0 + PASTURE.gate.x1) / 2);
      expect(gate.max.x).toBeGreaterThan((PASTURE.gate.x0 + PASTURE.gate.x1) / 2);
      expect(byName.size).toBe(BOX_COUNT + 3);
    },
  );

  it('lies flat on the ground, is brown in the middle and runs into the grass at the edge', () => {
    for (const level of LEVELS) {
      for (const p of earth(level)) {
        expect(p.y, p.name).toBeLessThan(0.05);
        expect(p.y, p.name).toBeGreaterThan(PASTURE.area ? 0 : 0);
        const c = p.center.color;
        // brown: red above green above blue
        expect((c >> 16) & 255, p.name).toBeGreaterThan((c >> 8) & 255);
        expect((c >> 8) & 255, p.name).toBeGreaterThan(c & 255);
        // the rim is not the middle: a soft edge, and it sits between the earth and the grass
        expect(p.colors, p.name).not.toBe(c);
        expect(luma(p.colors)).toBeGreaterThan(luma(c));
        expect(p.points.length).toBe(DECOR_RULES[level].sides);
        // no tuft or flower grows on it (also tested against freeGrass)
        for (const tuft of tuftSpots(level))
          expect(insideEllipse(tuft.x, tuft.z, p.ellipse, 1.1)).toBe(false);
      }
    }
  });

  it('keeps off the sand to roll on and lies on the grass', () => {
    const roll = PASTURE.roll;
    const a = PASTURE.area;
    for (const p of earth('high')) {
      for (const [x, z] of p.points) {
        expect(Math.hypot(x - roll.x, z - roll.z), p.name).toBeGreaterThan(roll.radius);
        expect(x).toBeGreaterThanOrEqual(a.x0);
        expect(x).toBeLessThanOrEqual(a.x1);
        expect(z).toBeGreaterThanOrEqual(a.z0 - 1e-9);
        expect(z).toBeLessThanOrEqual(a.z1 + 1e-9);
      }
    }
  });

  it('puts the shadow of the tree on the grass under the crown, darker than every tone of the grass', () => {
    for (const level of LEVELS) {
      const shade = part(level, 'pasture.shade');
      expect(shade).toBeDefined();
      const a = PASTURE.area;
      for (const [x, z] of shade.points) {
        expect(x).toBeLessThanOrEqual(a.x1);
        expect(z).toBeGreaterThanOrEqual(a.z0);
        expect(z).toBeLessThanOrEqual(a.z1);
        // under the crown: inside one of its blobs seen from above
        expect(
          PASTURE.tree.crown.some((b) => Math.hypot(x - b.x, z - b.z) < b.rx),
          `${x} ${z}`,
        ).toBe(true);
      }
      for (const tone of PASTURE_COLORS.grass)
        expect(luma(shade.center.color)).toBeLessThan(luma(tone));
      expect(luma(shade.colors)).toBeLessThan(luma(PASTURE_COLORS.grass[2]) + 4);
      expect(shade.y).toBeLessThan(0.05);
    }
  });
});

describe('the fence and the gate (STA-033d, rule 42)', () => {
  const posts = (level) =>
    pastureParts(level).filter((p) => /^pasture\.fence\..*\.post\./.test(p.name));

  it.each(LEVELS)(
    'shows the wood: two tones on every post, a lighter cut on top, and tones on the rails on %s',
    (level) => {
      expect(posts(level).length).toBeGreaterThan(8);
      for (const p of posts(level)) {
        expect(p.color, p.name).not.toBe(p.topColor);
        expect(luma(p.topColor), p.name).toBeGreaterThan(luma(p.color));
        expect(p.topColor).toBe(OUTDOOR_COLORS.fencePostCut);
      }
      const rails = pastureParts(level).filter((p) => /^pasture\.fence\..*\.rail\./.test(p.name));
      expect(rails.length).toBeGreaterThan(8);
      expect(new Set(rails.map((r) => r.color)).size).toBeGreaterThanOrEqual(2);
    },
  );

  it('has a shut gate with a frame, cross boards and a latch in the north fence, leaving the fence no gap', () => {
    const a = PASTURE.area;
    const g = PASTURE.gate;
    for (const level of LEVELS) {
      const gate = pastureParts(level).filter((p) => p.name.startsWith('pasture.gate.'));
      const names = gate.map((p) => p.name);
      expect(names.filter((n) => n.includes('.stile.'))).toHaveLength(2);
      expect(names.filter((n) => n.includes('.board.')).length).toBeGreaterThanOrEqual(2);
      expect(names.some((n) => n.includes('.latch.'))).toBe(true);
      for (const p of gate) {
        // in the line of the fence: nothing reaches into the pasture, and it is between the two posts
        expect(p.max.z, p.name).toBeLessThanOrEqual(a.z0 + POST.half + 1e-9);
        expect(p.min.z, p.name).toBeGreaterThanOrEqual(a.z0 - 0.15);
        expect(p.min.x, p.name).toBeGreaterThanOrEqual(g.x0);
        expect(p.max.x, p.name).toBeLessThanOrEqual(g.x1);
        expect(p.max.y, p.name).toBeLessThanOrEqual(g.height + 1e-9);
        expect(leadFreeOverlaps(p), p.name).toBe(false);
      }
      // the posts of the gate are posts of the north fence, and no rail runs through the gap
      const north = pastureParts(level).filter((p) => p.name.startsWith('pasture.fence.north.'));
      for (const x of [g.x0, g.x1]) {
        expect(
          north.some(
            (p) => p.name.includes('.post.') && Math.abs((p.min.x + p.max.x) / 2 - x) < 1e-6,
          ),
          `post at ${x}`,
        ).toBe(true);
      }
      for (const r of north.filter((p) => p.name.includes('.rail.'))) {
        expect(r.max.x <= g.x0 + 1e-6 || r.min.x >= g.x1 - 1e-6, r.name).toBe(true);
      }
      // the latch is iron, the boards are wood
      expect(part(level, 'pasture.gate.latch.bar').color).toBe(PASTURE_COLORS.iron);
    }
  });

  it('paints the gate light against the grass and the fence, with a long latch, so that it is seen', () => {
    for (const level of LEVELS) {
      const frame = pastureParts(level).filter((p) => /^pasture\.gate\.(stile|board)/.test(p.name));
      expect(frame.length).toBeGreaterThan(0);
      for (const p of frame) {
        for (const tone of PASTURE_COLORS.grass) {
          expect(luma(p.color), p.name).toBeGreaterThan(luma(tone) + 40);
        }
        expect(luma(p.color), p.name).toBeGreaterThan(luma(OUTDOOR_COLORS.gate) + 30);
      }
      const bar = part(level, 'pasture.gate.latch.bar');
      expect(bar.max.x - bar.min.x).toBeGreaterThanOrEqual(0.8);
      const knob = part(level, 'pasture.gate.latch.knob');
      expect(knob.max.y - knob.min.y).toBeGreaterThanOrEqual(0.25);
    }
  });

  it('does not put the gate in the way of the led pairs', () => {
    expect(LEAD_FREE.rects.length).toBeGreaterThan(0);
    const g = PASTURE.gate;
    for (const r of LEAD_FREE.rects) expect(g.x0 > r.x1 || g.x1 < r.x0).toBe(true);
  });
});

describe('the rack and the lick in the shelter (STA-033d, rule 42)', () => {
  it.each(LEVELS)(
    'puts the hay rack with hay and the salt lick in a holder inside the footprint of the shelter on %s',
    (level) => {
      const sh = PASTURE.shelter;
      const furnishing = pastureParts(level).filter(
        (p) => p.name.startsWith('shelter.rack.') || p.name.startsWith('shelter.lick.'),
      );
      const names = furnishing.map((p) => p.name);
      expect(names).toEqual(
        expect.arrayContaining([
          'shelter.rack.hay',
          'shelter.rack.bed',
          'shelter.lick.block',
          'shelter.lick.post',
        ]),
      );
      for (const p of furnishing) {
        expect(p.min.x, p.name).toBeGreaterThanOrEqual(sh.x0);
        expect(p.max.x, p.name).toBeLessThanOrEqual(sh.x1);
        expect(p.min.z, p.name).toBeGreaterThanOrEqual(sh.z0 + 0.1);
        expect(p.max.z, p.name).toBeLessThanOrEqual(sh.z1);
        expect(p.max.y, p.name).toBeLessThan(sh.roofY0);
      }
      // the hay is golden (red and green over blue), the lick is pale
      const hay = part(level, 'shelter.rack.hay').color;
      expect((hay >> 16) & 255).toBeGreaterThan(200);
      expect(hay & 255).toBeLessThan(150);
      expect(luma(part(level, 'shelter.lick.block').color)).toBeGreaterThan(200);
    },
  );
});

describe('the pasture stays free for the herd (STA-033d, rule 45)', () => {
  // every new part inside the fence is flat and walkable (at most 0.3 m), inside one of the solid rectangles of
  // the herd (the footprint of the shelter), in the line of the fence (the gate) or above a horse (the crown)
  const NEW =
    /^(pasture\.grass|pasture\.earth|pasture\.shade|pasture\.gate|shelter\.rack|shelter\.lick)/;

  it.each(LEVELS)(
    'has no new solid thing inside the fence that a horse could run into on %s',
    (level) => {
      const a = PASTURE.area;
      const rects = pastureObstacles();
      for (const p of pastureParts(level).filter((q) => NEW.test(q.name))) {
        const flat = p.max.y <= 0.3;
        const inObstacle = rects.some(
          (r) => p.min.x >= r.x0 && p.max.x <= r.x1 && p.min.z >= r.z0 && p.max.z <= r.z1,
        );
        const inFenceLine = p.max.z <= a.z0 + POST.half + 1e-9;
        expect(flat || inObstacle || inFenceLine, p.name).toBe(true);
      }
      // the tufts and flowers are flat too
      const g = detailGeometry(level);
      let top = 0;
      for (let i = 1; i < g.position.length; i += 3) top = Math.max(top, g.position[i]);
      expect(top).toBeLessThanOrEqual(0.3);
    },
  );

  it('leaves the list of the solid rectangles as it was: the trough and the shelter', () => {
    expect(pastureObstacles().map((r) => r.name)).toEqual(['trough', 'shelter']);
  });
});
