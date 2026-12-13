// The hit volumes of the stable (STA-014b): the shapes, the rules of pickHit with invented volumes,
// the cuboids of trough, bedding and manger, and the points that a tap meets exactly. The tests of
// the real horse (coverage, the pictures of closeShot, H1 to H16) follow below.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { SPOTS, TOOLS, TOOL_SPOTS } from '../../../domain/stable/grooming.js';
import { bakeSkinnedGeometry } from '../horse/calm-geometry.js';
import { bodyMesh, hoofPoints, worldVertices } from '../horse/care-check.js';
import { SPOT_ZONES, spotAt } from '../horse/care-look.js';
import { profileFor, restPoint } from '../horse/profile.js';
import { headPoint } from '../horse/skeleton.js';
import { QUALITY_PRESETS } from '../quality.js';
import { STABLE_SEED, createRng } from '../textures.js';
import { decorParts, frontDecorParts } from './decor-plan.js';
import {
  HIT_SHAPES,
  PICK_FILTERS,
  fixtureVolumes,
  horseVolumes,
  pickHit,
  spotPointsFrom,
} from './hit-volumes.js';
import { STABLE_LAYOUT, boxLayout } from './layout.js';
import { outdoorParts } from './outdoor-plan.js';
import { pastureParts } from './pasture-plan.js';
import { BOX_VOLUMES, rayHitsAabb, rayHitsCapsule, rayThroughPixel } from './pick-math.js';
import { CAMERA_FOV, TEST_RECTS, closeShot, orbitShot } from './stable-camera.js';
import { createStableScene } from './stable-scene.js';

const p = (x, y, z) => ({ x, y, z });
const ray = (origin, direction) => ({ origin, direction });
/** A capsule of a spot (or of the mouth) standing upright at (x, z) from y 0 to 1. */
const post = (x, spot, owner = 'spot', z = 0, radius = 0.1) => ({
  type: 'capsule',
  owner,
  spot,
  a: p(x, 0, z),
  b: p(x, 1, z),
  radius,
});
const cube = (owner, x0, x1) => ({
  type: 'box',
  owner,
  min: p(x0, 0, -1),
  max: p(x1, 1, 1),
});
/** From the left along +x at height 0.5. */
const along = ray(p(-3, 0.5, 0), p(1, 0, 0));

describe('HIT_SHAPES', () => {
  it('has capsules for all 14 spots, each carried by a bone', () => {
    for (const spot of SPOTS) {
      expect(HIT_SHAPES.filter((s) => s.spot === spot).length, spot).toBeGreaterThan(0);
    }
    for (const s of HIT_SHAPES) {
      expect(SPOTS).toContain(s.spot);
      expect(typeof s.bone).toBe('string');
      expect(s.radius).toBeGreaterThan(0);
      expect(s.a).toHaveLength(3);
      expect(s.b).toHaveLength(3);
    }
  });

  it('puts the far legs and hooves (right side) on the bones R...', () => {
    for (const s of HIT_SHAPES) {
      const far = ['legFR', 'legHR', 'hoofFR', 'hoofHR'].includes(s.spot);
      const left = ['legFL', 'legHL', 'hoofFL', 'hoofHL'].includes(s.spot);
      if (far) expect(s.bone.startsWith('R'), s.spot).toBe(true);
      if (left) expect(s.bone.startsWith('L'), s.spot).toBe(true);
    }
  });
});

describe('pickHit', () => {
  const volumes = [
    post(0, 'legFL'),
    post(1, 'legHL'),
    post(2, 'head', 'mouth'),
    post(3, 'neckShoulder'),
    cube('trough', 4, 5),
    cube('bedding', 6, 7),
    cube('manger', 8, 9),
  ];

  it('knows the six filters', () => {
    expect(PICK_FILTERS).toEqual(['spot', 'pet', 'horse', 'mouth', 'trough', 'bedding']);
  });

  it('spot: the first entry among the spots, with the point of entry', () => {
    const hit = pickHit(volumes, along, 'spot');
    expect(hit).toMatchObject({ kind: 'spot', spot: 'legFL' });
    expect(hit.point.x).toBeCloseTo(-0.1, 12);
    expect(hit.point.y).toBeCloseTo(0.5, 12);
    expect(hit.t).toBeCloseTo(2.9, 12);
  });

  it('spot: the mouth volume, the cuboids and the manger do not count', () => {
    const only = [volumes[2], volumes[4], volumes[5], volumes[6]];
    expect(pickHit(only, along, 'spot')).toBeNull();
  });

  it('spot with a tool: a hit only when the first spot belongs to it, nothing behind', () => {
    expect(pickHit(volumes, along, 'spot', { tool: 'dandy' })).toMatchObject({ spot: 'legFL' });
    expect(pickHit(volumes, along, 'spot', { tool: 'hoofPick' })).toBeNull();
    expect(pickHit(volumes, along, 'spot', { tool: 'curry' })).toBeNull();
    expect(pickHit(volumes.slice(1), along, 'spot', { tool: 'dandy' })).toMatchObject({
      spot: 'legHL',
    });
  });

  it('spot without a tool counts every spot, with an unknown tool it throws', () => {
    expect(pickHit(volumes, along, 'spot', {})).toMatchObject({ spot: 'legFL' });
    expect(pickHit(volumes, along, 'spot', { tool: undefined })).toMatchObject({ spot: 'legFL' });
    expect(() => pickHit(volumes, along, 'spot', { tool: 'whip' })).toThrow(/Unknown tool/);
    expect(() => pickHit(volumes, along, 'spot', { tool: 'whip' })).toThrow(Error);
  });

  it('every tool of the domain gives exactly the spots of TOOL_SPOTS', () => {
    for (const tool of TOOLS) {
      for (const spot of SPOTS) {
        const one = [post(0, spot)];
        const hit = pickHit(one, along, 'spot', { tool });
        expect(hit !== null, `${tool} ${spot}`).toBe(TOOL_SPOTS[tool].includes(spot));
      }
    }
  });

  describe('legs and hooves: the capsule that the ray runs through nearest to its axis', () => {
    const rayAt = (z) => ray(p(-3, 0.5, z), p(1, 0, 0));
    const nearLeg = post(0, 'legFL', 'spot', 0, 0.2);
    const farLeg = post(1, 'legFR', 'spot', 0.2, 0.2);

    it('first entry when the ray runs through the axis of the first capsule', () => {
      expect(pickHit([nearLeg, farLeg], rayAt(0), 'spot')).toMatchObject({ spot: 'legFL' });
    });

    it('a far leg wins where the ray only grazes the near leg but runs along the far axis', () => {
      const hit = pickHit([nearLeg, farLeg], rayAt(0.15), 'spot');
      expect(hit).toMatchObject({ spot: 'legFR' });
      expect(hit.point.x).toBeCloseTo(1 - Math.sqrt(0.2 ** 2 - 0.05 ** 2), 9);
    });

    it('stays with the first capsule when the other is only a little nearer to its axis', () => {
      const almost = post(1, 'legFR', 'spot', 0.19, 0.2);
      expect(pickHit([nearLeg, almost], rayAt(0.1), 'spot')).toMatchObject({ spot: 'legFL' });
    });

    it('stays with the first capsule at an equal score', () => {
      const twin = post(1, 'legFR', 'spot', 0, 0.2);
      expect(pickHit([nearLeg, twin], rayAt(0), 'spot')).toMatchObject({ spot: 'legFL' });
    });

    it('a hoof wins over a leg at the same distance from the axis (the hoof bias)', () => {
      const leg = post(0, 'legFL', 'spot', 0, 0.2);
      const hoofBehind = post(1, 'hoofFR', 'spot', 0.2, 0.2);
      expect(pickHit([leg, hoofBehind], rayAt(0.1), 'spot')).toMatchObject({ spot: 'hoofFR' });
    });

    it('does not give a hoof that is entered first to a leg behind it', () => {
      const hoofFirst = post(0, 'hoofFL', 'spot', 0, 0.2);
      const legBehind = post(1, 'legFR', 'spot', 0.1, 0.2);
      expect(pickHit([hoofFirst, legBehind], rayAt(0.15), 'spot')).toMatchObject({
        spot: 'hoofFL',
      });
      const hoofBehind = post(1, 'hoofFR', 'spot', 0.1, 0.2);
      expect(pickHit([hoofFirst, hoofBehind], rayAt(0.15), 'spot')).toMatchObject({
        spot: 'hoofFR',
      });
    });

    it('does not reach for a leg behind when the first entry is no leg or hoof', () => {
      const body = post(0, 'backBelly', 'spot', 0, 0.2);
      expect(pickHit([body, farLeg], rayAt(0.15), 'spot')).toMatchObject({ spot: 'backBelly' });
    });

    it('does not pick a leg behind the first one beyond what the tool allows', () => {
      expect(pickHit([nearLeg, farLeg], rayAt(0.15), 'spot', { tool: 'hoofPick' })).toBeNull();
      expect(pickHit([nearLeg, farLeg], rayAt(0.15), 'spot', { tool: 'dandy' })).toMatchObject({
        spot: 'legFR',
      });
    });

    it('works the same for the hand (pet) and does not turn a leg into neck and shoulder', () => {
      expect(pickHit([nearLeg, farLeg], rayAt(0.15), 'pet')).toBeNull();
    });

    describe('open spots of the tool (the far leg hidden behind a clean near leg, 2026-12-10)', () => {
      const dandy = (open) => ({ tool: 'dandy', open });

      it('gives the ray to an open leg behind a done one that the ray also enters', () => {
        const behind = post(1, 'legFR', 'spot', 0.1, 0.2);
        const hit = pickHit([nearLeg, behind], rayAt(0), 'spot', dandy(['legFR']));
        expect(hit).toMatchObject({ spot: 'legFR' });
        expect(hit.point.x).toBeCloseTo(1 - Math.sqrt(0.2 ** 2 - 0.1 ** 2), 9);
      });

      it('keeps the usual choice when that spot is open itself or nothing is open', () => {
        for (const open of [['legFL', 'legFR'], ['legFL'], [], undefined]) {
          expect(pickHit([nearLeg, farLeg], rayAt(0), 'spot', dandy(open))).toMatchObject({
            spot: 'legFL',
          });
        }
      });

      it('keeps the done leg when the ray does not enter the open one', () => {
        expect(pickHit([nearLeg, farLeg], rayAt(-0.15), 'spot', dandy(['legFR']))).toMatchObject({
          spot: 'legFL',
        });
      });

      it('takes the open spot of the same pair that the ray runs through nearest to its axis', () => {
        const farA = post(1, 'legFR', 'spot', 0.15, 0.2);
        const farB = post(1.5, 'legHR', 'spot', 0.05, 0.2);
        const farC = post(2, 'legFL', 'spot', 0.1, 0.2);
        const hit = pickHit(
          [nearLeg, farA, farB, farC],
          rayAt(0),
          'spot',
          dandy(['legFR', 'legHR']),
        );
        expect(hit).toMatchObject({ spot: 'legFR' });
      });

      it('ignores an open leg of the other pair behind a done one', () => {
        const hind = post(1, 'legHR', 'spot', 0.05, 0.2);
        expect(pickHit([nearLeg, hind], rayAt(0), 'spot', dandy(['legHR']))).toMatchObject({
          spot: 'legFL',
        });
      });

      it('keeps a miss where the first capsule is a hoof that the tool does not work on', () => {
        const hoofFirst = post(0, 'hoofFL', 'spot', 0, 0.2);
        const behind = post(1, 'legFR', 'spot', 0.1, 0.2);
        expect(pickHit([hoofFirst, behind], rayAt(0), 'spot', dandy(['legFR']))).toBeNull();
      });

      it('works the same for the hooves of the hoof pick', () => {
        const nearHoof = post(0, 'hoofFL', 'spot', 0, 0.2);
        const farHoof = post(1, 'hoofFR', 'spot', 0.1, 0.2);
        const pick = (open) =>
          pickHit([nearHoof, farHoof], rayAt(0), 'spot', { tool: 'hoofPick', open });
        expect(pick(['hoofFR'])).toMatchObject({ spot: 'hoofFR' });
        expect(pick(['hoofFL', 'hoofFR'])).toMatchObject({ spot: 'hoofFL' });
      });

      it('ignores open spots of other tools, a first entry that is no limb and the hand', () => {
        expect(
          pickHit([nearLeg, farLeg], rayAt(0), 'spot', { tool: 'hoofPick', open: ['legFR'] }),
        ).toBeNull();
        const body = post(0, 'backBelly', 'spot', 0, 0.2);
        expect(pickHit([body, farLeg], rayAt(0), 'spot', dandy(['legFR']))).toBeNull();
        expect(pickHit([nearLeg, farLeg], rayAt(0), 'pet', { open: ['legFR'] })).toBeNull();
      });
    });
  });

  it('pet: only neckShoulder, hidden by the spot in front of it', () => {
    expect(pickHit(volumes, along, 'pet')).toBeNull();
    const near = ray(p(2.5, 0.5, 0), p(1, 0, 0));
    expect(pickHit(volumes, near, 'pet')).toMatchObject({ kind: 'pet', spot: 'neckShoulder' });
    const mouthFirst = [post(2, 'head', 'mouth'), post(3, 'neckShoulder')];
    expect(pickHit(mouthFirst, ray(p(0, 0.5, 0), p(1, 0, 0)), 'pet')).toMatchObject({
      kind: 'pet',
    });
  });

  it('horse: the first entry among the spots and the mouth volume, no spot in the hit', () => {
    expect(pickHit(volumes, along, 'horse')).toMatchObject({ kind: 'horse', spot: null });
    const mouthOnly = [volumes[2], volumes[4]];
    expect(pickHit(mouthOnly, along, 'horse')).toMatchObject({ kind: 'horse' });
    expect(pickHit([volumes[4], volumes[5], volumes[6]], along, 'horse')).toBeNull();
  });

  it('mouth: only the mouth volume, nothing in front of it hides it', () => {
    const hit = pickHit(volumes, along, 'mouth');
    expect(hit).toMatchObject({ kind: 'mouth', spot: null });
    expect(hit.point.x).toBeCloseTo(1.9, 12);
    expect(
      pickHit(
        volumes.filter((v) => v.owner !== 'mouth'),
        along,
        'mouth',
      ),
    ).toBeNull();
  });

  it('trough and bedding: only their own cuboid, nothing in front of it hides it', () => {
    expect(pickHit(volumes, along, 'trough')).toMatchObject({ kind: 'trough', spot: null });
    expect(pickHit(volumes, along, 'trough').point.x).toBeCloseTo(4, 12);
    expect(pickHit(volumes, along, 'bedding')).toMatchObject({ kind: 'bedding' });
    expect(
      pickHit(
        volumes.filter((v) => v.owner !== 'trough'),
        along,
        'trough',
      ),
    ).toBeNull();
  });

  it('never makes the manger a target and is not hidden by it either', () => {
    for (const filter of PICK_FILTERS) {
      expect(pickHit([cube('manger', 0, 1)], along, filter), filter).toBeNull();
    }
    const behind = [cube('manger', 0, 1), post(2, 'legFL')];
    expect(pickHit(behind, along, 'spot')).toMatchObject({ spot: 'legFL' });
    expect(pickHit(behind, along, 'horse')).toMatchObject({ kind: 'horse' });
  });

  it('takes the earlier volume of the list when two are entered at the same distance', () => {
    const both = [post(0, 'croup'), post(0, 'backBelly')];
    expect(pickHit(both, along, 'spot').spot).toBe('croup');
    expect(pickHit(both.slice().reverse(), along, 'spot').spot).toBe('backBelly');
  });

  it('misses behind the origin and beside the volumes', () => {
    expect(pickHit(volumes, ray(p(10, 0.5, 0), p(1, 0, 0)), 'spot')).toBeNull();
    expect(pickHit(volumes, ray(p(-3, 5, 0), p(1, 0, 0)), 'horse')).toBeNull();
    expect(pickHit([], along, 'spot')).toBeNull();
  });

  it('throws for an unknown filter, also the filter box', () => {
    expect(() => pickHit(volumes, along, 'box')).toThrow(/Unknown pick filter/);
    expect(() => pickHit(volumes, along, 'x')).toThrow(Error);
  });

  it('does not depend on the length of the direction', () => {
    const slow = pickHit(volumes, ray(p(-3, 0.5, 0), p(0.1, 0, 0)), 'spot');
    expect(slow.point.x).toBeCloseTo(-0.1, 12);
  });
});

