// The movement of a horse that lies down, rolls and gets up (STA-033c, R45; lying-pose.js) and how the horse
// model shows it: the table of poses, the timeline, the mirrored side, and with the real geometry of the horse and
// the pony that no part of the body goes through the ground and that the hooves stand on it before and after.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../domain/sim/tuning.js';
import { GRAZING } from './grazing-logic.js';
import { createHorse } from './index.js';
import {
  POSES,
  createLying,
  hurryLying,
  lyingPhase,
  lyingSeconds,
  poseFrame,
  stepLying,
} from './lying-pose.js';

const DT = 1 / 60;
const STATE = Object.freeze({ gait: 'halt', speed: 0, turnRate: 0, y: 0 });

/** The frames of a whole movement: [{ t, phase, frame }] (the frame is copied). */
function play(options, step = DT) {
  const l = createLying(options);
  const out = [];
  for (let t = 0; t < l.totalS + 0.5; t += step) {
    const frame = stepLying(l, step);
    out.push({ t: l.t, phase: lyingPhase(l), frame: frame ? structuredClone(frame) : null });
  }
  return out;
}

describe('the timeline', () => {
  it('runs through lie down, roll, get up and shake, and then gives null', () => {
    const frames = play({ rounds: 1, restS: 1 });
    const phases = [...new Set(frames.filter((f) => f.frame).map((f) => f.phase))];
    expect(phases).toEqual(['lieDown', 'roll', 'getUp', 'shake']);
    expect(frames.at(-1).frame).toBeNull();
    expect(frames[0].frame).not.toBeNull();
  });

  it('takes longer for more rounds and a longer rest, and lasts about as long as the herd plans a roll', () => {
    const short = lyingSeconds(createLying({ rounds: 1, restS: 0.5 }));
    const rest = lyingSeconds(createLying({ rounds: 1, restS: 2.5 }));
    const two = lyingSeconds(createLying({ rounds: 2, restS: 0.5 }));
    expect(rest - short).toBeCloseTo(2, 6);
    expect(two).toBeGreaterThan(short + 3);
    // the nominal 14 to 20 s of TUNING.stable.herd.durationS.roll (the walk to the sand comes before)
    expect(short).toBeGreaterThan(8);
    expect(two).toBeLessThan(26);
  });

  it('gets up on the forelegs first: the knees of the forelegs are straight again before the hocks of the hind legs are', () => {
    for (const side of [1, -1]) {
      const frames = play({ side, rounds: 1, restS: 1 }, 1 / 120).filter(
        (f) => f.frame && f.phase === 'getUp',
      );
      const stand = POSES.stand;
      const home = (f, part) =>
        part === 'front'
          ? Math.abs(f.frame.front.L.knee - stand.front.L.knee) < 0.1 &&
            Math.abs(f.frame.front.R.knee - stand.front.R.knee) < 0.1
          : Math.abs(f.frame.hind.L.hock - stand.hind.L.hock) < 0.1 &&
            Math.abs(f.frame.hind.R.hock - stand.hind.R.hock) < 0.1;
      const front = frames.find((f) => home(f, 'front'));
      const hind = frames.find((f) => home(f, 'hind'));
      expect(front, `side ${side} front`).toBeTruthy();
      expect(hind, `side ${side} hind`).toBeTruthy();
      expect(front.t).toBeLessThan(hind.t);
    }
  });

  it('gets up at a hurried pace when it is told to (called), without the shake, and not in one step', () => {
    const slow = createLying({ rounds: 1, restS: 1 });
    const fast = createLying({ rounds: 1, restS: 1 });
    // it lies on its side in the middle of the roll when it is hurried
    while (slow.t < slow.getUpS - 2) {
      stepLying(slow, DT);
      stepLying(fast, DT);
    }
    hurryLying(fast);
    let slowSteps = 0;
    while (stepLying(slow, DT) && lyingPhase(slow) !== 'shake') slowSteps += 1;
    let fastSteps = 0;
    let last = null;
    let maxJump = 0;
    for (let frame = stepLying(fast, DT); frame; frame = stepLying(fast, DT)) {
      fastSteps += 1;
      expect(lyingPhase(fast)).not.toBe('shake');
      if (last !== null) maxJump = Math.max(maxJump, Math.abs(frame.roll - last));
      last = frame.roll;
      // the horse is lying down at least at the first step: it does not snap upright
      if (fastSteps === 1)
        expect(frame.fold.front + frame.fold.hind + Math.abs(frame.roll)).toBeGreaterThan(0);
    }
    expect(fastSteps).toBeGreaterThan(5);
    expect(fastSteps).toBeLessThan(slowSteps);
    // the roll of the body changes by a small step a frame (radians), never a jump to upright
    expect(maxJump).toBeLessThan(0.2);
  });

  it('is the same every time, and ends with the horse standing as it began', () => {
    const a = play({ side: 1, rounds: 2, restS: 1.2 });
    const b = play({ side: 1, rounds: 2, restS: 1.2 });
    expect(b).toEqual(a);
    const first = a[0].frame;
    // the last pose before the shake is the standing pose
    const shake = a.filter((f) => f.phase === 'shake' && f.frame);
    expect(shake[0].frame.lift).toBeCloseTo(0, 2);
    expect(shake[0].frame.pitch).toBeCloseTo(first.pitch, 2);
    expect(shake.at(-1).frame.roll).toBeCloseTo(0, 1);
  });

  it('rolls to the other side when it is mirrored (the left and the right leg change places)', () => {
    const left = play({ side: 1, rounds: 1 });
    const right = play({ side: -1, rounds: 1 });
    for (let i = 0; i < left.length; i += 30) {
      const a = left[i].frame;
      const b = right[i].frame;
      // (the shake at the end is the same on both sides)
      if (!a || left[i].phase === 'shake') continue;
      expect(b.roll).toBeCloseTo(-a.roll, 9);
      expect(b.neckYaw).toBeCloseTo(-a.neckYaw, 9);
      expect(b.front.L.shoulder).toBeCloseTo(a.front.R.shoulder, 9);
      expect(b.hind.R.hip).toBeCloseTo(a.hind.L.hip, 9);
      expect(b.lift).toBeCloseTo(a.lift, 9);
    }
  });

  it('rolls over onto the back in the middle of the roll', () => {
    const frames = play({ side: 1, rounds: 1 }).filter((f) => f.frame && f.phase === 'roll');
    const rolls = frames.map((f) => f.frame.roll);
    expect(Math.max(...rolls.map(Math.abs))).toBeGreaterThan(1.2);
  });

  it('gives the standing pose from the table, with the hooves down and nothing folded', () => {
    const stand = poseFrame(POSES.stand, 1);
    expect(stand.lift).toBe(0);
    expect(stand.fold).toEqual({ front: 0, hind: 0 });
    expect(stand.hair).toBe(0);
  });
});

