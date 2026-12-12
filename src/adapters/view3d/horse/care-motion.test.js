// The care motion of the stable horse (STA-011): rig, targets, jaw, stance, pointing, eating,
// drinking, hoof, reactions and their limits. Docs: docs/specs/pferdestall/STA-011-pflege-bewegung.md
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CHAIN, careRig, forward } from './care-rig.js';
import { createHorse } from './index.js';
import {
  DT,
  HALT,
  coatUniforms,
  bodyMesh,
  bodyViolation,
  boneRotations,
  decorBoxes,
  dominantBones,
  firstHit,
  fitMeter,
  foreLegDistance,
  headAngles,
  hoofPoints,
  insideTrunk,
  legAngles,
  makeStableHorse,
  markingPoints,
  maxDelta,
  mouthLocal,
  objectVertices,
  pollLocal,
  rootAngles,
  solidBoxes,
  viewBlockers,
  worldVertices,
} from './care-check.js';
import { stableLayout } from '../../ui/screens/stable/stable-layout.js';
import { STABLE_LAYOUT } from '../stable/layout.js';
import { closeShot } from '../stable/stable-camera.js';
import { buildBodyGeometry } from './geometry.js';
import { profileFor } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

// Many tests simulate several seconds of motion frame by frame (1-4 s here, more on a busy or slower
// CI machine); the default of vitest.config.js (30 s) can run out while the assertions still hold,
// so this file allows 60 s.
vi.setConfig({ testTimeout: 60_000 });

const SIZES = ['horse', 'pony'];

describe('the jaw (the bone and its weights)', () => {
  it('is the 42nd bone, a child of the head', () => {
    for (const size of SIZES) {
      const skel = createSkeletonBones(profileFor(size));
      expect(skel.list.length).toBe(42);
      expect(skel.bones.jaw.parent).toBe(skel.bones.head);
      expect(skel.index.jaw).toBe(41);
    }
  });

  it('binds the lower half of the head behind the corner of the mouth, weights sum to 1', () => {
    const skel = createSkeletonBones();
    const geo = buildBodyGeometry(skel.index, 'medium');
    const { skinIndex, skinWeight, position } = geo.attributes;
    let jawVertices = 0;
    for (let i = 0; i < position.count; i++) {
      let sum = 0;
      let jaw = 0;
      for (let k = 0; k < 4; k++) {
        sum += skinWeight.getComponent(i, k);
        if (skinIndex.getComponent(i, k) === skel.index.jaw) jaw += skinWeight.getComponent(i, k);
      }
      expect(sum).toBeCloseTo(1, 5);
      if (jaw > 0) {
        jawVertices++;
        // the jaw only holds vertices of the muzzle region, below the head axis
        expect(position.getY(i)).toBeGreaterThan(1.3);
      }
    }
    expect(jawVertices).toBeGreaterThan(50);
  });
});

describe('the rig (forward calculation of the chain)', () => {
  const POSES = [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0.3, 0.2, 0.4, -0.3, 0.2, 0.5, -0.4, 0.3],
    [0.9, -0.5, 0.5, -0.4, 0.2, -0.3, -0.8, -0.6],
    [-0.2, 0.9, -0.1, 0.4, 0.1, 0.1, 0.3, -0.2],
  ];

  it.each(SIZES)('puts the muzzle where the real %s has it (1 mm)', (size) => {
    const horse = createHorse({ size, rider: false, tack: false, quality: 'low' });
    const rig = careRig(size);
    const profile = profileFor(size);
    for (const pose of POSES) {
      CHAIN.forEach((name, k) => horse.bones[name].rotation.set(pose[k * 2], pose[k * 2 + 1], 0));
      horse.object.updateMatrixWorld(true);
      const local = new THREE.Vector3(...rig.mouth)
        .add(new THREE.Vector3(0, 0, profile.rest.front.hoof[2]))
        .sub(horse.bones.head.userData.rest);
      const real = horse.bones.head.localToWorld(local);
      const mine = forward(rig, pose).mouth;
      // horse.object is at the origin: its frame is the world
      expect(real.distanceTo(new THREE.Vector3(...mine))).toBeLessThan(0.001);
    }
    horse.dispose();
  });
});

// --- helpers ----------------------------------------------------------------------------------

const K = (size) => (size === 'pony' ? STABLE_LAYOUT.ponyScale : 1);
const dist = (a, b) => Math.hypot(a.x - b[0], a.y - b[1], a.z - b[2]);
const SEEDS = [101, 102, 103];

/** Runs a horse for `seconds` and calls `each(frame, time)` after every frame. */
function simulate(th, seconds, each) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) {
    th.horse.update(DT, HALT);
    th.time += DT;
    each?.(i, th.time);
  }
}

/** Counts how often the sampled values go from outside to inside the condition. */
function entries(flags) {
  let n = 0;
  flags.forEach((f, i) => {
    if (f && !flags[i - 1]) n++;
  });
  return n;
}

/** Runs `seconds` and counts the maxima of the jaw above 0.03 rad. */
function jawMaxima(th, seconds, each) {
  let maxima = 0;
  let prev = 0;
  let rising = false;
  simulate(th, seconds, () => {
    const jaw = th.horse.bones.jaw.rotation.x;
    if (jaw > prev) rising = true;
    else if (rising && jaw < prev && prev > 0.03) {
      maxima++;
      rising = false;
    }
    prev = jaw;
    each?.();
  });
  return maxima;
}