describe('the core of the near leg (the far leg behind it takes only the outer sliver)', () => {
  const leg = (spot, z, x) => ({
    type: 'capsule',
    owner: 'spot',
    spot,
    a: p(x, 0, z),
    b: p(x, 1, z),
    radius: 0.1,
  });
  // seen from the aisle: the left leg is near, the right one stands behind it, a little beside
  const volumes = [leg('legFL', 0.5, 0), leg('legFR', -0.5, 0.04)];
  const aim = (x) => ray(p(x, 0.5, 5), p(0, 0, -1));
  const both = TOOL_SPOTS.dandy.filter((spot) => ['legFL', 'legFR'].includes(spot));

  it('without the open spots the leg behind wins where its axis is clearly nearer', () => {
    expect(pickHit(volumes, aim(0.03), 'spot', { tool: 'dandy' })?.spot).toBe('legFR');
  });

  it('with the open spots the near leg keeps the ray within its core', () => {
    expect(pickHit(volumes, aim(0.03), 'spot', { tool: 'dandy', open: both })?.spot).toBe('legFL');
  });

  it('with the open spots the leg behind still wins in the outer part of the near leg', () => {
    expect(pickHit(volumes, aim(0.075), 'spot', { tool: 'dandy', open: both })?.spot).toBe('legFR');
  });
});

// STA-033d (AC 9): what stands in and round the pasture is no target. The proof is the pick test in
// stable-scene.test.js (no hit for 'box' and for every filter); this one only checks that the bounding boxes of
// the furnishing do not overlap the box volumes and fixture cuboids, which a pick could otherwise hit.
describe('the furnishing of the pasture and the hit volumes (STA-033d)', () => {
  const overlaps = (a, b) =>
    ['x', 'y', 'z'].every((axis) => a.min[axis] < b.max[axis] && a.max[axis] > b.min[axis]);
  const furnishing = [
    ...pastureParts('high').filter((part) =>
      /^(pasture\.gate|shelter\.(rack|lick))/.test(part.name),
    ),
    ...outdoorParts('high').filter((part) => /^(hedge|tree\.(shade|pasture))/.test(part.name)),
  ].map((part) => ({
    name: part.name,
    min: { x: part.min[0], y: part.min[1], z: part.min[2] },
    max: { x: part.max[0], y: part.max[1], z: part.max[2] },
  }));

  it('has a tree, a gate, a rack, a lick stone and hedges to look at', () => {
    for (const prefix of [
      'tree.shade',
      'tree.pasture',
      'pasture.gate',
      'shelter.rack',
      'shelter.lick',
      'hedge.',
    ]) {
      expect(
        furnishing.filter((part) => part.name.startsWith(prefix)).length,
        prefix,
      ).toBeGreaterThan(0);
    }
  });

  it('keeps the bounding boxes of the furnishing off the box volumes and the cuboids of trough, bedding and manger', () => {
    for (let box = 1; box <= BOX_VOLUMES.length; box += 1) {
      const volumes = [{ owner: 'box', ...BOX_VOLUMES[box - 1] }, ...fixtureVolumes(box, 0.5)];
      for (const volume of volumes) {
        for (const part of furnishing) {
          expect(overlaps(volume, part), `${volume.owner} of box ${box} / ${part.name}`).toBe(
            false,
          );
        }
      }
    }
  });
});

describe('fixtureVolumes', () => {
  it('builds trough, bedding and manger cuboids of a box with the margins of the spec', () => {
    for (const box of [1, 4, 8]) {
      const l = boxLayout(box);
      const v = fixtureVolumes(box, 0.08);
      const by = (owner) => v.find((x) => x.owner === owner);
      expect(v.map((x) => x.owner).sort()).toEqual(['bedding', 'manger', 'trough']);
      const t = by('trough');
      expect(t.type).toBe('box');
      expect(t.min.x).toBeCloseTo(l.trough.center.x - l.trough.radius - 0.05, 12);
      expect(t.max.z).toBeCloseTo(l.trough.center.z + l.trough.radius + 0.05, 12);
      expect(t.min.y).toBeCloseTo(l.trough.rim - l.trough.depth - 0.05, 12);
      expect(t.max.y).toBeCloseTo(l.trough.rim + 0.05, 12);
      const b = by('bedding');
      expect(b.min).toEqual(p(l.bedding.min.x, 0, l.bedding.min.z));
      expect(b.max.x).toBe(l.bedding.max.x);
      expect(b.max.y).toBeCloseTo(0.08 + 0.03, 12);
      const m = by('manger');
      expect(m.min.x).toBeCloseTo(l.manger.min.x - 0.03, 12);
      expect(m.max.y).toBeCloseTo(l.manger.max.y + 0.45, 12);
    }
  });

  it('throws for a number that is no box', () => {
    expect(() => fixtureVolumes(9, 0)).toThrow();
  });
});

