// Guards (STA-005): they pin what the riding horse and the paddock horses were at the start commit
// (c13700f) and must stay so. The expected values were measured on the unchanged code and are never
// adjusted afterwards (a difference is a bug of the change, not of the test).
import { describe, expect, it } from 'vitest';
import { sceneStats } from '../../../../tests/support/scene-stats.js';
import { SEQUENCES, runScript } from '../../../../tests/support/sequence-helper.js';
import { createRng } from '../textures.js';
import { createGrazingHorses } from './grazing.js';
import { createHorse } from './index.js';

/** A seeded rng that counts its calls. */
function countingRng(seed) {
  const inner = createRng(seed);
  const rng = () => {
    rng.calls += 1;
    return inner();
  };
  rng.calls = 0;
  return rng;
}

function bodyOf(object) {
  return object.getObjectByName('horse-body');
}

/**
 * Sum of the absolute values of all world-matrix elements of all bones of the start commit (the
 * jaw bone of the care horse, STA-011, did not exist then; it only adds to the sum).
 */
function boneChecksum(object) {
  let sum = 0;
  for (const bone of bodyOf(object).skeleton.bones) {
    if (bone.name === 'jaw') continue;
    for (const e of bone.matrixWorld.elements) sum += Math.abs(e);
  }
  return sum;
}

const AREA = { x: 40, z: -20, width: 22, depth: 14, rotation: -0.4 };

// Draw calls and triangles of horse + rider + tack, and of the bare horse
const STATS = {
  ride: { low: [4, 5904], medium: [4, 15782], high: [4, 31638] },
  bare: { low: [1, 3202], medium: [1, 8330], high: [1, 17316] },
};

// Pose checksums and rng calls of three scripts (quality low, rng seed 3)
const POSE_SUMS = {
  gaitLadder: { sum: 302322.23501418176, callsAfterCreate: 3, callsAfterScript: 16 },
  leadChange: { sum: 173171.91174985855, callsAfterCreate: 3, callsAfterScript: 10 },
  jump: { sum: 114853.43180922748, callsAfterCreate: 3, callsAfterScript: 7 },
};

// The paddock after 600 frames (3 horses, high, seed 31)
const PADDOCK = {
  positions: [
    [41.87590598577241, 0, -15.406628486228142],
    [46.369201810035754, 0, -22.41536370347605],
    [38.84977945994252, 0, -21.97231822834252],
  ],
  rotations: [1.0277576247675366, 1.377249524862289, -1.3597374606488084],
  sum: 8380.13664549001,
  stats: [3, 24990],
};

describe('riding horse guard (start commit)', () => {
  it('has the same draw calls and triangles on every level', () => {
    for (const level of ['low', 'medium', 'high']) {
      const ride = createHorse({ quality: level });
      const bare = createHorse({ quality: level, rider: false, tack: false });
      const a = sceneStats(ride.object);
      const b = sceneStats(bare.object);
      expect([level, a.calls, a.triangles]).toEqual([level, ...STATS.ride[level]]);
      expect([level, b.calls, b.triangles]).toEqual([level, ...STATS.bare[level]]);
      ride.dispose();
      bare.dispose();
    }
  });

  it('has the same object tree', () => {
    for (const level of ['low', 'medium', 'high']) {
      const horse = createHorse({ quality: level });
      const names = [];
      horse.object.traverse((o) => o.isMesh && names.push(o.name));
      expect(names.sort()).toEqual(['horse-body', 'horse-reins', 'horse-tack', 'rider-body']);
      expect(horse.object.getObjectByName('horse-calm')).toBeUndefined();
      for (const name of ['horse-body', 'horse-tack']) {
        const mesh = horse.object.getObjectByName(name);
        expect(mesh.isSkinnedMesh).toBe(true);
        expect(mesh.frustumCulled).toBe(false);
        expect(mesh.castShadow).toBe(level !== 'low');
      }
      horse.dispose();
    }
  });

  for (const name of Object.keys(POSE_SUMS)) {
    it(`moves the bones as before (${name})`, () => {
      const rng = countingRng(3);
      const horse = createHorse({ quality: 'low', rng });
      const want = POSE_SUMS[name];
      expect(rng.calls).toBe(want.callsAfterCreate);
      let sum = 0;
      runScript(
        SEQUENCES[name],
        (dt, state) => horse.update(dt, state),
        () => {
          sum += boneChecksum(horse.object);
        },
      );
      expect(Math.abs(sum - want.sum) / want.sum).toBeLessThan(1e-9);
      expect(rng.calls).toBe(want.callsAfterScript);
      horse.dispose();
    });
  }
});

describe('paddock guard (start commit)', () => {
  it('has the same horses, poses and cost', () => {
    const paddock = createGrazingHorses({
      quality: 'high',
      area: AREA,
      count: 3,
      rng: createRng(31),
    });
    for (let i = 0; i < 600; i++) paddock.update(1 / 60);
    const horses = paddock.group.children;
    const positions = horses.map((h) => [h.position.x, h.position.y, h.position.z]);
    const rotations = horses.map((h) => h.rotation.y);
    let sum = 0;
    for (const h of horses) sum += boneChecksum(h);
    const stats = sceneStats(paddock.group);
    expect(stats.calls).toBe(PADDOCK.stats[0]);
    expect(stats.triangles).toBe(PADDOCK.stats[1]);
    positions.forEach((p, i) =>
      p.forEach((v, k) => expect(v).toBeCloseTo(PADDOCK.positions[i][k], 6)),
    );
    rotations.forEach((r, i) => expect(r).toBeCloseTo(PADDOCK.rotations[i], 6));
    expect(Math.abs(sum - PADDOCK.sum) / PADDOCK.sum).toBeLessThan(1e-9);
    paddock.dispose();
  });
});
