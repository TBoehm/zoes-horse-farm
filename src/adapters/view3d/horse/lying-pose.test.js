// The movement of a horse that lies down, rolls and gets up (STA-033c, R45; lying-pose.js) and how the horse
// model shows it: the table of poses, the timeline, the mirrored side, and with the real geometry of the horse and
// the pony that no part of the body goes through the ground and that the hooves stand on it before and after.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createHorse } from './index.js';
import {
  POSES,
  createLying,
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

  function rig(size) {
    const horse = createHorse({
      size,
      rider: false,
      tack: false,
      care: true,
      castShadow: false,
      quality: 'low',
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

  for (const size of ['horse', 'pony']) {
    it(`keeps the ${size} on the ground through the whole movement: no part of the body below it, the hooves down before and after`, () => {
      const { horse, lowest } = rig(size);
      for (let i = 0; i < 30; i += 1) horse.update(DT, STATE);
      const before = lowest();
      expect(Math.abs(before.F)).toBeLessThan(0.03);
      expect(Math.abs(before.H)).toBeLessThan(0.03);
      const l = createLying({ side: 1, rounds: 2, restS: 1 });
      const worst = { body: 9, hooves: 9, hair: 9, high: 0 };
      let frameNo = 0;
      for (let t = 0; t < l.totalS + 0.2; t += DT) {
        horse.setLying(stepLying(l, DT));
        horse.update(DT, STATE);
        frameNo += 1;
        if (frameNo % 6 !== 0) continue;
        const m = lowest();
        worst.body = Math.min(worst.body, m.B);
        worst.hooves = Math.min(worst.hooves, m.F, m.H);
        worst.hair = Math.min(worst.hair, m.X);
        // the object is not lifted into the air: the lowest point of the horse is near the ground
        worst.high = Math.max(worst.high, Math.min(m.B, m.F, m.H));
      }
      // the body and the hooves do not go through the ground (the probes rest the lowest vertex on it)
      expect(worst.body).toBeGreaterThan(-0.03);
      expect(worst.hooves).toBeGreaterThan(-0.03);
      // the hair (tail, mane) may dip a little, it is soft
      expect(worst.hair).toBeGreaterThan(-0.08);
      // never floating: some part of the horse touches the ground in every frame
      expect(worst.high).toBeLessThan(0.05);
      for (let i = 0; i < 60; i += 1) horse.update(DT, STATE);
      const after = lowest();
      expect(Math.abs(after.F)).toBeLessThan(0.03);
      expect(Math.abs(after.H)).toBeLessThan(0.03);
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