describe('spotPointsFrom', () => {
  const eye = p(0, 0.5, 5);
  const always = () => true;
  const volumes = SPOTS.map((spot, i) => ({
    type: 'capsule',
    owner: 'spot',
    spot,
    a: p(i * 0.5 - 3.5, 0.2, 0),
    b: p(i * 0.5 - 3.5, 0.8, 0),
    radius: 0.1,
  }));

  it('gives every spot a point that a ray from the eye meets first at that spot', () => {
    const points = spotPointsFrom(volumes, eye, always);
    expect(Object.keys(points).sort()).toEqual([...SPOTS].sort());
    for (const spot of SPOTS) {
      expect(points[spot], spot).not.toBeNull();
      const hit = pickHit(
        volumes,
        ray(eye, p(points[spot].x - eye.x, points[spot].y - eye.y, points[spot].z - eye.z)),
        'spot',
      );
      expect(hit.spot).toBe(spot);
      expect(hit.point.x).toBeCloseTo(points[spot].x, 9);
    }
  });

  it('tries the middle of the capsule first and then further candidates', () => {
    const middle = spotPointsFrom(volumes, eye, always).head;
    const spotVolume = volumes.find((v) => v.spot === 'head');
    expect(Math.abs(middle.y - 0.5)).toBeLessThan(0.1);
    expect(Math.abs(middle.x - spotVolume.a.x)).toBeLessThan(0.1);
    // the middle is out of view: the next candidates are tried
    const limit = (point) => point.y > 0.55;
    const next = spotPointsFrom(volumes, eye, limit).head;
    expect(next).not.toBeNull();
    expect(next.y).toBeGreaterThan(0.55);
  });

  it('gives null for a spot without a candidate in the view, or without a volume', () => {
    const none = spotPointsFrom(volumes, eye, (point) => point.x > 0.2);
    expect(none.neckShoulder).toBeNull();
    expect(none.legFL).toBeNull();
    const empty = spotPointsFrom([], eye, always);
    expect(Object.values(empty).every((v) => v === null)).toBe(true);
    expect(Object.keys(empty)).toHaveLength(SPOTS.length);
  });

  describe('avoids a point whose ray crosses the mouth volume, the manger or the trough', () => {
    const target = volumes.find((v) => v.spot === 'legFL');
    const mid = { x: target.a.x, y: 0.5, z: 0 };
    /** The point on the ray from the eye to the middle of the target: 0 at the eye, 1 at the target. */
    const along = (f) =>
      p(eye.x + (mid.x - eye.x) * f, eye.y + (mid.y - eye.y) * f, eye.z + (mid.z - eye.z) * f);
    const slab = (owner, f) => {
      const c = along(f);
      return {
        type: 'box',
        owner,
        min: p(c.x - 0.3, c.y - 0.05, c.z - 0.3),
        max: p(c.x + 0.3, c.y + 0.05, c.z + 0.3),
      };
    };
    const shield = (f) => {
      const c = along(f);
      return {
        type: 'capsule',
        owner: 'mouth',
        spot: null,
        a: p(c.x, c.y - 0.01, c.z),
        b: p(c.x, c.y + 0.01, c.z),
        radius: 0.05,
      };
    };
    const crosses = (blocker, point) => {
      const r = ray(eye, p(point.x - eye.x, point.y - eye.y, point.z - eye.z));
      return blocker.type === 'box'
        ? rayHitsAabb(r, blocker.min, blocker.max) !== null
        : rayHitsCapsule(r, blocker.a, blocker.b, blocker.radius) !== null;
    };
    const free = spotPointsFrom(volumes, eye, always).legFL;

    it('takes the middle of the capsule when nothing is in the way', () => {
      expect(free.y).toBeCloseTo(0.5, 1);
    });

    for (const [name, blocker] of [
      ['a trough in front of the point', slab('trough', 0.7)],
      ['a trough behind the point', slab('trough', 1.3)],
      ['a manger in front of the point', slab('manger', 0.7)],
      ['a manger behind the point', slab('manger', 1.3)],
      ['the mouth volume in front of the point', shield(0.7)],
      ['the mouth volume behind the point', shield(1.3)],
    ]) {
      it(`gives a point whose whole ray misses ${name}`, () => {
        const point = spotPointsFrom([...volumes, blocker], eye, always).legFL;
        expect(point).not.toBeNull();
        expect(Math.hypot(point.x - free.x, point.y - free.y, point.z - free.z)).toBeGreaterThan(
          0.01,
        );
        expect(crosses(blocker, point), name).toBe(false);
        // the point is still met first by this spot
        const direction = p(point.x - eye.x, point.y - eye.y, point.z - eye.z);
        expect(pickHit(volumes, ray(eye, direction), 'spot').spot).toBe('legFL');
      });
    }

    it('lets the head stand in the mouth volume that its own shape makes', () => {
      const head = volumes.find((v) => v.spot === 'head');
      const mouth = { ...head, owner: 'mouth', radius: head.radius + 0.1 };
      const point = spotPointsFrom([...volumes, mouth], eye, always).head;
      expect(point.y).toBeCloseTo(0.5, 1);
    });
  });

  it('falls back to the first candidate that is merely blocked when no clear one exists', () => {
    const wall = {
      type: 'box',
      owner: 'trough',
      min: p(-5, -1, 2),
      max: p(5, 2, 3),
    };
    const points = spotPointsFrom([...volumes, wall], eye, always);
    expect(points.head).not.toBeNull();
  });
});

// --- the real horse in the real scene ------------------------------------------------------------

const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const TABLET = ['whole', 'rows', 'columns'].map((kind) => ({
  x: 0,
  y: 0,
  width: kind === 'columns' ? 872 : 1024,
  height: kind === 'rows' ? 616 : 768,
  viewWidth: 1024,
  viewHeight: 768,
}));
/** The fixed free areas of the unit tests and the three of the tablet (1024 x 768). */
const RECTS = [...TEST_RECTS, ...TABLET];
const sizeOf = (box) => (box % 2 === 1 ? 'horse' : 'pony');

const view = { x: 1280, y: 800 };
let stable;
const spotsOf = () => Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
const rosterOf = ({ blanket = false } = {}) =>
  BOXES.map((box) => ({
    box,
    condition: null,
    horse: {
      box,
      size: sizeOf(box),
      coat: 'bay',
      marking: 'star',
      open: [],
      spotDirt: spotsOf(),
      boxState: 'clean',
      blanket,
    },
  }));
const advance = (seconds, dt = 0.1) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) stable.update(dt);
};
const quiet = () => {
  for (const box of BOXES) stable.horse(box).setCare({ head: null, eating: false, hoof: null });
  advance(2);
};

beforeAll(() => {
  installFakeCanvas();
  stable = createStableScene(
    {
      shadowMap: { enabled: true },
      capabilities: { getMaxAnisotropy: () => 8 },
      getSize: (v) => v.set(view.x, view.y),
    },
    { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED) },
  );
  stable.setRoster(rosterOf());
  quiet();
});
afterAll(() => stable.dispose());

/** The close view of `box` in `rect`: camera and scene are set, `ray(x, y)` is the ray of a pixel. */
function look(box, rect) {
  view.x = rect.viewWidth;
  view.y = rect.viewHeight;
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, view.x / view.y, 0.1, 100);
  stable.setFocus(box, 'close', { viewRect: rect, immediate: true });
  stable.update(0, camera);
  const horse = stable.horse(box);
  const pose = closeShot(STABLE_LAYOUT, box, horse.size, rect);
  return {
    box,
    rect,
    pose,
    horse,
    camera,
    ray: (x, y) => rayThroughPixel(pose, rect, x, y),
    /** The ray through the screen position of a world point (the way the stage does it). */
    through: (point) => {
      const px = stable.project(point);
      return stable.rayAt(px.x, px.y);
    },
    volumes: () => [...horseVolumes(horse), ...fixtureVolumes(box, stable.anchors(box).bedding.y)],
  };
}

/** The pixel rectangle that the volumes of the horse cover (a hull of their end spheres). */
function hullOf(volumes, rect) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const v of volumes) {
    if (v.type !== 'capsule') continue;
    for (const end of [v.a, v.b]) {
      for (const [dx, dy, dz] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ]) {
        const px = stable.project({
          x: end.x + dx * v.radius,
          y: end.y + dy * v.radius,
          z: end.z + dz * v.radius,
        });
        x0 = Math.min(x0, px.x);
        y0 = Math.min(y0, px.y);
        x1 = Math.max(x1, px.x);
        y1 = Math.max(y1, px.y);
      }
    }
  }
  return {
    x0: Math.max(rect.x, Math.floor(x0)),
    y0: Math.max(rect.y, Math.floor(y0)),
    x1: Math.min(rect.x + rect.width, Math.ceil(x1)),
    y1: Math.min(rect.y + rect.height, Math.ceil(y1)),
  };
}

/** Calls `fn(x, y)` on a raster of `step` pixels over the box { x0, y0, x1, y1 }. */
function raster(hull, step, fn) {
  for (let y = hull.y0 + step / 2; y < hull.y1; y += step) {
    for (let x = hull.x0 + step / 2; x < hull.x1; x += step) fn(x, y);
  }
}

const insideRect = (px, rect, margin = 0) =>
  px.x >= rect.x + margin &&
  px.x <= rect.x + rect.width - margin &&
  px.y >= rect.y + margin &&
  px.y <= rect.y + rect.height - margin;