describe.each(SIZES)('standing in the stable (%s)', (size) => {
  it('turns the head and plays the ears at least twice in 30 s (A1)', () => {
    for (const seed of SEEDS) {
      const th = makeStableHorse({ size, seed });
      const yaw = [];
      const ears = [[], []];
      simulate(th, 30, () => {
        const b = th.horse.bones;
        yaw.push(b.neck1.rotation.y + b.neck2.rotation.y + b.neck3.rotation.y + b.head.rotation.y);
        ears[0].push(b.Lear.rotation.x);
        ears[1].push(b.Rear.rotation.x);
      });
      // a turn: the head is turned by 0.1 rad or more
      expect(entries(yaw.map((v) => Math.abs(v) >= 0.1))).toBeGreaterThanOrEqual(2);
      // an ear flick: the ear goes back by 0.08 rad or more against the quiet pose
      for (const e of ears) expect(entries(e.map((v) => v < -0.18))).toBeGreaterThanOrEqual(2);
      th.horse.dispose();
    }
  });

  it('does not move in step with another horse (A3)', () => {
    const a = makeStableHorse({ size, seed: 101 });
    const b = makeStableHorse({ size, seed: 102 });
    a.horse.setCare({ eating: true });
    b.horse.setCare({ eating: true });
    const ya = [];
    const yb = [];
    const dipA = [];
    const dipB = [];
    const yawOf = (th) => {
      const bn = th.horse.bones;
      return bn.neck1.rotation.y + bn.neck2.rotation.y + bn.neck3.rotation.y + bn.head.rotation.y;
    };
    const base = mouthLocal(a).y;
    for (let i = 0; i < 3600; i++) {
      a.horse.update(DT, HALT);
      b.horse.update(DT, HALT);
      ya.push(yawOf(a));
      yb.push(yawOf(b));
      dipA.push(mouthLocal(a).y < base - 0.2);
      dipB.push(mouthLocal(b).y < base - 0.2);
    }
    const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;
    const ma = mean(ya);
    const mb = mean(yb);
    let cov = 0;
    let va = 0;
    let vb = 0;
    ya.forEach((x, i) => {
      cov += (x - ma) * (yb[i] - mb);
      va += (x - ma) ** 2;
      vb += (yb[i] - mb) ** 2;
    });
    expect(Math.abs(cov / Math.sqrt(va * vb))).toBeLessThan(0.5);
    // the first round of eating starts at times that are at least 1 s apart
    expect(Math.abs(dipA.indexOf(true) - dipB.indexOf(true)) / 60).toBeGreaterThanOrEqual(1);
  });

  it('blinks, breathes and swings the mane and the nostrils in every posture (A4)', () => {
    const postures = [
      { head: null },
      { head: 'manger' },
      { head: 'trough' },
      { head: 'camera' },
      { head: null, eating: true },
      { head: null, hoof: 'hoofFL' },
    ];
    for (const care of postures) {
      const th = makeStableHorse({ size, seed: 7 });
      th.horse.setCare({ head: null, eating: false, hoof: null, ...care });
      let blink = 0;
      let flare = [Infinity, -Infinity];
      const mane = th.horse.bones.mane3;
      const q0 = mane.quaternion.clone();
      let maneMoved = 0;
      simulate(th, 10, () => {
        const u = coatUniforms(th.horse);
        blink = Math.max(blink, u.uBlink.value);
        flare = [Math.min(flare[0], u.uFlare.value), Math.max(flare[1], u.uFlare.value)];
        maneMoved = Math.max(maneMoved, mane.quaternion.angleTo(q0));
      });
      expect(blink, JSON.stringify(care)).toBeGreaterThan(0.5);
      expect(flare[1] - flare[0], JSON.stringify(care)).toBeGreaterThan(0.005);
      expect(maneMoved, JSON.stringify(care)).toBeGreaterThan(0.001);
      th.horse.dispose();
    }
  });
});

describe.each(SIZES)('pointing, eating and drinking (%s)', (size) => {
  const rig = careRig(size);
  const T = rig.targets;
  const SETTLE_S = 4;
  const standAt = () => {
    const th = makeStableHorse({ size, seed: 9 });
    simulate(th, 1);
    const p = mouthLocal(th);
    th.horse.dispose();
    return p;
  };

  const settled = (care) => {
    const th = makeStableHorse({ size, seed: 9 });
    th.horse.setCare(care);
    simulate(th, SETTLE_S);
    const p = mouthLocal(th);
    th.horse.dispose();
    return p;
  };

  // STA-032b: the feeding place starts one round of eating at once and it lasts as long as it is asked
  it('eats from the hay point for the asked time: down at once, chewing, up again (eatFor)', () => {
    const th = makeStableHorse({ size, seed: 9 });
    th.horse.setCare({ head: null, eating: true });
    simulate(th, 1);
    const stand = mouthLocal(th).clone();
    expect(th.horse.eatFor(6)).toBe(6);
    const reach = (p) => dist(p, T.hay);
    const near = [];
    simulate(th, 7, (i) => {
      if (i % 6 === 0) near.push(reach(mouthLocal(th)) <= 0.12);
    });
    const at = (s) => near[Math.round((s * 60) / 6)];
    // in the second second the muzzle is at the hay already, and still in the fifth
    expect(at(2.5)).toBe(true);
    expect(at(4.5)).toBe(true);
    // before the end it is up again, near where it stood
    expect(mouthLocal(th).distanceTo(stand)).toBeLessThan(0.25);
    th.horse.dispose();
  });

  it('eatFor does nothing for a time that is none', () => {
    const th = makeStableHorse({ size, seed: 9 });
    th.horse.setCare({ eating: true });
    expect(th.horse.eatFor(0)).toBe(0);
    expect(th.horse.eatFor(Number.NaN)).toBe(0);
    th.horse.dispose();
  });

  it('puts the muzzle on the points of the manger and the trough (A5)', () => {
    expect(dist(settled({ head: 'manger' }), T.mangerLook)).toBeLessThanOrEqual(0.08);
    expect(dist(settled({ head: 'trough' }), T.troughLook)).toBeLessThanOrEqual(0.08);
  });

  it('tells standing, the manger and the trough apart by at least 0.25 m (A6)', () => {
    const poses = {
      stand: standAt(),
      manger: settled({ head: 'manger' }),
      trough: settled({ head: 'trough' }),
    };
    const at = (v) => [v.x, v.y, v.z];
    for (const [a, b] of [
      ['stand', 'manger'],
      ['stand', 'trough'],
      ['manger', 'trough'],
    ]) {
      expect(dist(poses[a], at(poses[b])), `${a} / ${b}`).toBeGreaterThanOrEqual(0.25 * K(size));
    }
  });

  it('points at one target only: the manger for 120 s never turns towards the trough (A7)', () => {
    for (const seed of SEEDS) {
      const th = makeStableHorse({ size, seed });
      th.horse.setCare({ head: 'manger', eating: true });
      let nearest = Infinity;
      simulate(th, 120, () => {
        nearest = Math.min(nearest, dist(mouthLocal(th), T.troughLook));
      });
      expect(nearest).toBeGreaterThanOrEqual(0.4);
      th.horse.dispose();
    }
  });

  it('keeps the head to the trough and eats at the manger in between (A8)', () => {
    const th = makeStableHorse({ size, seed: 5 });
    th.horse.setCare({ head: 'trough', eating: true });
    simulate(th, 5);
    const near = [];
    const inHay = [];
    simulate(th, 120, () => {
      const p = mouthLocal(th);
      near.push(dist(p, T.troughLook) <= 0.1);
      inHay.push(dist(p, T.hay) <= 0.05);
    });
    expect(near.filter(Boolean).length / near.length).toBeGreaterThan(0.5);
    expect(entries(inHay)).toBeGreaterThanOrEqual(1);
    th.horse.dispose();
  });

  it('does not point without a target and stays out of the manger without eating (A9, A2)', () => {
    for (const seed of SEEDS) {
      const th = makeStableHorse({ size, seed });
      let nearest = Infinity;
      let deepest = Infinity;
      const hayTop = T.hay[1];
      simulate(th, 120, () => {
        const p = mouthLocal(th);
        nearest = Math.min(nearest, dist(p, T.mangerLook), dist(p, T.troughLook));
        deepest = Math.min(deepest, p.y);
      });
      // clearly away from the look points: pointing brings the muzzle within 0.08 m (A5), standing
      // keeps it at least 0.18 m (scaled with the size) from them
      expect(nearest).toBeGreaterThanOrEqual(0.18 * K(size));
      // the muzzle never goes down into the manger (its volume is under the hay heap)
      expect(deepest).toBeGreaterThan(hayTop + 0.05);
      th.horse.dispose();
    }
  });

  it('eats at the hay now and then and chews (A2, A12)', () => {
    const th = makeStableHorse({ size, seed: 3 });
    th.horse.setCare({ eating: true });
    const inHay = [];
    const maxima = jawMaxima(th, 120, () => inHay.push(dist(mouthLocal(th), T.hay) <= 0.05));
    expect(entries(inHay)).toBeGreaterThanOrEqual(2);
    expect(maxima).toBeGreaterThanOrEqual(4);
    th.horse.dispose();
  });

  it('chews visibly in the reaction chew, the one that feeding triggers: at least 4 jaw maxima (A12)', () => {
    const th = makeStableHorse({ size, seed: 3 });
    simulate(th, 2);
    const d = th.horse.emote('chew');
    expect(jawMaxima(th, d)).toBeGreaterThanOrEqual(4);
    th.horse.dispose();
  });

  it('keeps the poll high and the ears forward when it points, also on the way (A10)', () => {
    const rig = careRig(size);
    for (const head of ['manger', 'trough', 'camera']) {
      for (const from of [null, 'manger', 'trough', 'camera'].filter((h) => h !== head)) {
        const th = makeStableHorse({ size, seed: 9 });
        th.horse.setCare({ head: from });
        simulate(th, 3);
        th.horse.setCare({ head });
        simulate(th, 5, () => {
          expect(pollLocal(th).y, `${from}->${head} poll`).toBeGreaterThanOrEqual(
            0.85 * rig.withers,
          );
          expect(th.horse.bones.Lear.rotation.x, `${from}->${head} ear`).toBeGreaterThanOrEqual(
            -0.45,
          );
          expect(th.horse.bones.Rear.rotation.x, `${from}->${head} ear`).toBeGreaterThanOrEqual(
            -0.45,
          );
        });
        th.horse.dispose();
      }
    }
  });
});

