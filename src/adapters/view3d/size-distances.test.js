// Fence and rein-back distances measured on the bodies of both sizes (STA-015, stable concept R12):
// the length-dependent tuning values (TUNING.sizes) must keep the pony at least as close to the
// fence and obstacles as the horse in its proportions, and never inside them. The frontal checks
// use the idle halt and the stop transitions of the riding animal (with rider), the rear checks the
// standing length of the bare body (anatomy-metrics.js).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { FENCE_HEIGHT } from './arena.js';
import { createHorse } from './horse/index.js';
import { standingLength } from './horse/anatomy-metrics.js';
import { POLE_RADIUS, FENCE } from './world-layout.js';
import { createRng } from './textures.js';
import { tuningForSize } from '../../domain/sim/size-tuning.js';
import { ARENA, TUNING } from '../../domain/sim/tuning.js';

const SIZES = ['horse', 'pony'];
// inner face of the fence boards (posts are centered on the fence line)
const FENCE_INNER = ARENA.length / 2 + FENCE.offset - FENCE.post / 2;
const FENCE_TOP = FENCE_HEIGHT.arena;
// the head may reach over the fence but must stay above its top by this margin (m)
const OVER_TOP_MARGIN = 0.03;
// the longer pony tail may reach this much further behind the rear point than the horse's (m)
const TAIL_TOLERANCE = 0.01;

// halt with the idle gestures the ride shows while the animal stands at the fence
const IDLE_SECONDS = 60;
const SEEDS = [1, 2, 3];
const SAMPLE_EVERY = 6;
// stop transitions: the sim stops the reference point at once while the animation is still in the
// pose of the gait; moving frames before the stop vary the stride phase, then 1 s after the stop
const STOP_GAITS = [
  { gait: 'trot', speed: TUNING.speeds.trotMedium },
  { gait: 'canter', speed: TUNING.speeds.canterMedium },
  { gait: 'canter', speed: TUNING.speeds.canterMax }, // gallop
];
const STRIDE_PHASES = [0, 7, 13, 19, 29, 41, 53];
const STOP_SECONDS = 1;
const STOP_SAMPLE_EVERY = 1;

/**
 * Front measures with the reference point at the stop position of the fence (facing +z), taken over
 * the whole idle halt of the riding animal (rider included) and over the stop transitions from
 * trot, canter and gallop at several stride phases, over several rng seeds: the worst frame counts.
 */
function frontMeasures(size) {
  const reference = ARENA.length / 2 - tuningForSize(size).horse.radius;
  let lowestBeyond = Infinity; // lowest point that lies beyond the inner face of the fence
  let frontBelowTop = -Infinity; // foremost point below the top of the fence
  const v = new THREE.Vector3();

  function sample(animal) {
    animal.object.updateMatrixWorld(true);
    animal.object.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes.position) return;
      for (let k = 0; k < o.geometry.attributes.position.count; k++) {
        o.getVertexPosition(k, v).applyMatrix4(o.matrixWorld);
        const z = v.z + reference;
        if (z > FENCE_INNER) lowestBeyond = Math.min(lowestBeyond, v.y);
        if (v.y < FENCE_TOP) frontBelowTop = Math.max(frontBelowTop, z);
      }
    });
  }

  const halt = { gait: 'halt', speed: 0 };
  for (const seed of SEEDS) {
    const animal = createHorse({ size, quality: 'low', rider: true, rng: createRng(seed) });
    for (let f = 0; f < IDLE_SECONDS * 60; f++) {
      animal.update(1 / 60, halt);
      if (f % SAMPLE_EVERY === 0) sample(animal);
    }
    animal.dispose();

    for (const move of STOP_GAITS) {
      for (const phase of STRIDE_PHASES) {
        const rider = createHorse({ size, quality: 'low', rider: true, rng: createRng(seed) });
        for (let f = 0; f < 120 + phase; f++) rider.update(1 / 60, move);
        for (let f = 0; f < STOP_SECONDS * 60; f++) {
          rider.update(1 / 60, halt);
          if (f % STOP_SAMPLE_EVERY === 0) sample(rider);
        }
        rider.dispose();
      }
    }
  }
  return {
    lowestBeyond,
    gapBelowTop: FENCE_INNER - frontBelowTop,
    noseOvershoot: standingLength(size).front + reference - FENCE_INNER,
  };
}

/** Rear measures: reference point placed so that the rear point sits at the tuning limit. */
function rearMeasures(size) {
  const t = tuningForSize(size);
  const length = standingLength(size);
  // the buttock is (rearLength - rear) in front of the rear point, i.e. `rear - rearLength` behind
  const behindPoint = length.rear - t.horse.rearLength;
  return {
    toFence:
      ARENA.length / 2 +
      FENCE.offset -
      FENCE.post / 2 -
      (ARENA.length / 2 - t.horse.rearMargin) -
      behindPoint,
    toPole: t.reinBack.rearClearance - POLE_RADIUS - behindPoint,
    tailBehindPoint: length.rearTail - t.horse.rearLength,
  };
}

describe('frontal stop at the fence (A2)', () => {
  let front;
  beforeAll(() => {
    front = Object.fromEntries(SIZES.map((s) => [s, frontMeasures(s)]));
  }, 300000);

  for (const size of SIZES) {
    it(`${size}: head stays above the fence, chest and neck stay inside`, () => {
      expect(front[size].lowestBeyond).toBeGreaterThanOrEqual(FENCE_TOP + OVER_TOP_MARGIN);
      expect(front[size].gapBelowTop).toBeGreaterThan(0);
    });
  }

  it('the pony stops no farther from the fence than the horse', () => {
    expect(front.pony.gapBelowTop).toBeLessThanOrEqual(front.horse.gapBelowTop);
    expect(front.pony.noseOvershoot).toBeLessThanOrEqual(front.horse.noseOvershoot);
  });
});

describe('rein-back to fence and pole (A3)', () => {
  let rear;
  beforeAll(() => {
    rear = Object.fromEntries(SIZES.map((s) => [s, rearMeasures(s)]));
  });

  for (const size of SIZES) {
    it(`${size}: the hindquarters stay clear of fence and pole`, () => {
      expect(rear[size].toFence).toBeGreaterThan(0);
      expect(rear[size].toPole).toBeGreaterThan(0);
    });
  }

  it('the pony stops no farther from fence and pole than the horse, and its tail reaches no further behind', () => {
    expect(rear.pony.toFence).toBeLessThanOrEqual(rear.horse.toFence);
    expect(rear.pony.toPole).toBeLessThanOrEqual(rear.horse.toPole);
    expect(rear.pony.tailBehindPoint).toBeLessThanOrEqual(
      rear.horse.tailBehindPoint + TAIL_TOLERANCE,
    );
  });
});