describe('coverage of the real horse (STA-014b task 4)', () => {
  /** The vertices of a skinned mesh in the world, flat. */
  const worldOf = (mesh) => {
    const baked = bakeSkinnedGeometry(mesh.geometry, mesh);
    const out = [];
    const v = new THREE.Vector3();
    const p = baked.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      out.push({ x: v.x, y: v.y, z: v.z });
    }
    baked.dispose();
    return out;
  };
  const distance = (volume, p) => {
    const ab = {
      x: volume.b.x - volume.a.x,
      y: volume.b.y - volume.a.y,
      z: volume.b.z - volume.a.z,
    };
    const ap = { x: p.x - volume.a.x, y: p.y - volume.a.y, z: p.z - volume.a.z };
    const l = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z;
    const t = l > 0 ? Math.max(0, Math.min(1, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / l)) : 0;
    return Math.hypot(ap.x - ab.x * t, ap.y - ab.y * t, ap.z - ab.z * t);
  };
  const inside = (volume, p) => distance(volume, p) <= volume.radius;

  for (const box of [1, 2]) {
    it(`holds every vertex of the body of box ${box} in a volume, 90 % of each spot in its own`, () => {
      look(box, TEST_RECTS[5]);
      advance(1);
      const horse = stable.horse(box);
      const body = horse.object.getObjectByName('horse-body');
      horse.object.updateMatrixWorld(true);
      const world = worldOf(body);
      const { aRest, aMat, aFace } = body.geometry.attributes;
      const volumes = horseVolumes(horse).filter((v) => v.owner === 'spot');
      const stats = new Map();
      let outside = 0;
      for (let i = 0; i < world.length; i += 1) {
        const index = spotAt(
          [0, 1, 2].map((c) => aRest.getComponent(i, c)),
          [0, 1, 2, 3].map((c) => aMat.getComponent(i, c)),
          [0, 1, 2].map((c) => aFace.getComponent(i, c)),
        );
        const any = volumes.some((v) => inside(v, world[i]));
        if (!any) outside += 1;
        if (index < 0) continue;
        const spot = SPOTS[index];
        const own = volumes.some((v) => v.spot === spot && inside(v, world[i]));
        const s = stats.get(spot) ?? { n: 0, own: 0 };
        s.n += 1;
        if (own) s.own += 1;
        stats.set(spot, s);
      }
      expect(outside).toBe(0);
      expect([...stats.keys()].sort()).toEqual([...SPOTS].sort());
      for (const [spot, s] of stats) expect(s.own / s.n, spot).toBeGreaterThanOrEqual(0.9);
    });

    it(`holds every vertex of the blanket of box ${box} in a volume`, () => {
      stable.setRoster(rosterOf({ blanket: true }));
      look(box, TEST_RECTS[5]);
      quiet();
      try {
        const horse = stable.horse(box);
        const blanket = horse.object.getObjectByName('horse-blanket');
        expect(blanket).toBeTruthy();
        horse.object.updateMatrixWorld(true);
        const volumes = horseVolumes(horse).filter((v) => v.owner === 'spot');
        const outside = worldOf(blanket).filter((p) => !volumes.some((v) => inside(v, p)));
        expect(outside).toEqual([]);
      } finally {
        stable.setRoster(rosterOf());
        quiet();
      }
    });
  }
});

describe('H1, H13: every target can be tapped in the close view', () => {
  const label = (rect) =>
    `${rect.viewWidth} x ${rect.viewHeight}, free ${rect.width} x ${rect.height}`;

  for (const rect of RECTS) {
    it(
      `gives each of the 14 spots, the trough and the floor a point at which a tap hits exactly it (${label(rect)})`,
      {
        timeout: 60_000,
      },
      () => {
        for (const box of BOXES) {
          const shot = look(box, rect);
          const points = stable.spotPoints(box);
          expect(Object.keys(points).sort()).toEqual([...SPOTS].sort());
          for (const spot of SPOTS) {
            const point = points[spot];
            expect(point, `${box} ${spot}`).not.toBeNull();
            const px = stable.project(point);
            expect(insideRect(px, rect, 4), `${box} ${spot} on the screen`).toBe(true);
            const hit = stable.pick(stable.rayAt(px.x, px.y), 'spot', { box });
            expect(hit, `${box} ${spot}`).toMatchObject({ kind: 'spot', spot, box });
          }
          const anchors = stable.anchors(box);
          for (const [filter, point] of [
            ['trough', anchors.trough],
            ['bedding', anchors.bedding],
          ]) {
            const px = stable.project(point);
            expect(insideRect(px, rect, 4), `${box} ${filter} on the screen`).toBe(true);
            expect(
              stable.pick(shot.through(point), filter, { box }),
              `${box} ${filter}`,
            ).toMatchObject({
              kind: filter,
              box,
            });
          }
        }
      },
    );
  }

  it(
    'leaves every spot an area of at least 16 raster points at 568 x 320 and 100 at the tablet and 1280 x 800',
    {
      timeout: 60_000,
    },
    () => {
      for (const rect of RECTS) {
        const need = rect.viewWidth === 568 ? 16 : 100;
        for (const box of [1, 4, 8]) {
          const shot = look(box, rect);
          const volumes = shot.volumes();
          const area = Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
          raster(hullOf(volumes, rect), 2, (x, y) => {
            const hit = pickHit(volumes, shot.ray(x, y), 'spot');
            if (hit) area[hit.spot] += 1;
          });
          for (const spot of SPOTS) {
            expect(area[spot], `${label(rect)} box ${box} ${spot}`).toBeGreaterThanOrEqual(need);
          }
        }
      }
    },
  );
});

// --- helpers of the pictures ---------------------------------------------------------------------

/** Every filter of the stage on a raster over the whole free area: a list of "kind spot" strings. */
function rasterAll(shot, step, options = {}) {
  const out = [];
  const { rect } = shot;
  for (let y = rect.y + step / 2; y < rect.y + rect.height; y += step) {
    for (let x = rect.x + step / 2; x < rect.x + rect.width; x += step) {
      const ray = stable.rayAt(x, y);
      out.push(
        PICK_FILTERS.map((filter) => {
          const hit = stable.pick(ray, filter, { box: shot.box, ...options });
          return hit ? `${hit.kind}:${hit.spot}` : '-';
        }).join(' '),
      );
    }
  }
  return out;
}

/** The baked real meshes of the horse as targets of a raycaster: the body and, if worn, the blanket. */
function realMeshes(horse) {
  const meshes = [bodyMesh({ horse })];
  meshes[0].name = 'horse-body';
  const blanket = horse.object.getObjectByName('horse-blanket');
  if (blanket?.geometry.attributes.position) {
    const baked = new THREE.Mesh(
      bakeSkinnedGeometry(blanket.geometry, blanket),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    );
    baked.name = 'horse-blanket';
    baked.matrixAutoUpdate = false;
    baked.matrix.copy(blanket.matrixWorld);
    baked.updateMatrixWorld(true);
    meshes.push(baked);
  }
  return meshes;
}
const disposeMeshes = (meshes) => meshes.forEach((m) => m.geometry.dispose());

/** The first thing of the real meshes that the ray meets: { name, point, vertex } or null. */
function realHit(meshes, ray) {
  const caster = new THREE.Raycaster(
    new THREE.Vector3(ray.origin.x, ray.origin.y, ray.origin.z),
    new THREE.Vector3(ray.direction.x, ray.direction.y, ray.direction.z),
  );
  const hit = caster.intersectObjects(meshes, false)[0];
  return hit
    ? { name: hit.object.name, point: hit.point, face: hit.face, object: hit.object }
    : null;
}

describe('H2: the hidden front hides nothing', () => {
  it(
    'gives the same answers of all six filters with the front shown and hidden',
    {
      timeout: 60_000,
    },
    () => {
      for (const box of [1, 2]) {
        for (const [rect, step] of [
          [TEST_RECTS[2], 8],
          [TEST_RECTS[5], 16],
        ]) {
          const shot = look(box, rect);
          const hidden = rasterAll(shot, step);
          stable.setFront(box, true);
          const shown = rasterAll(shot, step);
          stable.setFront(box, false);
          expect(shown).toEqual(hidden);
          expect(hidden.some((line) => line !== '- - - - - -')).toBe(true);
        }
      }
    },
  );

  it(
    'hits hooves, legs, trough and floor through the plane of the front plates and the door',
    {
      timeout: 60_000,
    },
    () => {
      let throughPlates = 0;
      for (const box of BOXES) {
        const shot = look(box, TEST_RECTS[2]);
        const l = boxLayout(box);
        const th = { horse: shot.horse, profile: profileFor(shot.horse.size) };
        const eye = shot.pose.position;
        const onFront = (target) => {
          const t = (0.03 - eye.z) / (target.z - eye.z);
          const x = eye.x + (target.x - eye.x) * t;
          const y = eye.y + (target.y - eye.y) * t;
          const inPlate =
            l.front.plates.some((p) => x >= p.x0 && x <= p.x1) && y <= l.front.gridTop;
          const inDoor = Math.abs(x - l.door.closedX) <= l.door.width / 2 && y <= l.door.height;
          return inPlate || inDoor;
        };
        const cases = [];
        const hooves = hoofPoints(th);
        ['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR'].forEach((spot, i) => {
          // the far hooves are hidden by the near legs: only the near ones are tapped at the tip
          if (spot.endsWith('L')) {
            cases.push({ target: hooves[i], filter: 'spot', tool: 'hoofPick', spot });
          }
        });
        for (const v of shot.volumes()) {
          if (v.owner !== 'spot' || !/^leg/.test(v.spot) || v.a.y - v.b.y < 0.3) continue;
          const mid = { x: (v.a.x + v.b.x) / 2, y: (v.a.y + v.b.y) / 2, z: (v.a.z + v.b.z) / 2 };
          if (v.spot.endsWith('L')) {
            cases.push({ target: mid, filter: 'spot', tool: 'dandy', spot: v.spot });
          } else cases.push({ target: mid, filter: 'horse' });
        }
        const anchors = stable.anchors(box);
        cases.push({ target: anchors.trough, filter: 'trough' });
        cases.push({ target: anchors.bedding, filter: 'bedding' });
        for (const c of cases) {
          if (!onFront(c.target)) continue;
          throughPlates += 1;
          const hit = stable.pick(shot.through(c.target), c.filter, { box, tool: c.tool });
          expect(hit, `box ${box} ${c.filter} ${c.spot ?? ''}`).not.toBeNull();
          expect(hit.kind).toBe(c.filter);
          if (c.spot) expect(hit.spot).toBe(c.spot);
        }
      }
      expect(throughPlates).toBeGreaterThan(8);
    },
  );
});

describe('H3, H4: tools and the hand', () => {
  it('hits for every tool exactly the spots of the tool, at all 14 spot points', () => {
    for (const box of BOXES) {
      const shot = look(box, TEST_RECTS[2]);
      const points = stable.spotPoints(box);
      for (const tool of TOOLS) {
        for (const spot of SPOTS) {
          const hit = stable.pick(shot.through(points[spot]), 'spot', { box, tool });
          if (TOOL_SPOTS[tool].includes(spot)) {
            expect(hit, `${box} ${tool} ${spot}`).toMatchObject({ kind: 'spot', spot });
          } else {
            expect(hit, `${box} ${tool} ${spot}`).toBeNull();
          }
        }
      }
    }
  });

  it('gives the hand a hit at neck and shoulder only, also at the pet anchor', () => {
    for (const box of BOXES) {
      const shot = look(box, TEST_RECTS[2]);
      const points = stable.spotPoints(box);
      for (const spot of SPOTS) {
        const hit = stable.pick(shot.through(points[spot]), 'pet', { box });
        if (spot === 'neckShoulder') {
          expect(hit, `${box}`).toMatchObject({ kind: 'pet', spot: 'neckShoulder', box });
        } else {
          expect(hit, `${box} ${spot}`).toBeNull();
        }
      }
      const pet = stable.anchors(box).pet;
      expect(stable.pick(shot.through(pet), 'pet', { box })).toMatchObject({ kind: 'pet' });
    }
  });
});

