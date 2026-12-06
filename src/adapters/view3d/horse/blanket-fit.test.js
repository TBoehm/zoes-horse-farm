// The blanket on the real stable horse in motion (STA-010): every 10th frame the body and the blanket
// are baked in the pose they have, and the fit is measured as in the rest pose (blanket.test.js):
// nothing of the body pokes through, the blanket stays close, neck, head, legs, mane and tail stay free.
import { describe, expect, it } from 'vitest';
import { measureFit, vertexFamilies } from './blanket-check.js';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import { createHorse } from './index.js';

const DT = 1 / 60;
const EVERY = 10; // frames between two checks
const CLEARANCE = 0.005; // m: no free vertex is closer to the blanket than this
const SCRIPT = [
  // 10 s halt: gestures and breathing
  { frames: 600, state: { gait: 'halt', speed: 0, turnRate: 0, y: 0 } },
  // 6 s walk, turning one way and back
  { frames: 180, state: { gait: 'walk', speed: 1.5, turnRate: 0.6, y: 0 } },
  { frames: 180, state: { gait: 'walk', speed: 1.5, turnRate: -0.6, y: 0 } },
];

const buffersOf = (geometry) => ({
  position: geometry.attributes.position.array,
  normal: geometry.attributes.normal.array,
  index: geometry.index.array,
});

function walkThrough(size, level) {
  const horse = createHorse({
    rider: false,
    tack: false,
    care: true,
    quality: level,
    size,
    seed: 5,
  });
  horse.setBlanket(true);
  const body = horse.object.getObjectByName('horse-body');
  const blanket = horse.object.getObjectByName('horse-blanket');
  const names = body.skeleton.bones.map((bone) => bone.name);
  const families = vertexFamilies(body.geometry, names, level);
  const rest = body.geometry.attributes.aRest.array;
  const worst = {
    checks: 0,
    missing: 0,
    outside: 0,
    minT: Infinity,
    maxT: 0,
    nearestFree: Infinity,
  };
  let frame = 0;
  for (const { frames, state } of SCRIPT) {
    for (let i = 0; i < frames; i++, frame++) {
      horse.update(DT, state);
      if (frame % EVERY !== 0) continue;
      horse.object.updateMatrixWorld(true);
      const result = measureFit({
        body: buffersOf(bakeSkinnedGeometry(body.geometry, body)),
        blanket: buffersOf(bakeSkinnedGeometry(blanket.geometry, blanket)),
        rest,
        families,
        reach: CLEARANCE,
      });
      worst.checks += 1;
      worst.missing = Math.max(worst.missing, result.covered.missing);
      worst.outside = Math.max(worst.outside, result.covered.outside);
      worst.minT = Math.min(worst.minT, result.covered.minT);
      worst.maxT = Math.max(worst.maxT, result.covered.maxT);
      worst.nearestFree = Math.min(worst.nearestFree, result.free.nearest);
    }
  }
  return worst;
}

describe('blanket in motion', () => {
  for (const size of ['horse', 'pony']) {
    for (const level of ['low', 'medium', 'high']) {
      it(`fits the ${size} on ${level}: 10 s halt with gestures and 6 s walk with turns`, () => {
        const worst = walkThrough(size, level);
        expect(worst.checks).toBe(96);
        // the body stays under the cloth, which stays close
        expect(worst.missing).toBe(0);
        expect(worst.outside).toBe(0);
        expect(worst.minT).toBeGreaterThanOrEqual(0.005);
        expect(worst.maxT).toBeLessThanOrEqual(0.05);
        // neck, head, legs, hooves, mane and tail keep their distance
        expect(worst.nearestFree).toBe(Infinity);
      }, 300000);
    }
  }
});