describe('the horse model that lies', () => {
  const GROUP = (n) =>
    /fpastern|fcannon/.test(n)
      ? 'F'
      : /hpastern|hcannon/.test(n)
        ? 'H'
        : /^(tail|mane|forelock)/.test(n)
          ? 'X'
          : 'B';

  function rigQ(size, quality) {
    const horse = createHorse({
      size,
      rider: false,
      tack: false,
      care: true,
      castShadow: false,
      quality,
    });
    const body = horse.object.getObjectByName('horse-body');
    const geometry = body.geometry;
    const names = body.skeleton.bones.map((b) => b.name);
    const group = [];
    for (let i = 0; i < geometry.attributes.position.count; i += 1) {
      let best = 0;
      let weight = -1;
      for (let k = 0; k < 4; k += 1) {
        const w = geometry.attributes.skinWeight.getComponent(i, k);
        if (w > weight) {
          weight = w;
          best = geometry.attributes.skinIndex.getComponent(i, k);
        }
      }
      group.push(GROUP(names[best]));
    }
    const v = new THREE.Vector3();
    /** The lowest point (world y) of the hooves (F, H), the body (B) and the hair (X) after the last update. */
    const lowest = () => {
      horse.object.updateMatrixWorld(true);
      body.skeleton.update();
      const min = { F: 9, H: 9, B: 9, X: 9 };
      for (let i = 0; i < geometry.attributes.position.count; i += 1) {
        body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld);
        if (v.y < min[group[i]]) min[group[i]] = v.y;
      }
      return min;
    };
    return { horse, lowest };
  }

  // the horse and the pony, both sides, all three levels of detail (every frame of the movement is looked at)
  const CASES = [
    ['horse', 1, 'low'],
    ['horse', -1, 'low'],
    ['pony', 1, 'low'],
    ['pony', -1, 'low'],
    ['horse', -1, 'medium'],
    ['pony', 1, 'high'],
  ];
  for (const [size, side, quality] of CASES) {
    it(`keeps the ${size} (side ${side}, ${quality}) on the ground through the whole movement: nothing below it, the hooves down while the legs fold and unfold, no jump`, () => {
      const { horse, lowest } = rigQ(size, quality);
      for (let i = 0; i < 30; i += 1) horse.update(DT, STATE);
      const before = lowest();
      expect(Math.abs(before.F)).toBeLessThan(0.03);
      expect(Math.abs(before.H)).toBeLessThan(0.03);
      const l = createLying({ side, rounds: 2, restS: 1 });
      const worst = {
        body: 9,
        hooves: 9,
        hair: 9,
        hoofFloat: 0,
        bodyHigh: 0,
        step: 0,
        hoofStep: 0,
      };
      let prev = null;
      for (let t = 0; t < l.totalS + 0.2; t += DT) {
        horse.setLying(stepLying(l, DT));
        horse.update(DT, STATE);
        const m = lowest();
        const phase = lyingPhase(l);
        worst.body = Math.min(worst.body, m.B);
        worst.hooves = Math.min(worst.hooves, m.F, m.H);
        worst.hair = Math.min(worst.hair, m.X);
        // the hooves stay near the ground while the horse goes down on its knees and while it gets up
        if (phase === 'lieDown' || phase === 'getUp') {
          worst.hoofFloat = Math.max(worst.hoofFloat, Math.min(m.F, m.H));
        }
        // in the roll the body lies on the ground (the lowest point of the body is near it)
        if (phase === 'roll') worst.bodyHigh = Math.max(worst.bodyHigh, m.B);
        if (prev) {
          worst.step = Math.max(
            worst.step,
            Math.abs(Math.min(m.B, m.F, m.H) - Math.min(prev.B, prev.F, prev.H)),
          );
          worst.hoofStep = Math.max(
            worst.hoofStep,
            Math.abs(Math.min(m.F, m.H) - Math.min(prev.F, prev.H)),
          );
        }
        prev = m;
      }
      // the body and the hooves do not go through the ground (the probes rest the lowest vertex on it)
      expect(worst.body).toBeGreaterThan(-0.03);
      expect(worst.hooves).toBeGreaterThan(-0.03);
      // the hair (tail, mane) may dip a little, it is soft
      expect(worst.hair).toBeGreaterThan(-0.04);
      expect(worst.hoofFloat).toBeLessThan(0.07);
      expect(worst.bodyHigh).toBeLessThan(0.15);
      // no frame jumps: the lowest point of the horse and of its hooves change by a little only
      expect(worst.step).toBeLessThan(0.02);
      expect(worst.hoofStep).toBeLessThan(0.03);
      for (let i = 0; i < 60; i += 1) horse.update(DT, STATE);
      const after = lowest();
      expect(Math.abs(after.F)).toBeLessThan(0.03);
      expect(Math.abs(after.H)).toBeLessThan(0.03);
    }, 300_000);
  }

  // The room that a lying horse takes (STA-033c, QA round 3): the herd keeps `minGapM + lyingGapExtraM` between the
  // capsule of a lying horse and the others, so each of the two may reach `minGapM / 2 + lyingGapExtraM` beyond its
  // capsule (head, tail and legs, all frames, the horse and the pony, both sides) before it touches the other.
  for (const [size, side] of [
    ['horse', 1],
    ['horse', -1],
    ['pony', 1],
    ['pony', -1],
  ]) {
    it(`stays inside the room that the herd keeps for a lying ${size} (side ${side}): the envelope of every frame`, () => {
      const P = TUNING.stable.pasture;
      const room = P.minGapM / 2 + TUNING.stable.herd.lyingGapExtraM;
      const horse = createHorse({
        size,
        rider: false,
        tack: false,
        care: true,
        castShadow: false,
        quality: 'low',
      });
      const body = horse.object.getObjectByName('horse-body');
      const position = body.geometry.attributes.position;
      const v = new THREE.Vector3();
      const l = createLying({ side, rounds: 2, restS: 1 });
      let reach = 0;
      for (let i = 0; i < 30; i += 1) horse.update(DT, STATE);
      for (let t = 0; t < l.totalS + 0.2; t += 1 / 30) {
        horse.setLying(stepLying(l, 1 / 30));
        horse.update(1 / 30, STATE);
        horse.object.updateMatrixWorld(true);
        body.skeleton.update();
        for (let k = 0; k < position.count; k += 1) {
          body.getVertexPosition(k, v).applyMatrix4(body.matrixWorld);
          // the distance to the capsule of the herd: its axis runs 1 m (bodyHalfLengthM) either side of the body
          // centre, which is GRAZING.bodyOffset behind the origin of the horse; its radius is bodyRadiusM
          const along = Math.max(0, Math.abs(v.z + GRAZING.bodyOffset) - P.bodyHalfLengthM);
          reach = Math.max(reach, Math.hypot(v.x, along) - P.bodyRadiusM);
        }
      }
      expect(reach).toBeLessThanOrEqual(room);
    }, 120_000);
  }

  it('ignores the lying pose when the horse is a riding horse (no care)', () => {
    const horse = createHorse({
      size: 'horse',
      rider: false,
      tack: false,
      castShadow: false,
      quality: 'low',
    });
    const frame = poseFrame(POSES.side, 1);
    const y = horse.object.position.y;
    horse.setLying(frame);
    horse.update(DT, STATE);
    expect(horse.object.position.y).toBe(y);
  });
});