describe('H5, H6, H7: blanket, the whole horse, the head', () => {
  it(
    'does not change a single answer when the blanket lies on the horse',
    { timeout: 60_000 },
    () => {
      const before = [];
      const after = [];
      for (const box of [1, 2]) {
        const shot = look(box, TEST_RECTS[2]);
        before.push(rasterAll(shot, 8));
      }
      stable.setRoster(rosterOf({ blanket: true }));
      try {
        for (const box of [1, 2]) {
          const shot = look(box, TEST_RECTS[2]); // dt 0: the horse stands where it stood
          expect(shot.horse.object.getObjectByName('horse-blanket')).toBeTruthy();
          after.push(rasterAll(shot, 8));
        }
      } finally {
        stable.setRoster(rosterOf());
        quiet();
      }
      expect(after).toEqual(before);
    },
  );

  it(
    'lets the hand and the body tools hit wherever the real blanket is seen',
    { timeout: 60_000 },
    () => {
      stable.setRoster(rosterOf({ blanket: true }));
      quiet();
      try {
        let onBlanket = 0;
        let onShoulder = 0;
        for (const box of [1, 2]) {
          const shot = look(box, TEST_RECTS[5]);
          advance(1);
          const meshes = realMeshes(shot.horse);
          expect(meshes.some((m) => m.name === 'horse-blanket')).toBe(true);
          const profile = profileFor(shot.horse.size);
          const inverse = shot.horse.object.matrixWorld.clone().invert();
          const shoulderZ = restPoint(profile, [0, 1.3, SPOT_ZONES.zShoulder])[2] + 0.03;
          const volumes = shot.volumes();
          raster(hullOf(volumes, TEST_RECTS[5]), 8, (x, y) => {
            const ray = shot.ray(x, y);
            const first = realHit(meshes, ray);
            if (!first || first.name !== 'horse-blanket') return;
            onBlanket += 1;
            for (const tool of ['curry', 'body']) {
              const hit = pickHit(volumes, ray, 'spot', { tool });
              expect(hit, `${box} ${tool} at ${x},${y}`).not.toBeNull();
              expect(['neckShoulder', 'backBelly', 'croup']).toContain(hit.spot);
            }
            const rest = first.point.clone().applyMatrix4(inverse);
            if (rest.z + profile.rest.front.hoof[2] >= shoulderZ) {
              onShoulder += 1;
              expect(pickHit(volumes, ray, 'pet'), `${box} pet at ${x},${y}`).not.toBeNull();
            }
          });
          disposeMeshes(meshes);
        }
        expect(onBlanket).toBeGreaterThan(50);
        expect(onShoulder).toBeGreaterThan(10);
      } finally {
        stable.setRoster(rosterOf());
        quiet();
      }
    },
  );

  it(
    'hits the whole horse at all spot points and at 99 % of the real body',
    { timeout: 60_000 },
    () => {
      for (const box of BOXES) {
        const shot = look(box, TEST_RECTS[2]);
        const points = stable.spotPoints(box);
        for (const spot of SPOTS) {
          expect(
            stable.pick(shot.through(points[spot]), 'horse', { box }),
            `${box} ${spot}`,
          ).toMatchObject({ kind: 'horse', box });
        }
      }
      let total = 0;
      let missed = 0;
      for (const box of [1, 2, 3, 4]) {
        for (const rect of [TEST_RECTS[2], TEST_RECTS[5], TABLET[0]]) {
          const shot = look(box, rect);
          const meshes = realMeshes(shot.horse);
          const volumes = shot.volumes();
          raster(hullOf(volumes, rect), 8, (x, y) => {
            const ray = shot.ray(x, y);
            if (!realHit(meshes, ray)) return;
            total += 1;
            if (!pickHit(volumes, ray, 'horse')) missed += 1;
          });
          disposeMeshes(meshes);
        }
      }
      expect(total).toBeGreaterThan(500);
      expect(missed / total).toBeLessThanOrEqual(0.01);
    },
  );

  it(
    'hits the mouth at the head point, the mouth anchor and everywhere on the real head',
    {
      timeout: 60_000,
    },
    () => {
      for (const box of BOXES) {
        const shot = look(box, TEST_RECTS[2]);
        const points = stable.spotPoints(box);
        for (const spot of SPOTS) {
          const hit = stable.pick(shot.through(points[spot]), 'mouth', { box });
          if (spot === 'head') expect(hit, `${box}`).toMatchObject({ kind: 'mouth', box });
          else expect(hit, `${box} ${spot}`).toBeNull();
        }
        expect(
          stable.pick(shot.through(stable.anchors(box).mouth), 'mouth', { box }),
        ).toMatchObject({
          kind: 'mouth',
        });
      }
      let onHead = 0;
      for (const box of [1, 2]) {
        for (const rect of [TEST_RECTS[2], TEST_RECTS[5]]) {
          const shot = look(box, rect);
          const meshes = realMeshes(shot.horse);
          const volumes = shot.volumes();
          raster(hullOf(volumes, rect), 6, (x, y) => {
            const ray = shot.ray(x, y);
            const first = realHit(meshes, ray);
            if (!first || first.name !== 'horse-body') return;
            const { aRest, aMat, aFace } = first.object.geometry.attributes;
            const i = first.face.a;
            const index = spotAt(
              [0, 1, 2].map((c) => aRest.getComponent(i, c)),
              [0, 1, 2, 3].map((c) => aMat.getComponent(i, c)),
              [0, 1, 2].map((c) => aFace.getComponent(i, c)),
            );
            if (SPOTS[index] !== 'head') return;
            onHead += 1;
            expect(pickHit(volumes, ray, 'mouth'), `${box} at ${x},${y}`).not.toBeNull();
          });
          disposeMeshes(meshes);
        }
      }
      expect(onHead).toBeGreaterThan(30);
    },
  );
});

/** The distance of every point of a list of world points to the ray (the smallest one). */
function nearestToRay(points, ray) {
  let best = Infinity;
  const d = ray.direction;
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] - ray.origin.x;
    const y = points[i + 1] - ray.origin.y;
    const z = points[i + 2] - ray.origin.z;
    const t = Math.max(0, x * d.x + y * d.y + z * d.z);
    best = Math.min(best, Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t));
  }
  return best;
}
const FAR_FROM_HORSE = 0.35;

describe('H8, H9: trough, manger and the space beside the horse', () => {
  it('hits the trough at its middle and eight points of its rim, nothing else', () => {
    for (const box of BOXES) {
      const shot = look(box, TEST_RECTS[2]);
      const t = boxLayout(box).trough;
      const anchors = stable.anchors(box);
      const rim = Array.from({ length: 8 }, (_, i) => ({
        x: t.center.x + t.radius * Math.cos((i * Math.PI) / 4),
        y: t.rim,
        z: t.center.z + t.radius * Math.sin((i * Math.PI) / 4),
      }));
      for (const point of [anchors.trough, ...rim]) {
        expect(stable.pick(shot.through(point), 'trough', { box }), `${box}`).toMatchObject({
          kind: 'trough',
          box,
        });
      }
      const points = stable.spotPoints(box);
      for (const spot of SPOTS) {
        expect(
          stable.pick(shot.through(points[spot]), 'trough', { box }),
          `${box} ${spot}`,
        ).toBeNull();
      }
      expect(stable.pick(shot.through(anchors.manger), 'trough', { box })).toBeNull();
    }
  });

  it('gives no horse and no mouth at trough, manger and floor while the horse stands', () => {
    for (const box of BOXES) {
      const shot = look(box, TEST_RECTS[2]);
      const anchors = stable.anchors(box);
      for (const name of ['trough', 'manger', 'bedding']) {
        const ray = shot.through(anchors[name]);
        for (const filter of ['horse', 'mouth']) {
          expect(stable.pick(ray, filter, { box }), `${box} ${name} ${filter}`).toBeNull();
        }
      }
    }
  });

  it(
    'gives no horse and no mouth beside the horse, at the manger and the trough with the head there',
    {
      timeout: 60_000,
    },
    () => {
      let beside = 0;
      let atFixtures = 0;
      for (const [head, eating] of [
        [null, false],
        ['manger', true],
        ['trough', false],
      ]) {
        for (const box of [1, 2]) stable.horse(box).setCare({ head, eating });
        advance(6);
        for (const box of [1, 2]) {
          const shot = look(box, TEST_RECTS[5]);
          const vertices = worldVertices({ horse: shot.horse });
          const volumes = shot.volumes();
          const fixtures = volumes.filter((v) => v.type === 'box');
          raster(
            { x0: 0, y0: 0, x1: TEST_RECTS[5].width, y1: TEST_RECTS[5].height },
            10,
            (x, y) => {
              const ray = shot.ray(x, y);
              if (nearestToRay(vertices, ray) <= FAR_FROM_HORSE) return;
              beside += 1;
              const onFixture = fixtures.some(
                (f) =>
                  (f.owner === 'manger' || f.owner === 'trough') &&
                  rayHitsAabb(ray, f.min, f.max) !== null,
              );
              if (onFixture) atFixtures += 1;
              for (const filter of ['horse', 'mouth']) {
                expect(
                  pickHit(volumes, ray, filter),
                  `${box} ${head} ${filter} ${x},${y}`,
                ).toBeNull();
              }
            },
          );
        }
      }
      for (const box of [1, 2]) stable.horse(box).setCare({ head: null, eating: false });
      quiet();
      expect(beside).toBeGreaterThan(500);
      expect(atFixtures).toBeGreaterThan(5);
    },
  );
});

describe('H8: the spot points stay clear of the manger and the trough', () => {
  it(
    'sends no ray to a spot point through the trough or the manger, also with the head there',
    { timeout: 120_000 },
    () => {
      let checked = 0;
      for (const [head, eating] of [
        [null, false],
        ['manger', true],
        ['trough', false],
      ]) {
        for (const box of [1, 2]) stable.horse(box).setCare({ head, eating });
        advance(6);
        for (const rect of [TEST_RECTS[5], TABLET[0]]) {
          for (const box of [1, 2]) {
            const shot = look(box, rect);
            const fixtures = fixtureVolumes(box, stable.anchors(box).bedding.y).filter(
              (f) => f.owner === 'manger' || f.owner === 'trough',
            );
            const points = stable.spotPoints(box);
            for (const spot of SPOTS) {
              expect(points[spot], `${box} ${head} ${spot}`).not.toBeNull();
              const ray = shot.through(points[spot]);
              for (const f of fixtures) {
                expect(
                  rayHitsAabb(ray, f.min, f.max),
                  `${box} ${head} ${spot} through ${f.owner}`,
                ).toBeNull();
              }
              checked += 1;
            }
          }
        }
      }
      for (const box of [1, 2]) stable.horse(box).setCare({ head: null, eating: false });
      quiet();
      expect(checked).toBe(3 * 2 * 2 * SPOTS.length);
    },
  );
});