// --- reactions --------------------------------------------------------------------------------

const KINDS = ['content', 'nudge', 'snort', 'whinny', 'full', 'chew', 'drink'];
const LIMITS = { neck: 0.06, accel: 0.02, ears: 0.15, jaw: 0.05, leg: 0.2 };

/** Runs a horse for `seconds` after `start(th)` and returns the per-frame head angles and the mouth. */
function record(th, seconds) {
  const frames = [];
  simulate(th, seconds, () =>
    frames.push({
      a: headAngles(th),
      l: legAngles(th),
      r: rootAngles(th),
      m: mouthLocal(th).toArray(),
      u: coatUniforms(th.horse).uFlare.value,
    }),
  );
  return frames;
}

/** Runs until the muzzle is in the hay (a round of eating is at the hay); false after `limit` s. */
function runUntilInHay(th, size, limit = 60) {
  const hay = careRig(size).targets.hay;
  for (let i = 0; i < limit * 60; i++) {
    simulate(th, 1 / 60);
    if (dist(mouthLocal(th), hay) <= 0.05) return true;
  }
  return false;
}

/** Runs until the muzzle has been at the hay for `extra` s (into the chewing of the round). */
function runIntoChewing(th, size, extra = 2.5) {
  if (!runUntilInHay(th, size)) return false;
  simulate(th, extra);
  return true;
}

/** The rotations of all bones but the mane (it swings after the head and settles slowly). */
function withoutMane(th) {
  const names = th.horse.object.getObjectByName('horse-body').skeleton.bones.map((b) => b.name);
  return boneRotations(th)
    .filter((_, i) => !names[i].startsWith('mane'))
    .flat();
}