describe('H10: the head follows the movement and wins over manger and trough', () => {
  const STEP = 1 / 30;

  it(
    'hits the mouth and the horse at the mouth all through 20 s of eating and a drink',
    {
      timeout: 60_000,
    },
    () => {
      for (const box of [1, 2]) {
        stable.setSupplies(box, { hay: true, water: true });
        const shot = look(box, TEST_RECTS[2]);
        const horse = stable.horse(box);
        const fixtures = fixtureVolumes(box, stable.anchors(box).bedding.y);
        const manger = fixtures.find((f) => f.owner === 'manger');
        const trough = fixtures.find((f) => f.owner === 'trough');
        const run = (seconds, crossing) => {
          let crossed = 0;
          for (let t = 0; t < seconds; t += STEP) {
            stable.update(STEP);
            const ray = shot.through(stable.anchors(box).mouth);
            expect(stable.pick(ray, 'mouth', { box }), `${box} mouth at ${t}`).not.toBeNull();
            expect(stable.pick(ray, 'horse', { box }), `${box} horse at ${t}`).not.toBeNull();
            if (rayHitsAabb(ray, crossing.min, crossing.max) !== null) crossed += 1;
          }
          return crossed;
        };
        horse.setCare({ head: 'manger', eating: true });
        expect(run(20, manger), `${box} eating`).toBeGreaterThan(0);
        horse.setCare({ head: 'trough', eating: false });
        const seconds = horse.emote('drink');
        expect(seconds).toBeGreaterThan(1);
        expect(run(seconds + 0.5, trough), `${box} drinking`).toBeGreaterThan(0);
        horse.setCare({ head: null, eating: false });
        quiet();
      }
    },
  );
});

describe('H11: the floor of the box', () => {
  it('hits the bedding in every state, and not the rear wall above it', () => {
    for (const box of [1, 2]) {
      const l = boxLayout(box);
      for (const state of ['dirty', 'mucked', 'clean']) {
        stable.setBoxState(box, state);
        const shot = look(box, TEST_RECTS[2]);
        const height = stable.anchors(box).bedding.y;
        for (let i = 0; i < 5; i += 1) {
          for (let j = 0; j < 5; j += 1) {
            const point = {
              x: l.bedding.min.x + ((l.bedding.max.x - l.bedding.min.x) * (i + 0.5)) / 5,
              y: height,
              z: l.bedding.min.z + ((l.bedding.max.z - l.bedding.min.z) * (j + 0.5)) / 5,
            };
            expect(
              stable.pick(shot.through(point), 'bedding', { box }),
              `${box} ${state} ${i},${j}`,
            ).toMatchObject({ kind: 'bedding', box });
          }
        }
        const wall = { x: l.center.x, y: 1.5, z: -STABLE_LAYOUT.box.depth };
        expect(stable.pick(shot.through(wall), 'bedding', { box }), `${box} ${state}`).toBeNull();
      }
      stable.setBoxState(box, 'clean');
    }
  });
});

describe('H12: the hits follow the horse when it moves', () => {
  const STEP = 0.5;
  const hoofIndex = { hoofFL: 0, hoofFR: 1, hoofHL: 2, hoofHR: 3 };
  const HOOF_SPOTS = Object.keys(hoofIndex);
  const mid = (v) => ({
    x: (v.a.x + v.b.x) / 2,
    y: (v.a.y + v.b.y) / 2,
    z: (v.a.z + v.b.z) / 2,
  });
  const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  const hoofVolume = (volumes, spot) => volumes.find((v) => v.owner === 'spot' && v.spot === spot);

  /** The middle of the capsule of the head against the head bone point (2 cm). */
  function headGap(shot) {
    const bone = shot.horse.bones.head;
    const profile = profileFor(shot.horse.size);
    const rest = new THREE.Vector3(...restPoint(profile, headPoint(0.125, 0, 0).toArray()));
    const expected = rest.sub(bone.userData.rest).applyMatrix4(bone.matrixWorld);
    const volumes = shot.volumes().filter((v) => v.owner === 'spot' && v.spot === 'head');
    return Math.min(...volumes.map((v) => gap(mid(v), expected)));
  }

  for (const box of [1, 2]) {
    it(
      `keeps the hoof volumes on the hooves and hits the lifted hoof (box ${box})`,
      {
        timeout: 60_000,
      },
      () => {
        const shot = look(box, TEST_RECTS[5]);
        const horse = stable.horse(box);
        const th = { horse, profile: profileFor(horse.size) };
        const rest = stable.spotPoints(box);
        for (const spot of ['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR']) {
          horse.setCare({ hoof: spot });
          let lifted = 0;
          for (let t = 0; t < 1.5; t += STEP) {
            advance(STEP, 0.05);
            const volumes = shot.volumes();
            const target = hoofPoints(th)[hoofIndex[spot]];
            const volume = hoofVolume(volumes, spot);
            expect(gap(mid(volume), target), `${box} ${spot} at ${t}`).toBeLessThanOrEqual(0.02);
            const hit = stable.pick(shot.through(target), 'spot', { box, tool: 'hoofPick' });
            if (hit) expect(hit.spot).toBe(spot);
            if (target.y > 0.05) {
              lifted += 1;
              expect(hit, `${box} ${spot} lifted at ${t}`).toMatchObject({ spot });
            }
          }
          expect(lifted, `${box} ${spot} lifted`).toBeGreaterThan(0);
          const now = stable.spotPoints(box)[spot];
          expect(gap(now, rest[spot]), `${box} ${spot} spot point moved`).toBeGreaterThan(0.01);
          horse.setCare({ hoof: null });
          advance(1.5, 0.05);
        }
      },
    );

    it(
      `keeps the head volume on the head, looking at the camera and standing for 30 s (box ${box})`,
      {
        timeout: 60_000,
      },
      () => {
        const shot = look(box, TEST_RECTS[5]);
        const horse = stable.horse(box);
        horse.setCare({ head: 'camera' });
        for (let t = 0; t < 2; t += STEP) {
          advance(STEP, 0.05);
          expect(headGap(shot), `${box} camera at ${t}`).toBeLessThanOrEqual(0.02);
          const hit = stable.pick(shot.through(stable.anchors(box).mouth), 'spot', {
            box,
            tool: 'sponge',
          });
          expect(hit, `${box} mouth at ${t}`).toMatchObject({ spot: 'head' });
        }
        horse.setCare({ head: null });
        advance(2, 0.05);
        const th = { horse, profile: profileFor(horse.size) };
        for (let t = 0; t < 30; t += STEP) {
          advance(STEP, 0.05);
          expect(headGap(shot), `${box} standing at ${t}`).toBeLessThanOrEqual(0.02);
          for (const spot of HOOF_SPOTS) {
            const volume = hoofVolume(shot.volumes(), spot);
            expect(gap(mid(volume), hoofPoints(th)[hoofIndex[spot]])).toBeLessThanOrEqual(0.02);
          }
        }
      },
    );
  }
});

// --- the decoration (STA-025b) ------------------------------------------------------------------

const LEVELS = ['low', 'medium', 'high'];
/** Every fixed decoration box of the three levels (by name once), and the fronts' parts of a box. */
const decorBoxes = () => {
  const seen = new Set();
  return LEVELS.flatMap((level) => decorParts(level)).filter((part) => {
    if (seen.has(part.name)) return false;
    seen.add(part.name);
    return true;
  });
};
const frontBoxes = (box) => {
  const x0 = boxLayout(box).x0;
  return frontDecorParts().map((part) => ({
    name: `${part.name}@${box}`,
    min: { x: part.min.x + x0, y: part.min.y, z: part.min.z },
    max: { x: part.max.x + x0, y: part.max.y, z: part.max.z },
  }));
};
/** The distance of the segment a-b to the box (sampled every 2 cm; 0 when it touches). */
function segmentBoxDistance(a, b, min, max) {
  const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const n = Math.max(1, Math.ceil(length / 0.02));
  let best = Infinity;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const p = {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    };
    const dx = Math.max(min.x - p.x, 0, p.x - max.x);
    const dy = Math.max(min.y - p.y, 0, p.y - max.y);
    const dz = Math.max(min.z - p.z, 0, p.z - max.z);
    best = Math.min(best, Math.hypot(dx, dy, dz));
  }
  return best;
}
const overlap = (a, b) =>
  a.min.x < b.max.x &&
  a.max.x > b.min.x &&
  a.min.y < b.max.y &&
  a.max.y > b.min.y &&
  a.min.z < b.max.z &&
  a.max.z > b.min.z;

describe('H1, H12: a tap on a visible leg or hoof hits that leg or hoof', () => {
  const LEGS = ['legFL', 'legFR', 'legHL', 'legHR'];
  const HOOVES = ['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR'];
  /** At least this share of the pixels where the real mesh shows a spot gives that spot. */
  const MIN_LEG = 0.5;
  const MIN_HOOF = 0.75;

  /** Per spot the pixels of the real body that show it and the ones where `pick` answers it. */
  function agreement(shot, tally, options = {}) {
    const meshes = realMeshes(shot.horse);
    const volumes = shot.volumes();
    raster(hullOf(volumes, shot.rect), 4, (x, y) => {
      const ray = shot.ray(x, y);
      const first = realHit(meshes, ray);
      if (!first || first.name !== 'horse-body') return;
      const { aRest, aMat, aFace } = first.object.geometry.attributes;
      const i = first.face.a;
      const index = spotAt(
        [0, 1, 2].map((c) => aRest.getComponent(i, c)),
        [0, 1, 2, 3].map((c) => aMat.getComponent(i, c)),
        [0, 1, 2].map((c) => aFace.getComponent(i, c)),
      );
      const spot = SPOTS[index];
      if (!spot || (options.only && spot !== options.only)) return;
      const hit = pickHit(volumes, ray, options.filter ?? 'spot', { tool: options.tool });
      const entry = tally[spot] ?? { n: 0, same: 0 };
      entry.n += 1;
      if (hit?.spot === spot) entry.same += 1;
      tally[spot] = entry;
    });
    disposeMeshes(meshes);
  }

  it(
    'hits the leg or hoof that the real horse shows at rest, also the far ones',
    { timeout: 180_000 },
    () => {
      const tally = {};
      for (const box of [1, 2]) {
        for (const rect of [TEST_RECTS[5], TABLET[0]]) agreement(look(box, rect), tally);
      }
      for (const spot of [...LEGS, ...HOOVES]) {
        const { n, same } = tally[spot];
        expect(n, `${spot} is seen`).toBeGreaterThan(10);
        const floor = spot.startsWith('hoof') ? MIN_HOOF : MIN_LEG;
        expect(same / n, `${spot} ${same}/${n}`).toBeGreaterThanOrEqual(floor);
      }
    },
  );

  it(
    'hits mane and tail on at least 80 % of the pixels where the real horse shows them (STA-014b#1a)',
    { timeout: 180_000 },
    () => {
      for (const [spot, tool] of [
        ['mane', 'comb'],
        ['tail', 'comb'],
      ]) {
        const tally = {};
        for (const box of [1, 2]) {
          for (const rect of [TEST_RECTS[5], TABLET[0]]) {
            agreement(look(box, rect), tally, { only: spot, tool });
          }
        }
        const { n, same } = tally[spot];
        expect(n, `${spot} is seen`).toBeGreaterThan(10);
        expect(same / n, `${spot} ${same}/${n}`).toBeGreaterThanOrEqual(0.8);
      }
    },
  );

  it(
    'keeps neck skin and croup skin on the body tools: the hair rule does not cost them (STA-014b#1a)',
    { timeout: 180_000 },
    () => {
      for (const tool of ['body', 'curry']) {
        const tally = {};
        for (const box of [1, 2]) {
          for (const rect of [TEST_RECTS[5], TABLET[0]]) {
            agreement(look(box, rect), tally, { tool });
          }
        }
        // The levels before the hair rule (measured, see the appendix of the mini-spec STA-014b).
        for (const [spot, floor] of [
          ['neckShoulder', 0.94],
          ['croup', 0.89],
        ]) {
          const { n, same } = tally[spot];
          expect(n, `${spot} is seen`).toBeGreaterThan(10);
          expect(same / n, `${tool} ${spot} ${same}/${n}`).toBeGreaterThanOrEqual(floor);
        }
      }
    },
  );

  it(
    'pets on the visible neck skin, also where the mane hangs near (STA-014b#1a)',
    { timeout: 180_000 },
    () => {
      const tally = {};
      for (const box of [1, 2]) {
        for (const rect of [TEST_RECTS[5], TABLET[0]]) {
          agreement(look(box, rect), tally, { only: 'neckShoulder', filter: 'pet' });
        }
      }
      const { n, same } = tally.neckShoulder;
      expect(n, 'neck is seen').toBeGreaterThan(10);
      expect(same / n, `pet ${same}/${n}`).toBeGreaterThanOrEqual(0.94);
    },
  );

  it(
    'hits the lifted hoof that the real horse shows with the hoof pick, all four hooves',
    { timeout: 180_000 },
    () => {
      for (const spot of HOOVES) {
        const tally = {};
        for (const box of [1, 2]) {
          const horse = stable.horse(box);
          horse.setCare({ hoof: spot });
          advance(1.5, 0.05);
          agreement(look(box, TEST_RECTS[5]), tally, { only: spot, tool: 'hoofPick' });
          horse.setCare({ hoof: null });
          advance(1.5, 0.05);
        }
        const { n, same } = tally[spot];
        expect(n, `${spot} is seen`).toBeGreaterThan(8);
        expect(same / n, `${spot} lifted ${same}/${n}`).toBeGreaterThanOrEqual(MIN_HOOF);
      }
    },
  );
});

describe('the far leg behind the clean near leg (Zoe, 2026-12-10: the dandy brush is never done)', () => {
  /**
   * Per pair of legs the pixels where the real body shows one of the two legs (above the bedding)
   * and the spot that `pick` with the dandy brush gives there, with `open` as the open spots.
   */
  function legPixels(shot, legs, open) {
    const meshes = realMeshes(shot.horse);
    const volumes = shot.volumes();
    const bed = stable.anchors(shot.box).bedding.y;
    const tally = { n: 0, shown: {}, hit: {} };
    raster(hullOf(volumes, shot.rect), 4, (x, y) => {
      const ray = shot.ray(x, y);
      const first = realHit(meshes, ray);
      if (!first || first.name !== 'horse-body' || first.point.y < bed) return;
      const { aRest, aMat, aFace } = first.object.geometry.attributes;
      const i = first.face.a;
      const spot =
        SPOTS[
          spotAt(
            [0, 1, 2].map((c) => aRest.getComponent(i, c)),
            [0, 1, 2, 3].map((c) => aMat.getComponent(i, c)),
            [0, 1, 2].map((c) => aFace.getComponent(i, c)),
          )
        ];
      if (!legs.includes(spot)) return;
      const hit = pickHit(volumes, ray, 'spot', { tool: 'dandy', open })?.spot ?? 'none';
      tally.n += 1;
      tally.shown[spot] = (tally.shown[spot] ?? 0) + 1;
      tally.hit[hit] = (tally.hit[hit] ?? 0) + 1;
    });
    disposeMeshes(meshes);
    return tally;
  }

  /** Calls `fn(shot)` for boxes 1 and 2 in the three free areas of the tablet (one scene at a time). */
  const eachShot = (fn) => {
    for (const box of [1, 2]) for (const rect of TABLET) fn(look(box, rect));
  };

  it(
    'shows almost nothing of the far front leg: it stands behind the near one (the cause)',
    { timeout: 180_000 },
    () => {
      eachShot((shot) => {
        const { n, shown } = legPixels(shot, ['legFL', 'legFR'], []);
        expect(n, `box ${shot.box}`).toBeGreaterThan(50);
        expect((shown.legFR ?? 0) / n, `box ${shot.box} legFR shown`).toBeLessThan(0.15);
      });
    },
  );

  it(
    'a wipe over the front legs cleans the far front leg while it is the open one',
    { timeout: 180_000 },
    () => {
      eachShot((shot) => {
        const { n, hit } = legPixels(shot, ['legFL', 'legFR'], ['legFR']);
        expect((hit.legFR ?? 0) / n, `box ${shot.box} ${JSON.stringify(hit)}`).toBeGreaterThan(0.8);
      });
    },
  );

  it(
    'the same for the far hind leg, and the near legs keep their pixels while they are open',
    { timeout: 180_000 },
    () => {
      eachShot((shot) => {
        const hind = legPixels(shot, ['legHL', 'legHR'], ['legHR']);
        expect((hind.hit.legHR ?? 0) / hind.n, `box ${shot.box} hind`).toBeGreaterThan(0.8);
        const near = legPixels(shot, ['legFL', 'legFR'], ['legFL']);
        expect((near.hit.legFL ?? 0) / near.n, `box ${shot.box} near`).toBeGreaterThan(0.8);
      });
    },
  );
});

describe('STA-031: the pixels where the real horse shows a leg or a hoof, seen from round the horse', () => {
  /** The orbit view of `box` at `yaw`: camera, scene and the ray of a pixel (like `look`). */
  function lookAround(box, rect, yaw) {
    view.x = rect.viewWidth;
    view.y = rect.viewHeight;
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, view.x / view.y, 0.1, 100);
    stable.setFocus(box, 'close', { viewRect: rect, immediate: true });
    stable.setOrbit(0);
    stable.setOrbit(yaw);
    stable.update(0, camera);
    const horse = stable.horse(box);
    const pose = orbitShot(STABLE_LAYOUT, box, horse.size, rect, yaw);
    return {
      box,
      rect,
      horse,
      ray: (x, y) => rayThroughPixel(pose, rect, x, y),
      volumes: () => [
        ...horseVolumes(horse),
        ...fixtureVolumes(box, stable.anchors(box).bedding.y),
      ],
    };
  }
  afterAll(() => stable.setOrbit(0));

  /** Per spot: the pixels where the real body shows it and the ones where `pick` answers it. */
  function tally(yaw, spots, options = {}, boxes = [1, 2], rects = [TEST_RECTS[5], TABLET[0]]) {
    const out = {};
    for (const box of boxes) {
      for (const rect of rects) {
        const shot = lookAround(box, rect, yaw);
        const meshes = realMeshes(shot.horse);
        const volumes = shot.volumes();
        raster(hullOf(volumes, rect), 4, (x, y) => {
          const ray = shot.ray(x, y);
          const first = realHit(meshes, ray);
          if (!first || first.name !== 'horse-body') return;
          const { aRest, aMat, aFace } = first.object.geometry.attributes;
          const i = first.face.a;
          const spot =
            SPOTS[
              spotAt(
                [0, 1, 2].map((c) => aRest.getComponent(i, c)),
                [0, 1, 2, 3].map((c) => aMat.getComponent(i, c)),
                [0, 1, 2].map((c) => aFace.getComponent(i, c)),
              )
            ];
          if (!spots.includes(spot)) return;
          const hit = pickHit(volumes, ray, 'spot', options);
          const entry = out[spot] ?? { n: 0, same: 0 };
          entry.n += 1;
          if (hit?.spot === spot) entry.same += 1;
          out[spot] = entry;
        });
        disposeMeshes(meshes);
      }
    }
    return out;
  }

  /** The share of the pixels of a spot that answer it; failures name the spots below `floor`. */
  const shares = (found, spots, floor, failures, label) => {
    for (const spot of spots) {
      const { n, same } = found[spot] ?? { n: 0, same: 0 };
      if (n <= 10 || same / n <= floor) failures.push(`${label} ${spot} ${same}/${n}`);
    }
  };

  it(
    'from the wall side the right legs and hooves (now the near ones) hit their own spot',
    { timeout: 120_000 },
    () => {
      const failures = [];
      // a hoof is hit as it is at the aisle side (no tool: the first volume wins)
      shares(tally(Math.PI, ['hoofFR', 'hoofHR']), ['hoofFR', 'hoofHR'], 0.75, failures, 'hoof');
      // the leg that the tool still has open takes the pixels that show it (the far legs on this
      // side are the left ones now, hidden behind: the same rule as at the aisle side)
      for (const spot of ['legFR', 'legHR']) {
        const found = tally(Math.PI, [spot], { tool: 'dandy', open: [spot] });
        shares(found, [spot], 0.8, failures, `open ${spot}`);
      }
      expect(failures).toEqual([]);
    },
  );

  // one test per box (all 8 boxes, horse and pony): raycasting the real meshes is slow, and one test
  // over all boxes ran past the time limit of a test on the CI machine
  it.each(BOXES)(
    'from the wall side each open far leg and hoof wins its pixels in box %i (all 8 boxes, horse and pony)',
    { timeout: 120_000 },
    (box) => {
      // in play the hit test knows the tool and the open spots (the STA-019 open-spot redirect)
      const failures = [];
      const cases = [
        ['dandy', 'legFR'],
        ['dandy', 'legHR'],
        ['hoofPick', 'hoofFR'],
        ['hoofPick', 'hoofHR'],
      ];
      for (const [tool, spot] of cases) {
        const found = tally(Math.PI, [spot], { tool, open: [spot] }, [box], [TABLET[0]]);
        shares(found, [spot], 0.8, failures, `box ${box} ${sizeOf(box)} open ${spot}`);
      }
      expect(failures).toEqual([]);
    },
  );

  it.each(BOXES)(
    'from the wall side each far leg and hoof wins its pixels with the full open list of a fresh tool in box %i (all 8 boxes)',
    { timeout: 120_000 },
    (box) => {
      // in play a brush tool starts with all its legs (or hooves) open, so the open-spot redirect
      // cannot separate them: the camera-dependent far-leg rule has to do it (the legs turned
      // away from the camera grow)
      const failures = [];
      const cases = [
        ['dandy', ['legFR', 'legHR']],
        ['hoofPick', ['hoofFR', 'hoofHR']],
      ];
      for (const [tool, spots] of cases) {
        const open = [...TOOL_SPOTS[tool]];
        const found = tally(Math.PI, spots, { tool, open }, [box], [TABLET[0]]);
        shares(found, spots, 0.8, failures, `box ${box} ${sizeOf(box)} ${tool}`);
      }
      expect(failures).toEqual([]);
    },
  );

  it.each(BOXES)(
    'from the aisle side the near legs and every hoof win their pixels with the full open list of a fresh tool in box %i',
    { timeout: 120_000 },
    (box) => {
      // the same real-play list as above, seen from the other side: the legs of the aisle side show
      // nearly all of the leg pixels; the far legs behind them show a thin sliver (the open-spot
      // redirect cleans them once the near legs are done)
      const failures = [];
      const legs = tally(
        0,
        ['legFL', 'legHL'],
        { tool: 'dandy', open: [...TOOL_SPOTS.dandy] },
        [box],
        [TABLET[0]],
      );
      shares(legs, ['legFL', 'legHL'], 0.8, failures, `box ${box} ${sizeOf(box)} dandy`);
      const open = [...TOOL_SPOTS.hoofPick];
      const hooves = tally(0, open, { tool: 'hoofPick', open }, [box]); // both free areas: few pixels
      shares(hooves, open, 0.75, failures, `box ${box} ${sizeOf(box)} hoofPick`);
      expect(failures).toEqual([]);
    },
  );

  it(
    'from the wall side every leg keeps at least half of its pixels without knowing the open spots',
    { timeout: 120_000 },
    () => {
      // the same floor as at the aisle side (H1, H12 above): with both front legs open the far
      // one takes some pixels of the near one, see the offer in the ticket (open points)
      const failures = [];
      shares(tally(Math.PI, ['legFR', 'legHR']), ['legFR', 'legHR'], 0.5, failures, 'leg');
      expect(failures).toEqual([]);
    },
  );
});