describe.each(SIZES)('the seven reactions (%s)', (size) => {
  const fresh = (seed = 21) => {
    const th = makeStableHorse({ size, seed });
    simulate(th, 2);
    return th;
  };

  it('names a duration of 0 < d <= 5 s for each, 0 for an unknown kind (A31, A32)', () => {
    const th = fresh();
    for (const kind of KINDS) {
      const d = th.horse.emote(kind);
      expect(d, kind).toBeGreaterThan(0);
      expect(d, kind).toBeLessThanOrEqual(5);
      simulate(th, d + 0.5);
    }
    expect(th.horse.emote('nothing')).toBe(0);
    th.horse.dispose();
  });

  it('ends: after its duration the pose equals the twin without the reaction (A31, A32)', () => {
    for (const kind of KINDS) {
      const a = fresh(33);
      const b = fresh(33);
      const d = a.horse.emote(kind);
      simulate(a, d + 3);
      simulate(b, d + 3);
      expect(maxDelta(headAngles(a), headAngles(b)), kind).toBeLessThanOrEqual(1e-6);
      expect(maxDelta(withoutMane(a), withoutMane(b)), kind).toBeLessThanOrEqual(1e-6);
      a.horse.dispose();
      b.horse.dispose();
    }
  });

  it('keeps the shine counter: content calls shine once, no other reaction (A27)', () => {
    for (const kind of KINDS) {
      const th = fresh();
      const spy = vi.spyOn(th.horse, 'shine');
      th.horse.emote(kind);
      expect(spy, kind).toHaveBeenCalledTimes(kind === 'content' ? 1 : 0);
      if (kind === 'content') {
        simulate(th, 0.5);
        expect(th.horse.careState().shine).toBeGreaterThan(0);
      } else {
        simulate(th, 0.5);
        expect(th.horse.careState().shine).toBe(0);
      }
      th.horse.dispose();
    }
  });

  it('tells the seven apart: RMS of the tracks >= 0.05 rad or the muzzle >= 0.05 m (A24)', () => {
    const tracks = {};
    for (const kind of KINDS) {
      const th = fresh(44);
      const d = th.horse.emote(kind);
      const rows = [];
      const n = 20;
      let frame = 0;
      const frames = Math.round(d * 60);
      simulate(th, d, () => {
        frame++;
        if (frame % Math.max(1, Math.floor(frames / n)) === 0 && rows.length < n)
          rows.push({ a: headAngles(th), m: mouthLocal(th).toArray() });
      });
      tracks[kind] = rows;
      th.horse.dispose();
    }
    for (let i = 0; i < KINDS.length; i++) {
      for (let j = i + 1; j < KINDS.length; j++) {
        const A = tracks[KINDS[i]];
        const B = tracks[KINDS[j]];
        const m = Math.min(A.length, B.length);
        let sq = 0;
        let cnt = 0;
        let mouth = 0;
        for (let k = 0; k < m; k++) {
          A[k].a.forEach((v, q) => {
            sq += (v - B[k].a[q]) ** 2;
            cnt++;
          });
          mouth = Math.max(mouth, Math.hypot(...A[k].m.map((v, q) => v - B[k].m[q])));
        }
        const rms = Math.sqrt(sq / cnt);
        expect(
          Math.max(rms / 0.05, mouth / 0.05),
          `${KINDS[i]} / ${KINDS[j]}`,
        ).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('nudge: relaxed ears, flared nostrils, the muzzle towards the aisle (A25)', () => {
    const th = fresh();
    const base = mouthLocal(th);
    const d = th.horse.emote('nudge');
    let flare = 0;
    let toward = -Infinity;
    let earMin = Infinity;
    simulate(th, d, () => {
      flare = Math.max(flare, coatUniforms(th.horse).uFlare.value);
      // the aisle is at +Z of the world, which is +x in the frame of the horse
      toward = Math.max(toward, mouthLocal(th).x - base.x);
      earMin = Math.min(earMin, th.horse.bones.Lear.rotation.x, th.horse.bones.Rear.rotation.x);
    });
    expect(flare).toBeGreaterThanOrEqual(0.9);
    expect(toward).toBeGreaterThanOrEqual(0.08);
    expect(earMin).toBeGreaterThanOrEqual(-0.45);
    th.horse.dispose();
  });

  it.each(['nudge', 'content'])(
    '%s: the ears are relaxed (to the side) in the middle (A25, A26)',
    (kind) => {
      const th = fresh();
      const d = th.horse.emote(kind);
      simulate(th, d / 2);
      const b = th.horse.bones;
      expect(b.Lear.rotation.x).toBeLessThanOrEqual(-0.2);
      expect(b.Rear.rotation.x).toBeLessThanOrEqual(-0.2);
      // the tips go outwards: the left ear to z < 0, the right one to z > 0
      expect(b.Lear.rotation.z).toBeLessThanOrEqual(-0.2);
      expect(b.Rear.rotation.z).toBeGreaterThanOrEqual(0.2);
      th.horse.dispose();
    },
  );

  it('content: the head is up, the jaw opens for the whinny, the nostrils flare (A26)', () => {
    const th = fresh();
    const base = mouthLocal(th);
    const d = th.horse.emote('content');
    let up = -Infinity;
    let jaw = 0;
    let flare = 0;
    simulate(th, d, () => {
      up = Math.max(up, mouthLocal(th).y - base.y);
      jaw = Math.max(jaw, th.horse.bones.jaw.rotation.x);
      flare = Math.max(flare, coatUniforms(th.horse).uFlare.value);
    });
    expect(up).toBeGreaterThan(0.02);
    expect(jaw).toBeGreaterThan(0.03);
    expect(flare).toBeGreaterThanOrEqual(0.9);
    th.horse.dispose();
  });

  it('full: the jaw is still from 0.3 s on and the muzzle stays out of the hay (A29)', () => {
    const th = fresh();
    th.horse.setCare({ eating: true });
    simulate(th, 6);
    const d = th.horse.emote('full');
    const hay = careRig(size).targets.hay;
    simulate(th, d, (i) => {
      if (i / 60 >= 0.3) expect(Math.abs(th.horse.bones.jaw.rotation.x)).toBeLessThanOrEqual(0.005);
      expect(dist(mouthLocal(th), hay)).toBeGreaterThan(0.05);
    });
    th.horse.dispose();
  });

  it('full: a horse that is at the hay leaves it without a jump and stops chewing (A29)', () => {
    const th = fresh();
    th.horse.setCare({ eating: true });
    expect(runIntoChewing(th, size)).toBe(true);
    const hay = careRig(size).targets.hay;
    th.horse.emote('full');
    const frames = [];
    simulate(th, 2, (i) => {
      frames.push({ a: headAngles(th) });
      if (i / 60 >= 0.3) expect(Math.abs(th.horse.bones.jaw.rotation.x)).toBeLessThanOrEqual(0.005);
    });
    expect(dist(mouthLocal(th), hay)).toBeGreaterThan(0.05);
    for (let i = 1; i < frames.length; i++)
      for (let k = 0; k < 12; k++)
        expect(Math.abs(frames[i].a[k] - frames[i - 1].a[k])).toBeLessThanOrEqual(0.06);
    th.horse.dispose();
  });

  it('is friendly: the poll stays high and the ears forward except while drinking (A30)', () => {
    const rig = careRig(size);
    for (const kind of KINDS.filter((k) => k !== 'drink')) {
      const th = fresh();
      const d = th.horse.emote(kind);
      simulate(th, d, () => {
        expect(pollLocal(th).y, kind).toBeGreaterThanOrEqual(0.85 * rig.withers);
        expect(th.horse.bones.Lear.rotation.x, kind).toBeGreaterThanOrEqual(-0.45);
        expect(th.horse.bones.Rear.rotation.x, kind).toBeGreaterThanOrEqual(-0.45);
      });
      th.horse.dispose();
    }
  });

  it('drink: the lowest point of the muzzle is 0 to 0.03 m under the water for 1.5 s or more (A13)', () => {
    const th = fresh();
    const water = careRig(size).targets.water;
    const bones = dominantBones(th);
    const idx = [];
    bones.forEach((b, i) => {
      if (b === 'head' || b === 'jaw') idx.push(i);
    });
    const d = th.horse.emote('drink');
    let inWater = 0;
    simulate(th, d, (i) => {
      if (i % 2) return;
      const v = worldVertices(th);
      let low = Infinity;
      for (const k of idx) low = Math.min(low, v[k * 3 + 1]);
      // the water level of the trough in the world: the target is in the frame of the horse (same height)
      const dy = water[1] - low;
      if (dy >= 0 && dy <= 0.03) inWater += 2;
    });
    expect(inWater / 60).toBeGreaterThanOrEqual(1.5);
    th.horse.dispose();
  });

  // STA-011: on the way down to the water the head must not swing back towards the chest first: the
  // muzzle only goes down and the pitch of the head (neck and head angles added up) only grows.
  it.each([null, 'trough'])(
    'drink: on the way to the water the muzzle only sinks and the head only tilts down (start %s)',
    (start) => {
      const th = fresh();
      if (start) th.horse.setCare({ head: start });
      simulate(th, 2);
      const d = th.horse.emote('drink');
      const height = [];
      const pitch = [];
      simulate(th, d / 2, () => {
        const a = headAngles(th);
        height.push(mouthLocal(th).y);
        pitch.push(a[0] + a[3] + a[6] + a[9]);
      });
      // the way down ends where the muzzle first is within 1 cm of its lowest point (the swallowing
      // afterwards bobs a little)
      const lowest = Math.min(...height);
      const end = height.findIndex((h) => h <= lowest + 0.01);
      expect(end).toBeGreaterThan(30);
      for (let i = 1; i <= end; i++) {
        expect(height[i], `muzzle ${i}`).toBeLessThanOrEqual(height[i - 1] + 2e-3);
        expect(pitch[i], `pitch ${i}`).toBeGreaterThanOrEqual(pitch[i - 1] - 2e-3);
      }
      th.horse.dispose();
    },
  );

  it('shows the motion at once after arriving and after setTier(full) (A28)', () => {
    const th = makeStableHorse({ size, seed: 8, tier: 'calm' });
    th.horse.setTier('full');
    const d = th.horse.emote('content');
    expect(d).toBeGreaterThan(0);
    const before = headAngles(th);
    simulate(th, d / 2);
    expect(maxDelta(before, headAngles(th))).toBeGreaterThan(0.02);
    th.horse.dispose();
  });
});

describe.each(SIZES)('limits per frame (%s)', (size) => {
  const checkFrames = (frames, label) => {
    // neck and head: angles 0..11 of headAngles (neck1, neck2, neck3, head); ears 12..17; jaw 18..20
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i].a;
      const b = frames[i - 1].a;
      for (let k = 0; k < 12; k++)
        expect(Math.abs(a[k] - b[k]), `${label} neck ${i}`).toBeLessThanOrEqual(LIMITS.neck);
      for (let k = 12; k < 18; k++)
        expect(Math.abs(a[k] - b[k]), `${label} ear ${i}`).toBeLessThanOrEqual(LIMITS.ears);
      for (let k = 18; k < 21; k++)
        expect(Math.abs(a[k] - b[k]), `${label} jaw ${i}`).toBeLessThanOrEqual(LIMITS.jaw);
      // legs and body: the raised leg stays within LIMITS.leg per frame, the root never turns
      for (let k = 0; k < frames[i].l.length; k++)
        expect(
          Math.abs(frames[i].l[k] - frames[i - 1].l[k]),
          `${label} leg ${i}`,
        ).toBeLessThanOrEqual(LIMITS.leg);
      for (let k = 0; k < frames[i].r.length; k++)
        expect(
          Math.abs(frames[i].r[k] - frames[i - 1].r[k]),
          `${label} root ${i}`,
        ).toBeLessThanOrEqual(1e-6);
      if (i > 1) {
        const c = frames[i - 2].a;
        for (let k = 0; k < 12; k++)
          expect(Math.abs(a[k] - 2 * b[k] + c[k]), `${label} accel ${i}`).toBeLessThanOrEqual(
            LIMITS.accel,
          );
      }
    }
  };

  it('changes between every pair of head targets within the limits (A10, A11)', () => {
    const heads = [null, 'manger', 'trough', 'camera'];
    for (const from of heads) {
      for (const to of heads) {
        if (from === to) continue;
        const th = makeStableHorse({ size, seed: 12 });
        th.horse.setCare({ head: from });
        simulate(th, 4);
        th.horse.setCare({ head: to });
        checkFrames(record(th, 4), `${from}->${to}`);
        th.horse.dispose();
      }
    }
  });

  it('starts and ends every reaction within the limits, also when it cuts off another motion (A33, A34)', () => {
    const setups = [{}, { eating: true }, { head: 'manger' }, { hoof: 'hoofFL' }];
    for (const setup of setups) {
      for (const kind of KINDS) {
        const th = makeStableHorse({ size, seed: 15 });
        th.horse.setCare(setup);
        simulate(th, 5);
        th.horse.emote(kind);
        checkFrames(record(th, 6), `${JSON.stringify(setup)} ${kind}`);
        th.horse.dispose();
      }
    }
  });

  it('lets every reaction cut off every other one within the limits, also drink at the water (A34)', () => {
    for (const first of KINDS) {
      for (const second of KINDS) {
        // 0.6 s: early in the first one, 2.5 s: drink is at the water, 3.5 s: late in the first one
        for (const cut of [0.6, 2.5, 3.5]) {
          const th = makeStableHorse({ size, seed: 15 });
          simulate(th, 2);
          th.horse.emote(first);
          simulate(th, cut);
          th.horse.emote(second);
          checkFrames(record(th, 5), `${first}@${cut}->${second}`);
          th.horse.dispose();
        }
      }
    }
  }, 120000);

  it('lets a reaction cut off a running round of eating, and a hoof the manger, within the limits (A34)', () => {
    for (const kind of KINDS) {
      const th = makeStableHorse({ size, seed: 3 });
      th.horse.setCare({ eating: true });
      expect(runIntoChewing(th, size), kind).toBe(true);
      th.horse.emote(kind);
      checkFrames(record(th, 6), `chewing->${kind}`);
      th.horse.dispose();
    }
    const th = makeStableHorse({ size, seed: 15 });
    th.horse.setCare({ head: 'manger' });
    simulate(th, 5);
    th.horse.setCare({ hoof: 'hoofFL' });
    checkFrames(record(th, 5), 'manger->hoof');
    th.horse.dispose();
  });

  it('ends a running round of eating at once when eating stops, the camera or a hoof is wanted (A36)', () => {
    const hay = careRig(size).targets.hay;
    const endings = {
      'eating:false': { eating: false },
      'head:camera': { head: 'camera' },
      hoof: { hoof: 'hoofFR' },
      'all null': { head: null, eating: false, hoof: null },
    };
    for (const [label, care] of Object.entries(endings)) {
      const th = makeStableHorse({ size, seed: 3 });
      th.horse.setCare({ eating: true });
      expect(runUntilInHay(th, size), label).toBe(true);
      th.horse.setCare(care);
      const frames = [];
      let leftAt = -1;
      simulate(th, 3, (i) => {
        frames.push({ a: headAngles(th), l: legAngles(th) });
        if (leftAt < 0 && dist(mouthLocal(th), hay) > 0.1) leftAt = i / 60;
      });
      expect(leftAt, `${label} leaves the hay`).toBeGreaterThanOrEqual(0);
      expect(leftAt, `${label} leaves the hay in time`).toBeLessThanOrEqual(1.5);
      for (let i = 1; i < frames.length; i++)
        for (let k = 0; k < 12; k++)
          expect(
            Math.abs(frames[i].a[k] - frames[i - 1].a[k]),
            `${label} ${i}`,
          ).toBeLessThanOrEqual(LIMITS.neck);
      th.horse.dispose();
    }
  });

  it('can be ended at any time by setCare to nothing and by setTier(calm) (A36)', () => {
    for (const kind of [...KINDS, 'hoof', 'manger', 'eating']) {
      for (const how of ['care', 'calm']) {
        const th = makeStableHorse({ size, seed: 17 });
        if (kind === 'hoof') th.horse.setCare({ hoof: 'hoofFR' });
        else if (kind === 'manger') th.horse.setCare({ head: 'manger' });
        else if (kind === 'eating') {
          // the round is running (the muzzle is in the hay) when the care ends
          th.horse.setCare({ eating: true });
          runUntilInHay(th, size);
        } else th.horse.emote(kind);
        if (kind !== 'eating') simulate(th, 2.2);
        if (how === 'care') th.horse.setCare({ head: null, eating: false, hoof: null });
        else {
          th.horse.setQuality('low');
          th.horse.setTier('calm');
        }
        const frames = record(th, 3);
        for (let i = 1; i < frames.length; i++) {
          // the glide into calm is bounded like tiers.test.js (0.1 rad), the care ending like the limits
          const cap = how === 'calm' ? 0.1 : LIMITS.neck;
          for (let k = 0; k < 21; k++) {
            expect(
              Math.abs(frames[i].a[k] - frames[i - 1].a[k]),
              `${kind} ${how} ${i}`,
            ).toBeLessThanOrEqual(cap);
          }
          for (let k = 0; k < frames[i].l.length; k++) {
            expect(
              Math.abs(frames[i].l[k] - frames[i - 1].l[k]),
              `${kind} ${how} leg ${i}`,
            ).toBeLessThanOrEqual(LIMITS.leg);
          }
          for (let k = 0; k < frames[i].r.length; k++) {
            expect(
              Math.abs(frames[i].r[k] - frames[i - 1].r[k]),
              `${kind} ${how} root ${i}`,
            ).toBeLessThanOrEqual(1e-6);
          }
        }
        th.horse.dispose();
      }
    }
  });
});

describe.each(SIZES)('the calm pose and the jaw (%s)', (size) => {
  it('stands with the jaw closed in the calm display and comes back to full without a jump (A36)', () => {
    for (const how of ['emote:whinny', 'emote:content', 'emote:chew', 'eating']) {
      const th = makeStableHorse({ size, seed: 19 });
      if (how === 'eating') th.horse.setCare({ eating: true });
      else th.horse.emote(how.split(':')[1]);
      simulate(th, how === 'eating' ? 20 : 0.9);
      th.horse.setQuality('low');
      th.horse.setTier('calm');
      simulate(th, 3);
      expect(Math.abs(th.horse.bones.jaw.rotation.x), `${how} calm jaw`).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(th.horse.bones.jaw.rotation.z), `${how} calm jaw side`).toBeLessThanOrEqual(
        1e-6,
      );
      const before = headAngles(th);
      th.horse.setTier('full');
      th.horse.update(DT, HALT);
      expect(maxDelta(before, headAngles(th)), `${how} full`).toBeLessThanOrEqual(LIMITS.jaw);
      th.horse.dispose();
    }
  });
});

describe.each(SIZES)('the hooves (%s)', (size) => {
  const LEGS = ['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR'];
  const legScale = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;

  /** Heights and positions of the hooves of a horse after the settling. */
  const track = (th, seconds) => {
    const rows = [];
    simulate(th, seconds, () => rows.push(hoofPoints(th).map((p) => p.clone())));
    return rows;
  };

  it('keeps all four hooves on the ground while pointing, eating and drinking (A16, A35)', () => {
    const cases = [{ head: 'manger' }, { head: 'trough' }, { eating: true }, { head: 'camera' }];
    for (const care of cases) {
      const th = makeStableHorse({ size, seed: 6 });
      simulate(th, 1);
      const base = hoofPoints(th).map((p) => p.clone());
      th.horse.setCare(care);
      const rows = track(th, 8);
      th.horse.emote('drink');
      rows.push(...track(th, 5));
      for (let leg = 0; leg < 4; leg++) {
        let total = 0;
        rows.forEach((r, i) => {
          expect(r[leg].y, JSON.stringify(care)).toBeLessThanOrEqual(base[leg].y + 0.005);
          if (i > 0)
            expect(r[leg].distanceTo(rows[i - 1][leg]), JSON.stringify(care)).toBeLessThanOrEqual(
              0.001,
            );
          total = Math.max(total, r[leg].distanceTo(base[leg]));
        });
        expect(total, JSON.stringify(care)).toBeLessThanOrEqual(0.003);
      }
      th.horse.dispose();
    }
  });

  it('keeps all four hooves on the ground in every reaction (A35)', () => {
    for (const kind of KINDS) {
      const th = makeStableHorse({ size, seed: 6 });
      simulate(th, 1);
      const base = hoofPoints(th).map((p) => p.clone());
      const d = th.horse.emote(kind);
      const rows = track(th, d + 1);
      for (let leg = 0; leg < 4; leg++) {
        let total = 0;
        rows.forEach((r, i) => {
          expect(r[leg].y, kind).toBeLessThanOrEqual(base[leg].y + 0.005);
          if (i > 0) expect(r[leg].distanceTo(rows[i - 1][leg]), kind).toBeLessThanOrEqual(0.001);
          total = Math.max(total, r[leg].distanceTo(base[leg]));
        });
        expect(total, kind).toBeLessThanOrEqual(0.003);
      }
      th.horse.dispose();
    }
  });

  it.each(LEGS)(
    'lifts the hoof %s by 0.25 m * legScale within 1 s and holds it for 10 s (A20)',
    (leg) => {
      const th = makeStableHorse({ size, seed: 6 });
      simulate(th, 1);
      const idx = LEGS.indexOf(leg);
      const base = hoofPoints(th)[idx].y;
      th.horse.setCare({ hoof: leg });
      let reached = -1;
      let minHeld = Infinity;
      let last = -Infinity;
      simulate(th, 11, (i) => {
        // the strokes of the child: the care is set again and again while the hoof is held
        if (i % 45 === 20) {
          th.horse.setCare({ hoof: leg });
          th.horse.setCare({ head: null });
        }
        const h = hoofPoints(th)[idx].y - base;
        if (i / 60 >= 2) expect(Math.abs(h - last)).toBeLessThanOrEqual(0.002);
        last = h;
        if (reached < 0 && h >= 0.25 * legScale) reached = i / 60;
        if (i / 60 >= 1.0 && i / 60 <= 11) minHeld = Math.min(minHeld, h);
      });
      expect(reached).toBeGreaterThanOrEqual(0);
      expect(reached).toBeLessThanOrEqual(1);
      expect(minHeld).toBeGreaterThanOrEqual(0.25 * legScale);
      th.horse.setCare({ hoof: null });
      simulate(th, 3);
      expect(hoofPoints(th)[idx].y - base).toBeLessThanOrEqual(0.005);
      th.horse.dispose();
    },
  );

  it('never has two hooves above 2 cm, and a change sets down first (A21)', () => {
    const th = makeStableHorse({ size, seed: 6 });
    simulate(th, 1);
    const base = hoofPoints(th).map((p) => p.y);
    th.horse.setCare({ hoof: 'hoofFL' });
    simulate(th, 3);
    th.horse.setCare({ hoof: 'hoofHR' });
    simulate(th, 5, () => {
      const up = hoofPoints(th).filter((p, i) => p.y - base[i] > 0.02).length;
      expect(up).toBeLessThanOrEqual(1);
    });
    th.horse.dispose();
  });

  it('changes only what is given: head and eating leave the hoof, hoof leaves head and eating (A22, A23)', () => {
    const th = makeStableHorse({ size, seed: 6 });
    simulate(th, 1);
    const base = hoofPoints(th).map((p) => p.clone());
    th.horse.setCare({ hoof: 'hoofFR' });
    simulate(th, 2);
    th.horse.setCare({ head: 'manger' });
    th.horse.setCare({ eating: false });
    const T = careRig(size).targets;
    simulate(th, 4);
    expect(hoofPoints(th)[1].y - base[1].y).toBeGreaterThan(0.2 * legScale);
    expect(dist(mouthLocal(th), T.mangerLook)).toBeLessThanOrEqual(0.12);
    // the three others stay put while one is up
    simulate(th, 3, () => {
      const now = hoofPoints(th);
      for (const leg of [0, 2, 3]) {
        expect(now[leg].distanceTo(base[leg])).toBeLessThanOrEqual(0.003);
      }
    });
    th.horse.setCare({ hoof: null });
    simulate(th, 2);
    expect(dist(mouthLocal(th), T.mangerLook)).toBeLessThanOrEqual(0.12);
    th.horse.dispose();
  });
});

describe('the calm tier does nothing (A38)', () => {
  it('leaves the bones alone for setCare and emote (A38)', () => {
    const th = makeStableHorse({ size: 'horse', seed: 3, tier: 'calm' });
    th.horse.update(DT, HALT);
    const before = boneRotations(th);
    th.horse.setCare({ head: 'manger', eating: true, hoof: 'hoofFL' });
    th.horse.emote('content');
    for (let i = 0; i < 30; i++) th.horse.update(DT, HALT);
    expect(maxDelta(before.flat(), boneRotations(th).flat())).toBe(0);
    th.horse.dispose();
  });
});

describe.each(SIZES)('reach and obstacles (%s)', (size) => {
  it('reaches the hay and the water of the place in the box (A14)', () => {
    for (const box of [1, 4, 8]) {
      const th = makeStableHorse({ size, seed: 5, box });
      th.horse.setCare({ eating: true });
      let nearHay = Infinity;
      simulate(th, 60, () => {
        nearHay = Math.min(nearHay, dist(mouthLocal(th), careRig(size).targets.hay));
      });
      expect(nearHay, `hay box ${box}`).toBeLessThanOrEqual(0.05);
      th.horse.emote('drink');
      let nearWater = Infinity;
      simulate(th, 5, () => {
        nearWater = Math.min(nearWater, dist(mouthLocal(th), careRig(size).targets.water));
      });
      expect(nearWater, `water box ${box}`).toBeLessThanOrEqual(0.05);
      th.horse.dispose();
    }
  });

  /** The scenes of the care motion that go through the whole range of the head and the neck. */
  const SCENES = (th) => [
    ['eating', () => th.horse.setCare({ eating: true, head: null }), 40],
    ['manger', () => th.horse.setCare({ head: 'manger', eating: false }), 6],
    ['trough', () => th.horse.setCare({ head: 'trough' }), 6],
    ['camera', () => th.horse.setCare({ head: 'camera' }), 6],
    [
      'drink',
      () => {
        th.horse.setCare({ head: null });
        th.horse.emote('drink');
      },
      6,
    ],
    ...KINDS.map((k) => [`reaction ${k}`, () => th.horse.emote(k), 5]),
  ];

  it('puts no vertex of head or neck into walls, manger, trough water, decoration, the trunk or the forelegs (A17, A18, A37)', () => {
    const solids = solidBoxes(1);
    const decor = decorBoxes(1);
    const th = makeStableHorse({ size, seed: 5 });
    const bones = dominantBones(th);
    const head = new Set(['head', 'jaw', 'Lear', 'Rear', 'Llid', 'Rlid', 'neck3', 'neck2']);
    const idx = [];
    bones.forEach((b, i) => {
      if (head.has(b)) idx.push(i);
    });
    // the check itself: a point in the middle of the barrel is in the trunk, one in front of it is not
    expect(insideTrunk(size, 0, 1.2 * K(size), 0)).toBe(true);
    expect(insideTrunk(size, 0, 1.2 * K(size), 1.5)).toBe(false);
    for (const [name, start, seconds] of SCENES(th)) {
      start();
      let n = 0;
      simulate(th, seconds, (i) => {
        if (i % 4 !== 0) return;
        const v = worldVertices(th);
        const o = objectVertices(th);
        for (const k of idx) {
          const rule = bodyViolation(v[k * 3], v[k * 3 + 1], v[k * 3 + 2], { solids, decor });
          const [x, y, z] = [o[k * 3], o[k * 3 + 1], o[k * 3 + 2]];
          const trunk = insideTrunk(size, x, y, z) ? 'trunk' : null;
          // at least 3 cm from the axis of a foreleg, below the chest
          const leg = y < 0.85 && foreLegDistance(size, x, z) < 0.03 ? 'foreleg' : null;
          const broken = rule ?? trunk ?? leg;
          if (broken && n++ < 3) expect.soft(broken, `${name} vertex ${k} at ${i}`).toBeNull();
        }
      });
      expect(n, name).toBe(0);
    }
    th.horse.dispose();
  });

  it('keeps every bone of the head, the ears, the jaw and the legs within its joint limits (A37)', () => {
    // [min, max] of the rotation of a bone (rad), x then y then z; a bone that is not listed does not turn
    const J = (x, y = [0, 0], z = [0, 0]) => [x, y, z];
    const JOINT = {
      neck1: J([-0.2, 0.8], [-0.3, 0.3]),
      neck2: J([-0.15, 0.6], [-0.5, 0.5]),
      neck3: J([-0.1, 0.35], [-0.65, 0.65]),
      head: J([-0.9, 0.6], [-0.95, 0.95]),
      ear: J([-0.45, 0.15], [-0.2, 0.2], [-0.4, 0.4]),
      jaw: J([0, 0.25], [0, 0], [-0.1, 0.1]),
      humerus: J([-0.1, 0.45]),
      forearm: J([-1.4, 0.1]),
      fcannon: J([-0.05, 1.8]),
      fpastern: J([-0.1, 0.4]),
      femur: J([-0.9, 0.1]),
      tibia: J([-0.1, 0.55]),
      hcannon: J([-0.05, 1.8]),
      hpastern: J([-0.65, 0]),
    };
    const th = makeStableHorse({ size, seed: 5 });
    const bones = th.horse.object.getObjectByName('horse-body').skeleton.bones;
    const check = (label) => {
      for (const bone of bones) {
        const key = bone.name.replace(
          /^[LR](?=(ear|humerus|forearm|fcannon|fpastern|femur|tibia|hcannon|hpastern))/,
          '',
        );
        const limits = JOINT[key];
        if (!limits) continue;
        ['x', 'y', 'z'].forEach((axis, k) => {
          const v = bone.rotation[axis];
          if (v < limits[k][0] - 1e-9 || v > limits[k][1] + 1e-9)
            expect.soft(v, `${label} ${bone.name}.${axis} in ${limits[k]}`).toBeNull();
        });
      }
    };
    const runs = [
      ...SCENES(th).map(([n, start, sec]) => [n, start, Math.min(sec, 20)]),
      ...['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR'].map((l) => [
        l,
        () => th.horse.setCare({ hoof: l }),
        3,
      ]),
    ];
    for (const [name, start, seconds] of runs) {
      th.horse.setCare({ head: null, eating: false, hoof: null });
      simulate(th, 3);
      start();
      simulate(th, seconds, (i) => {
        if (i % 3 === 0) check(name);
      });
    }
    th.horse.dispose();
  });

  it('keeps every vertex inside the bounding sphere of the horse in every scene (A37)', () => {
    const th = makeStableHorse({ size, seed: 5, options: { cull: true } });
    const { center, radius } = th.horse.boundingSphere;
    let worst = 0;
    for (const [, start, seconds] of SCENES(th)) {
      start();
      simulate(th, Math.min(seconds, 12), (i) => {
        if (i % 6 !== 0) return;
        const o = objectVertices(th);
        for (let k = 0; k < o.length; k += 3)
          worst = Math.max(
            worst,
            Math.hypot(o[k] - center.x, o[k + 1] - center.y, o[k + 2] - center.z),
          );
      });
    }
    expect(worst).toBeLessThanOrEqual(radius);
    th.horse.dispose();
  });

  it('lets no part of the body poke through the blanket and keeps head, neck and legs free of it (A37)', () => {
    const th = makeStableHorse({ size, seed: 5 });
    const measure = fitMeter(th);
    const poses = [
      ['manger', () => th.horse.setCare({ head: 'manger' })],
      ['trough', () => th.horse.setCare({ head: 'trough' })],
      ['camera', () => th.horse.setCare({ head: 'camera' })],
      ['eating', () => th.horse.setCare({ head: null, eating: true })],
      ['hoofFL', () => th.horse.setCare({ eating: false, hoof: 'hoofFL' })],
      ['hoofHR', () => th.horse.setCare({ hoof: 'hoofHR' })],
      ...KINDS.map((k) => [k, () => th.horse.emote(k)]),
    ];
    for (const [name, start] of poses) {
      th.horse.setCare({ head: null, eating: false, hoof: null });
      simulate(th, 3);
      start();
      const seconds = name === 'eating' ? 20 : 5;
      simulate(th, seconds, (i) => {
        if (i % 20 !== 0) return;
        const fit = measure();
        expect(fit.covered.outside, `${name} pokes through at ${i}`).toBe(0);
        expect(fit.free.nearest, `${name} free vertex at ${i}`).toBe(Infinity);
      });
    }
    th.horse.dispose();
  }, 120000);
});

describe.each(SIZES)('the head to the child (%s, A41)', (size) => {
  // the free areas of the editor view of the tablet (1024 x 768) and of a larger screen (1280 x 800)
  const rects = [
    [1024, 768],
    [1280, 800],
  ].map(([width, height]) => ({
    name: `${width}x${height}`,
    free: stableLayout({ width, height, view: 'editor' }).free,
  }));
  const cameraAt = (box, free) => {
    const shot = closeShot(STABLE_LAYOUT, box, size, free);
    return new THREE.Vector3(shot.position.x, shot.position.y, shot.position.z);
  };

  it('sees the star, the blaze and the snip from the camera of the close view in every box (sight ray)', () => {
    for (let box = 1; box <= 8; box++) {
      const th = makeStableHorse({ size, seed: 5, box });
      th.horse.setCare({ head: 'camera' });
      simulate(th, 3);
      const mesh = bodyMesh(th);
      const points = markingPoints(th);
      const blockers = viewBlockers(box);
      for (const { name, free } of rects) {
        for (const [mark, p] of Object.entries(points)) {
          const hit = firstHit(mesh, blockers, cameraAt(box, free), p);
          const label = `box ${box} ${name} ${mark}`;
          // the first thing on the ray is the baked mesh, at the point (no neck, mane, wall or decoration before it)
          expect(hit?.kind, label).toBe('horse');
          expect(hit.miss, label).toBeLessThanOrEqual(0.02);
        }
      }
      mesh.geometry.dispose();
      th.horse.dispose();
    }
  });

  it('turns the forehead to the camera of the close view in every box, within 50 degrees', () => {
    const rig = careRig(size);
    for (let box = 1; box <= 8; box++) {
      const th = makeStableHorse({ size, seed: 5, box });
      th.horse.setCare({ head: 'camera' });
      simulate(th, 3);
      const a = [];
      for (const n of CHAIN) a.push(th.horse.bones[n].rotation.x, th.horse.bones[n].rotation.y);
      const f = forward(rig, a);
      const star = th.horse.object.localToWorld(new THREE.Vector3(...f.star));
      const front = new THREE.Vector3(...f.front).transformDirection(th.horse.object.matrixWorld);
      for (const { name, free } of rects) {
        const toCamera = cameraAt(box, free).sub(star).normalize();
        const angle = (Math.acos(Math.min(1, front.dot(toCamera))) * 180) / Math.PI;
        expect(angle, `box ${box} ${name}`).toBeLessThanOrEqual(50);
      }
      th.horse.dispose();
    }
  });
});

describe.each(SIZES)('the head to the trough stays in view (%s)', (size) => {
  it('shows at least 15 percent of the head to the camera of the close view, not hidden by the neck', () => {
    const free = stableLayout({ width: 1024, height: 768, view: 'editor' }).free;
    for (const box of [1, 5, 8]) {
      const th = makeStableHorse({ size, seed: 5, box });
      th.horse.setCare({ head: 'trough' });
      simulate(th, 4);
      const shot = closeShot(STABLE_LAYOUT, box, size, free);
      const from = new THREE.Vector3(shot.position.x, shot.position.y, shot.position.z);
      const mesh = bodyMesh(th);
      const names = dominantBones(th);
      const v = worldVertices(th);
      let all = 0;
      let seen = 0;
      names.forEach((n, i) => {
        if (n !== 'head' && n !== 'jaw') return;
        all++;
        const hit = firstHit(
          mesh,
          [],
          from,
          new THREE.Vector3(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]),
        );
        if (hit && hit.miss < 0.01) seen++;
      });
      expect(seen / all, `box ${box}`).toBeGreaterThanOrEqual(0.15);
      // the poll is clearly above the withers (the head does not hang)
      expect(pollLocal(th).y, `box ${box} poll`).toBeGreaterThanOrEqual(
        0.95 * careRig(size).withers,
      );
      mesh.geometry.dispose();
      th.horse.dispose();
    }
  });
});