describe('H14: the decoration keeps clear of the volumes', () => {
  it(
    'lets no decoration box touch a capsule or a cuboid, in rest, at manger, trough, camera and hooves',
    {
      timeout: 60_000,
    },
    () => {
      const postures = [
        { head: null, eating: false, hoof: null },
        { head: 'manger', eating: true, hoof: null },
        { head: 'trough', eating: false, hoof: null },
        { head: 'camera', eating: false, hoof: null },
        ...['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR'].map((hoof) => ({
          head: null,
          eating: false,
          hoof,
        })),
      ];
      const parts = decorBoxes();
      const clashes = [];
      for (const posture of postures) {
        for (const box of BOXES) stable.horse(box).setCare(posture);
        advance(posture.hoof ? 1.5 : 4, 0.05);
        for (const box of BOXES) {
          const near = [...parts, ...frontBoxes(box)];
          const l = boxLayout(box);
          const shown = near.filter((p) => p.max.x > l.x0 - 0.5 && p.min.x < l.x1 + 0.5);
          const volumes = [
            ...horseVolumes(stable.horse(box)),
            ...fixtureVolumes(box, stable.anchors(box).bedding.y),
          ];
          for (const v of volumes) {
            for (const p of shown) {
              const bad =
                v.type === 'capsule'
                  ? segmentBoxDistance(v.a, v.b, p.min, p.max) <= v.radius
                  : overlap(v, p);
              if (bad) {
                clashes.push(
                  `${box} ${v.owner} ${v.spot ?? ''} ${JSON.stringify(posture)} ~ ${p.name}`,
                );
              }
            }
          }
        }
      }
      for (const box of BOXES) stable.horse(box).setCare({ head: null, eating: false, hoof: null });
      quiet();
      expect([...new Set(clashes)]).toEqual([]);
    },
  );
});

describe('H15: a tap on the decoration does nothing of its own', () => {
  it(
    'gives null or the floor at the middle of every decoration part that is seen free of the horse',
    {
      timeout: 60_000,
    },
    () => {
      let checked = 0;
      for (const box of BOXES) {
        for (const rect of [TEST_RECTS[2], TEST_RECTS[5]]) {
          const shot = look(box, rect);
          const volumes = shot.volumes();
          for (const part of decorBoxes()) {
            const centre = {
              x: (part.min.x + part.max.x) / 2,
              y: (part.min.y + part.max.y) / 2,
              z: (part.min.z + part.max.z) / 2,
            };
            const px = stable.project(centre);
            if (!px.visible || !insideRect(px, rect)) continue;
            const ray = shot.through(centre);
            if (pickHit(volumes, ray, 'horse')) continue; // the horse is in the way: its own hit
            checked += 1;
            for (const filter of PICK_FILTERS) {
              const hit = pickHit(volumes, ray, filter);
              if (filter === 'bedding') continue;
              expect(hit, `${box} ${part.name} ${filter}`).toBeNull();
            }
          }
        }
      }
      expect(checked).toBeGreaterThan(30);
    },
  );

  it('answers a raster the same on the three levels', { timeout: 60_000 }, () => {
    const answers = [];
    try {
      for (const level of ['high', 'medium', 'low']) {
        stable.setQuality(QUALITY_PRESETS[level]);
        const run = [];
        for (const box of [1, 2]) run.push(rasterAll(look(box, TEST_RECTS[2]), 8));
        answers.push(run);
      }
    } finally {
      stable.setQuality(QUALITY_PRESETS.low);
    }
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
  });
});

describe('H16: the decoration does not stand in the way of the spot points', () => {
  it(
    'lets no line of sight from the camera to a spot point cross a decoration box',
    {
      timeout: 60_000,
    },
    () => {
      const parts = decorBoxes();
      for (const box of BOXES) {
        for (const rect of TEST_RECTS) {
          const shot = look(box, rect);
          const points = stable.spotPoints(box);
          const blockers = [
            ...parts,
            ...BOXES.filter((b) => b !== box).flatMap((b) => frontBoxes(b)),
          ];
          for (const spot of SPOTS) {
            const target = points[spot];
            const eye = shot.pose.position;
            const ray = {
              origin: eye,
              direction: { x: target.x - eye.x, y: target.y - eye.y, z: target.z - eye.z },
            };
            for (const part of blockers) {
              const t = rayHitsAabb(ray, part.min, part.max);
              expect(t === null || t >= 1, `${box} ${spot} ${part.name}`).toBe(true);
            }
          }
        }
      }
    },
  );
});

// --- walking round the horse (STA-031) -----------------------------------------------------------

describe('STA-031: the spots from the wall side, the tail and the head', () => {
  const YAWS = { aisle: 0, tail: Math.PI / 2, wall: Math.PI, head: (3 * Math.PI) / 2 };
  const FAR_LEGS = ['legFR', 'legHR', 'hoofFR', 'hoofHR'];

  /** The orbit view of `box` at `yaw` in `rect`; the camera and the scene are set. */
  function around(box, rect, yaw) {
    view.x = rect.viewWidth;
    view.y = rect.viewHeight;
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, view.x / view.y, 0.1, 100);
    stable.setFocus(box, 'close', { viewRect: rect, immediate: true });
    stable.setOrbit(0);
    stable.setOrbit(yaw);
    stable.update(0, camera);
    return stable.spotPoints(box);
  }
  afterAll(() => stable.setOrbit(0));

  it('every spot of the side that faces the camera has a point that a tap meets exactly', () => {
    const failures = [];
    for (const rect of RECTS) {
      for (const box of [1, 2, 5, 8]) {
        for (const [name, yaw] of Object.entries(YAWS)) {
          const points = around(box, rect, yaw);
          const found = SPOTS.filter((spot) => points[spot] !== null);
          // every point is a point that a ray through its pixel meets at that spot, in the free area
          for (const spot of found) {
            const px = stable.project(points[spot]);
            const hit = stable.pick(stable.rayAt(px.x, px.y), 'spot', { box });
            if (!insideRect(px, rect, 4) || hit?.spot !== spot) {
              failures.push(`${rect.viewWidth}x${rect.viewHeight} box ${box} ${name} ${spot}`);
            }
          }
          // from the aisle, the wall and the head a clear majority of the 14 spots can be tapped
          if (name !== 'tail' && found.length < 11) {
            failures.push(
              `${rect.viewWidth}x${rect.viewHeight} box ${box} ${name}: ${found.length}`,
            );
          }
          // the far legs, seen from the wall side, are the near ones now (the mirror of rule 19)
          if (name === 'wall') {
            for (const spot of FAR_LEGS) {
              if (points[spot] === null) {
                failures.push(
                  `${rect.viewWidth}x${rect.viewHeight} box ${box} wall ${spot} missing`,
                );
              }
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('a raster over the horse from the wall side meets each of the 14 spots (never nothing but the legs)', () => {
    const failures = [];
    for (const rect of RECTS) {
      for (const box of [1, 4]) {
        around(box, rect, Math.PI);
        const volumes = [...horseVolumes(stable.horse(box))];
        const area = Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
        raster(hullOf(volumes, rect), 4, (x, y) => {
          const hit = stable.pick(stable.rayAt(x, y), 'spot', { box });
          if (hit) area[hit.spot] += 1;
        });
        const need = rect.viewWidth === 568 ? 3 : 20; // raster points of 4 px
        for (const spot of SPOTS) {
          if (area[spot] < need) {
            failures.push(`${rect.viewWidth}x${rect.viewHeight} box ${box} ${spot}: ${area[spot]}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
