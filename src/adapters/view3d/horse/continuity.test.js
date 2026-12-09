// Rule 24: gait changes, canter lead change, jumps, refusals and the halt run without visible
// popping. The tests drive the animation through scripted rides at 60 fps and measure what changes
// from one frame to the next.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRng } from '../textures.js';
import { createHorse } from './index.js';
import { createMotion, stepMotion } from './motion.js';
import { PROFILES } from './profile.js';

// every test of the animation runs for both sizes with the same limits (STA-009)
const SIZES = ['horse', 'pony'];

// The motion state of the real horse is private; the tests of the planted hooves read it from the
// motion objects that the horse creates.
const created = vi.hoisted(() => []);
vi.mock('./motion.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    createMotion: (...args) => {
      const motion = original.createMotion(...args);
      created.push(motion);
      return motion;
    },
  };
});

// The joint limiter (joint-limit.js) smooths every output of the leg IK, so a pop in the IK would be
// spread over a few frames and the limits of the leg joints below would stay green. The tests
// below therefore also look at what the limiter changes: it records |output - IK target| of every
// call, and with `passThrough` it returns the IK target unchanged (the unlimited pose).
const limiterProbe = vi.hoisted(() => ({ passThrough: false, records: [] }));
vi.mock('./joint-limit.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    limitJoint: (state, target, dt, maxSpeed, maxAccel) => {
      if (limiterProbe.passThrough) return original.snapJoint(state, target);
      const out = original.limitJoint(state, target, dt, maxSpeed, maxAccel);
      limiterProbe.records.push({ correction: Math.abs(out - target), maxSpeed });
      return out;
    },
  };
});
// A one-frame pop of the IK (the forearm of the left foreleg gets +1 rad at the given call).
const ikPop = vi.hoisted(() => ({ at: -1, calls: 0 }));
vi.mock('./ik.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    solveFront: (rig, hz, hy, past, knee, scap, out, soft) => {
      const result = original.solveFront(rig, hz, hy, past, knee, scap, out, soft);
      if (ikPop.calls++ === ikPop.at) result[2] += 1;
      return result;
    },
  };
});
import { measureKnocked, restPoints } from '../../../../tests/support/knock-helper.js';
import {
  FRAME,
  SEQUENCES,
  createDeltaTracker,
  runScript,
} from '../../../../tests/support/sequence-helper.js';

// Largest per-frame change of the motion state (pure model, 60 fps). The steady canter at full
// speed reaches about 0.10 m for a hoof, so these leave a margin of 20-30 % and nothing more.
const LIMITS = {
  dz: 0.13, // m, fore/aft hoof position relative to the body
  y: 0.07, // m, hoof height
  flex: 0.42, // rad, carpus/hock flexion
  past: 0.35, // rad, pastern fold
  sink: 0.03, // m
  bob: 0.012, // m
  pitch: 0.03, // rad
  neck: 0.045, // rad
  roll: 0.02, // rad
  pelvisRoll: 0.02, // rad
  pelvisPitch: 0.02, // rad
  weight: 0.08, // gait weights (cross-fade of ≈ 0.5 s)
  jumpWeight: 0.25,
  hopWeight: 0.2,
  stopWeight: 0.2,
  runoutWeight: 0.12,
  bend: 0.03,
  lean: 0.03,
  leadBlend: 0.1,
};
// a planted hoof moves less than this relative to the ground per frame (m)
const SLIDE = 0.001;

function trackMotion(name, size = 'horse') {
  const m = createMotion({ rng: createRng(5), profile: PROFILES[size] });
  const tr = createDeltaTracker();
  const slide = { max: 0, where: '' };
  const prev = [null, null, null, null];
  let bodyZ = 0;
  runScript(
    SEQUENCES[name],
    (dt, state) => {
      stepMotion(m, dt, state);
      bodyZ += (state.speed || 0) * dt;
    },
    (state, step, t) => {
      const tag = `${name}#${step}`;
      m.legs.forEach((L, k) => {
        for (const c of ['dz', 'y', 'flex', 'past', 'sink']) tr.sample(`${c}${k}`, L[c], t, tag);
        const world = bodyZ + L.dz;
        const planted = L.y === 0 && !L.squaring;
        if (prev[k] && planted && prev[k].planted) {
          const d = Math.abs(world - prev[k].world);
          if (d > slide.max) {
            slide.max = d;
            slide.where = `leg ${k} ${tag}@${t.toFixed(2)}s`;
          }
        }
        prev[k] = { world, planted };
      });
      for (const c of ['bob', 'pitch', 'neck', 'roll', 'pelvisRoll', 'pelvisPitch']) {
        tr.sample(`body.${c}`, m.body[c], t, tag);
      }
      for (const k of ['halt', 'walk', 'trot', 'canter', 'back']) {
        tr.sample(`weight.${k}`, m.weights[k], t, tag);
      }
      for (const k of ['jumpWeight', 'hopWeight', 'stopWeight', 'runoutWeight', 'bend', 'lean']) {
        tr.sample(k, m[k], t, tag);
      }
      tr.sample('leadBlend', m.leadBlend, t, tag);
    },
  );
  return { tr, slide };
}

function limitFor(channel) {
  const base = channel.replace(/[0-3]$/, '');
  if (base.startsWith('body.')) return LIMITS[base.slice(5)];
  if (base.startsWith('weight.')) return LIMITS.weight;
  return LIMITS[base];
}

describe('motion continuity at 60 fps (pure model)', () => {
  for (const name of Object.keys(SEQUENCES)) {
    describe.each(SIZES)(`${name} (%s)`, (size) => {
      it(`no popping of hooves, body and weights`, () => {
        const { tr } = trackMotion(name, size);
        for (const [channel, value] of tr.max) {
          const limit = limitFor(channel);
          expect(limit, `unknown channel ${channel}`).toBeDefined();
          expect(
            value,
            `${channel} changes by ${value.toFixed(4)} per frame at ${tr.where.get(channel)}`,
          ).toBeLessThanOrEqual(limit);
        }
      });

      it(`planted hooves do not slide`, () => {
        const { slide } = trackMotion(name, size);
        expect(slide.max, `slide at ${slide.where}`).toBeLessThanOrEqual(SLIDE);
      });
    });
  }

  it('the checker catches a pop (a gait weight that jumps)', () => {
    const m = createMotion();
    const tr = createDeltaTracker();
    const state = { gait: 'canter', speed: 6, turnRate: 0 };
    for (let i = 0; i < 60; i++) stepMotion(m, FRAME, state);
    for (let i = 0; i < 20; i++) {
      stepMotion(m, FRAME, state);
      // what the old exponential cross-fade at rate 5 did on the first frame of a change
      tr.sample('weight.trot', i === 10 ? 0.35 : m.weights.trot, i * FRAME);
    }
    expect(tr.max.get('weight.trot')).toBeGreaterThan(LIMITS.weight);
  });

  it('cross-fades the gaits over about half a second', () => {
    const m = createMotion();
    const state = { gait: 'walk', speed: 1.5, turnRate: 0 };
    for (let i = 0; i < 120; i++) stepMotion(m, FRAME, state);
    state.gait = 'trot';
    state.speed = 3;
    let t95 = 0;
    let t10 = 0;
    for (let i = 1; i <= 90; i++) {
      stepMotion(m, FRAME, state);
      if (!t10 && m.weights.trot > 0.1) t10 = i * FRAME;
      if (!t95 && m.weights.trot > 0.95) t95 = i * FRAME;
    }
    expect(t10).toBeGreaterThan(0.05); // starts gently
    expect(t95).toBeGreaterThan(0.3);
    expect(t95).toBeLessThan(0.6);
  });
});

describe('canter lead change', () => {
  function canter(turnA, turnB, seconds = 3) {
    const m = createMotion();
    const state = { gait: 'canter', speed: 6, turnRate: turnA };
    for (let i = 0; i < 180; i++) stepMotion(m, FRAME, state);
    state.turnRate = turnB;
    const blend = [];
    const leads = [];
    for (let i = 0; i < seconds * 60; i++) {
      stepMotion(m, FRAME, state);
      blend.push(m.leadBlend);
      leads.push(m.lead);
    }
    return { m, blend, leads };
  }

  it('starts on the lead of the turn and keeps it', () => {
    const left = canter(-0.5, -0.5, 1);
    expect(left.m.lead).toBe(1);
    const right = canter(0.5, 0.5, 1);
    expect(right.m.lead).toBe(-1);
  });

  it('changes the lead when the turn goes the other way for a while — gradually, not as a flip', () => {
    const { blend, leads } = canter(-0.5, 0.6);
    expect(leads[0]).toBe(1);
    expect(leads[leads.length - 1]).toBe(-1);
    const first = leads.indexOf(-1);
    expect(first / 60).toBeGreaterThan(0.3); // not at once
    expect(blend[blend.length - 1]).toBe(-1);
    for (let i = 1; i < blend.length; i++) {
      expect(Math.abs(blend[i] - blend[i - 1])).toBeLessThan(0.1);
    }
    // the blend passes through the values in between
    expect(blend.some((b) => b > -0.5 && b < 0.5)).toBe(true);
  });

  it('keeps the lead through a short swerve the other way', () => {
    const m = createMotion();
    const state = { gait: 'canter', speed: 6, turnRate: -0.5 };
    for (let i = 0; i < 180; i++) stepMotion(m, FRAME, state);
    state.turnRate = 0.8;
    for (let i = 0; i < 12; i++) stepMotion(m, FRAME, state); // 0.2 s
    state.turnRate = -0.5;
    for (let i = 0; i < 180; i++) stepMotion(m, FRAME, state);
    expect(m.lead).toBe(1);
  });

  it('the legs follow the new lead: left lead RH → LH+RF → LF, right lead LH → RH+LF → RF', () => {
    const m = createMotion();
    const state = { gait: 'canter', speed: 6, turnRate: -0.5 };
    for (let i = 0; i < 180; i++) stepMotion(m, FRAME, state);
    state.turnRate = 0.6;
    for (let i = 0; i < 4 * 60; i++) stepMotion(m, FRAME, state);
    expect(m.lead).toBe(-1);
    const seq = [];
    for (let i = 0; i < 2 * 60; i++) seq.push(...stepMotion(m, FRAME, state));
    const LF = 0;
    const RF = 1;
    const LH = 2;
    const RH = 3;
    const i = seq.indexOf(LH);
    expect([seq[i + 1], seq[i + 2]].sort()).toEqual([RH, LF].sort());
    expect(seq[i + 3]).toBe(RF);
  });
});

// --- the whole animation: bones, hooves and body of the real horse --------------------------

const LEG_BONES = /^(L|R)(scapula|humerus|forearm|fcannon|fpastern|femur|tibia|hcannon|hpastern)$/;
const PASTERN = ['Lfpastern', 'Rfpastern', 'Lhpastern', 'Rhpastern'];

// Bones that carry no leg may turn this much per frame, leg joints more (the canter folds the
// carpus by 100° in a tenth of a second). The old animation reached 1.0-1.2 rad on leg joints.
// A leg joint also may not change its angular velocity by more than LEG_ACCEL per frame: a joint
// that speeds up or stops dead within a frame is a visible pop even when its step is small (the
// first difference alone let one-frame V-kinks of 0.5-0.8 rad through).
const ROT_LIMIT = { body: 0.15, leg: 0.35 };
const LEG_ACCEL = 0.3; // rad, change of the per-frame rotation from one frame to the next
const ROOT_STEP = 0.08; // m per frame (the take-off rotates the body about the hind feet)
const HOOF_STEP = 0.2; // m per frame, hoof relative to the body
const IK_SLIDE = 0.004; // m per frame, planted hoof relative to the ground (IK error)
const HIND_DRIFT = 0.003; // m, planted hind hoof over one stance (straight rides: 0.1-0.6 mm)
// sequences with turns, the refusal and a lead change: the bend of the spine moves the hip a bit
// (3.2-3.8 mm, 3.4 mm already before the pelvis moved); turning on the spot 8.4 mm
const HIND_DRIFT_BY_SEQUENCE = {
  leadChange: 0.004,
  jumpTrot: 0.004,
  refusalStop: 0.004,
  spot: 0.009,
};
const STANCE_DRIFT = 0.02; // m, planted hoof (x, y, z) from the start to the end of one stance
// What the joint limiter may change (see limiterProbe). Measured: corrections of 0.10-0.15 rad in
// the steady canter and up to 0.22 rad at the start of the canter and in the lead change; a
// swinging hoof deviates by up to 5.5 cm from the unlimited pose (12.6 cm in the run-out).
const LIMITER_CORRECTION = 0.25; // rad, per joint and frame
const PLANTED_CORRECTION = 1e-4; // rad: a planted leg is not limited at all
const HOOF_DEVIATION = 0.065; // m, swinging hoof vs. the unlimited pose
// the run-out measures 12.6 cm; the brake of the refusal that starts in mid-canter 9 cm
const HOOF_DEVIATION_BY_SEQUENCE = { runout: 0.14, refusalStop: 0.1 }; // m

/**
 * Largest per-frame rotation (first difference) and largest change of that rotation from one
 * frame to the next (second difference) of leg joints. Leg bones turn about X only, so the signed
 * rotation.x is the angle.
 */
function createLegTracker() {
  const prev = new Map();
  const worst = { step: { v: 0, w: '' }, accel: { v: 0, w: '' } };
  return {
    worst,
    sample(bone, tag) {
      const x = bone.rotation.x;
      const p = prev.get(bone);
      if (!p) {
        prev.set(bone, { x, d: null });
        return;
      }
      const d = x - p.x;
      if (Math.abs(d) > worst.step.v) worst.step = { v: Math.abs(d), w: `${bone.name} ${tag}` };
      if (p.d !== null && Math.abs(d - p.d) > worst.accel.v) {
        worst.accel = { v: Math.abs(d - p.d), w: `${bone.name} ${tag}` };
      }
      p.x = x;
      p.d = d;
    },
  };
}

function trackHorse(name, { unlimited = false, size = 'horse' } = {}) {
  const { hoof: HOOF_REST, fetlock: FETLOCK_REST } = restPoints(size);
  limiterProbe.passThrough = unlimited;
  limiterProbe.records = [];
  const horse = createHorse({ quality: 'low', rider: false, rng: createRng(3), size });
  const m = created[created.length - 1];
  const bones = [];
  horse.object.traverse((o) => o.isBone && bones.push(o));
  const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
  const prevQ = new Map();
  const worst = { body: { v: 0, w: '' } };
  const legs = createLegTracker();
  const prevHoof = [null, null, null, null];
  const hoof = { step: 0, slide: 0, drift: 0, hindDrift: 0, where: '' };
  const anchor = [null, null, null, null]; // world position where a stance started
  const root = { prev: null, step: 0, where: '' };
  const v = new THREE.Vector3();
  const hoofFrames = []; // per frame and leg: the hoof in the horse frame (null while planted)
  let z = 0;
  runScript(
    SEQUENCES[name],
    (dt, state) => {
      horse.update(dt, state);
      z += (state.speed || 0) * dt;
    },
    (state, step, t) => {
      const tag = `${name}#${step}@${t.toFixed(2)}s`;
      for (const b of bones) {
        if (LEG_BONES.test(b.name)) {
          legs.sample(b, tag);
          continue;
        }
        const q = prevQ.get(b);
        // the eyelids close within three frames (a blink)
        if (q && !b.name.endsWith('lid')) {
          const angle = 2 * Math.acos(Math.min(1, Math.abs(q.dot(b.quaternion))));
          if (angle > worst.body.v) worst.body = { v: angle, w: `${b.name} ${tag}` };
        }
        prevQ.set(b, b.quaternion.clone());
      }
      // planted hooves are only comparable on a straight line (a turn moves them in the horse frame)
      const poseFree =
        m.jumpWeight < 0.01 &&
        m.hopWeight < 0.01 &&
        m.stopWeight < 0.01 &&
        m.runoutWeight < 0.01 &&
        Math.abs(state.turnRate || 0) < 0.3;
      const frameHooves = [];
      hoofFrames.push(frameHooves);
      for (let k = 0; k < 4; k++) {
        v.copy(HOOF_REST[k]).sub(FETLOCK_REST[k]).applyMatrix4(byName[PASTERN[k]].matrixWorld);
        frameHooves.push({ pos: v.clone(), swinging: m.legs[k].y > 0 });
        const planted = m.legs[k].y === 0 && !m.legs[k].squaring && poseFree;
        if (prevHoof[k]) {
          const d = Math.hypot(v.z - prevHoof[k].z, v.y - prevHoof[k].y);
          if (d > hoof.step) hoof.step = d;
          if (planted && prevHoof[k].planted) {
            // 3D: a sideways slide (e.g. from the pelvis roll) must fail as well
            const s = Math.hypot(
              v.x - prevHoof[k].x,
              v.y - prevHoof[k].y,
              v.z + z - prevHoof[k].world,
            );
            const a = anchor[k];
            const drift = Math.hypot(v.x - a.x, v.y - a.y, v.z + z - a.world);
            if (drift > hoof.drift) hoof.drift = drift;
            if (k >= 2 && drift > hoof.hindDrift) hoof.hindDrift = drift;
            if (s > hoof.slide) {
              hoof.slide = s;
              hoof.where = `leg ${k} ${tag}`;
            }
          }
        }
        if (!(planted && prevHoof[k]?.planted)) anchor[k] = { x: v.x, y: v.y, world: v.z + z };
        prevHoof[k] = { x: v.x, z: v.z, y: v.y, world: v.z + z, planted };
      }
      const p = byName.root.position;
      if (root.prev) {
        const d = p.distanceTo(root.prev);
        if (d > root.step) {
          root.step = d;
          root.where = tag;
        }
      }
      root.prev = p.clone();
    },
  );
  horse.dispose();
  limiterProbe.passThrough = false;
  return { worst, legs: legs.worst, hoof, root, hoofFrames, limiter: limiterProbe.records };
}

/**
 * What the joint limiter did in a sequence: its largest correction, the largest correction of a
 * planted leg (the limiter gives a planted leg the larger room, see STANCE_LIMIT_FACTOR) and how
 * far a swinging hoof is from where the unlimited IK pose puts it.
 */
function limiterEffect(name, size = 'horse') {
  const limited = trackHorse(name, { size });
  const unlimited = trackHorse(name, { unlimited: true, size });
  const stanceSpeed = Math.max(...limited.limiter.map((r) => r.maxSpeed));
  const swingSpeed = Math.min(...limited.limiter.map((r) => r.maxSpeed));
  let correction = 0;
  let planted = 0;
  for (const r of limited.limiter) {
    if (r.maxSpeed === stanceSpeed && stanceSpeed > swingSpeed) {
      planted = Math.max(planted, r.correction);
    } else {
      correction = Math.max(correction, r.correction);
    }
  }
  let deviation = 0;
  let where = '';
  limited.hoofFrames.forEach((hooves, i) => {
    hooves.forEach((h, k) => {
      if (!h.swinging) return;
      const d = h.pos.distanceTo(unlimited.hoofFrames[i][k].pos);
      if (d > deviation) {
        deviation = d;
        where = `leg ${k} frame ${i}`;
      }
    });
  });
  return { correction, planted, deviation, where, calls: limited.limiter.length };
}

describe('full animation continuity at 60 fps (bones of the real horse)', () => {
  for (const name of Object.keys(SEQUENCES)) {
    describe.each(SIZES)(`${name} (%s)`, (size) => {
      it(`bones, body and hooves move smoothly, planted hooves stay put`, () => {
        const { worst, legs, hoof, root } = trackHorse(name, { size });
        expect(worst.body.v, `body bone ${worst.body.w}`).toBeLessThanOrEqual(ROT_LIMIT.body);
        expect(legs.step.v, `leg joint ${legs.step.w}`).toBeLessThanOrEqual(ROT_LIMIT.leg);
        expect(legs.accel.v, `leg joint ${legs.accel.w}`).toBeLessThanOrEqual(LEG_ACCEL);
        expect(root.step, `root at ${root.where}`).toBeLessThanOrEqual(ROOT_STEP);
        expect(hoof.step).toBeLessThanOrEqual(HOOF_STEP);
        expect(hoof.slide, `hoof ${hoof.where}`).toBeLessThanOrEqual(IK_SLIDE);
        // over a whole stance (not only per frame): no slow sideways swing either
        expect(hoof.drift, 'drift of a planted hoof over one stance (m)').toBeLessThanOrEqual(
          STANCE_DRIFT,
        );
        // the hind hooves sit under a rolling pelvis: they must not creep sideways either, far below
        // the limit that the turns of the front hooves need (the roll alone made them drift 8 mm)
        expect(hoof.hindDrift, 'drift of a planted hind hoof (m)').toBeLessThanOrEqual(
          HIND_DRIFT_BY_SEQUENCE[name] ?? HIND_DRIFT,
        );
      });

      it(`the joint limiter only smooths small kinks of the IK`, () => {
        const { correction, planted, deviation, where, calls } = limiterEffect(name, size);
        expect(calls).toBeGreaterThan(0);
        expect(correction, 'largest correction of a leg joint (rad)').toBeLessThanOrEqual(
          LIMITER_CORRECTION,
        );
        expect(planted, 'correction of a planted leg (rad)').toBeLessThanOrEqual(
          PLANTED_CORRECTION,
        );
        const limit = HOOF_DEVIATION_BY_SEQUENCE[name] ?? HOOF_DEVIATION;
        expect(deviation, `swinging hoof vs. unlimited pose at ${where}`).toBeLessThanOrEqual(
          limit,
        );
      });
    });
  }

  // The IK of the left foreleg gets a pop of 1 rad at one frame of the jump sequence (the front legs
  // are solved first, twice per frame). The unlimited second run of limiterEffect is past that call
  // and stays clean. The limiter spreads the pop, so the limits of the leg joints do not see it.
  it('the guards catch a pop of the IK in the swing of a hoof', () => {
    ikPop.at = 2 * 205;
    ikPop.calls = 0;
    try {
      const { correction, deviation } = limiterEffect('jump');
      expect(correction).toBeGreaterThan(LIMITER_CORRECTION);
      expect(deviation).toBeGreaterThan(HOOF_DEVIATION);
    } finally {
      ikPop.at = -1;
    }
  });
});

// --- jumps from every gait, with the real height of the horse and the rider on top ---------------

// The same limits as in the gaits: before the soft reach of the IK, the landing (the hoof target
// comes back into reach and the straight leg bends in one frame) turned the forearm by 0.8-0.9
// rad, and the quick tuck-in of the take-off by 0.5 rad in one frame and then not at all.
const JUMP_LEG_LIMIT = ROT_LIMIT.leg;
const JUMP_RIDER_LIMIT = 0.15; // the rider's joints move calmly through the whole jump
const RIDER_BONES = /^(pelvis|spine|chest|neck|head|(L|R)(upperArm|forearm|hand|thigh|shin|foot))$/;

function jumpFrames(gait, speed, height, total = 1.0) {
  const lead = 120;
  const n = Math.round(total / FRAME);
  const frames = [];
  for (let i = 0; i < lead; i++) frames.push({ gait, speed, y: 0, jump: null });
  for (let i = 0; i < n; i++) {
    const s = i / n;
    let phase = 'takeoff';
    let progress = s / 0.2;
    if (s >= 0.75) {
      phase = 'landing';
      progress = (s - 0.75) / 0.25;
    } else if (s >= 0.2) {
      phase = 'flight';
      progress = (s - 0.2) / 0.55;
    }
    const jump = { phase, progress: Math.min(1, progress) };
    frames.push({ gait, speed, y: height * Math.sin(Math.PI * s), jump });
  }
  for (let i = 0; i < 60; i++) frames.push({ gait, speed, y: 0, jump: null });
  return { frames, from: lead - 1 };
}

describe.each(SIZES)(
  'jumps from every gait: no pop in the take-off or the landing (%s)',
  (size) => {
    const cases = [
      ['walk', 1.2, 1.2],
      ['trot', 3.5, 0.6],
      ['trot', 4.5, 1.2],
      ['canter', 5.2, 0.6],
      ['canter', 5.2, 1.2],
    ];
    for (const [gait, speed, height] of cases) {
      it(`${gait} at ${speed} m/s over ${height} m: legs and rider stay smooth`, () => {
        const horse = createHorse({ quality: 'low', rng: createRng(3), size });
        const riderObjects = new Set();
        horse.rider.object.traverse((o) => riderObjects.add(o));
        const bones = [];
        horse.object.traverse((o) => o.isBone && bones.push(o));
        const prevQ = new Map();
        const worst = { rider: { v: 0, w: '' } };
        const legs = createLegTracker();
        const { frames, from } = jumpFrames(gait, speed, height);
        frames.forEach((state, i) => {
          horse.update(FRAME, { turnRate: 0, hop: null, refusal: null, ...state });
          for (const b of bones) {
            const isRider = riderObjects.has(b);
            if (!isRider && LEG_BONES.test(b.name)) {
              if (i >= from) legs.sample(b, `frame ${i - from}`);
              continue;
            }
            const q = prevQ.get(b);
            prevQ.set(b, b.quaternion.clone());
            if (!q || i < from || !isRider || !RIDER_BONES.test(b.name)) continue;
            const angle = 2 * Math.acos(Math.min(1, Math.abs(q.dot(b.quaternion))));
            if (angle > worst.rider.v) worst.rider = { v: angle, w: `${b.name} frame ${i - from}` };
          }
        });
        horse.dispose();
        expect(legs.worst.step.v, `leg joint ${legs.worst.step.w}`).toBeLessThanOrEqual(
          JUMP_LEG_LIMIT,
        );
        expect(legs.worst.accel.v, `leg joint ${legs.worst.accel.w}`).toBeLessThanOrEqual(
          LEG_ACCEL,
        );
        expect(worst.rider.v, `rider bone ${worst.rider.w}`).toBeLessThanOrEqual(JUMP_RIDER_LIMIT);
      });
    }
  },
);

// --- clean jumps from close to the pole (rule 23, SRT-018): the deep take-off ---------------------
// The rock back of a clean take-off from a deep spot (poses.js, TAKEOFF_CLEAR) and the hold of the
// forelegs behind the pole must not turn the body, the rider or a leg joint faster than the other
// jumps do. The real sim drives the real horse (rng 0.9999: no knock). Why not a unit test of the
// pose maths: the angular speeds are what the IK, the joint limiter and the rider make of it.
describe.each(SIZES)('clean jumps from close to the pole: no pop in the take-off (%s)', (size) => {
  const CLEAN = () => 0.9999;
  const vertical = { kind: 'vertical', height: 0.7, speed: 5.8 };
  const fast = { kind: 'vertical', height: 0.7, speed: 7.5 };
  const oxer = { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 };
  const crossTrot = { kind: 'cross', height: 0.45, speed: 3.0 };
  const spots = [
    ['0.30 m before the pole', () => 0.3],
    ['the near edge of the zone', (z) => z.near],
    ['a quarter into the zone', (z) => z.near + (z.far - z.near) * 0.25],
  ];
  const rides = [
    ['vertical 0.7 at 5.8 m/s', vertical],
    ['vertical 0.7 at 7.5 m/s', fast],
    ['oxer 0.7/0.7 at 5.8 m/s', oxer],
    ['cross 0.45 at trot', crossTrot],
  ];
  const cases = rides.flatMap(([name, sc]) =>
    spots.map(([spot, dist]) => [`${name}, ${spot}`, sc, dist]),
  );
  it.each(cases)('%s', (_name, scenario, dist) => {
    const r = measureKnocked({ ...scenario, dist, size, rng: CLEAN });
    expect(r.falls, 'a clean jump').toHaveLength(0);
    const w = r.worst;
    expect(w.body.v, `body bone ${w.body.w}`).toBeLessThanOrEqual(ROT_LIMIT.body);
    expect(w.rider.v, `rider bone ${w.rider.w}`).toBeLessThanOrEqual(JUMP_RIDER_LIMIT);
    expect(w.legStep.v, `leg joint ${w.legStep.w}`).toBeLessThanOrEqual(JUMP_LEG_LIMIT);
    expect(w.legAccel.v, `leg joint ${w.legAccel.w}`).toBeLessThanOrEqual(LEG_ACCEL);
  });
});

// --- knocked jumps (rule 23): the real sim drives the real horse, the touching legs go to the pole

describe.each(SIZES)(
  'knocked jumps: no pop in the take-off, the contact, the release or the landing (%s)',
  (size) => {
    const vertical = { kind: 'vertical', height: 0.7, speed: 5.8 };
    const oxer = { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 };
    const crossTrot = { kind: 'cross', height: 0.45, speed: 3.0 };
    const crossCanter = { kind: 'cross', height: 0.45, speed: 5.5 };
    const cases = [
      ['vertical 0.7, last take-off point (front)', vertical, (z) => z.lastPoint, 0],
      ['vertical 0.7, 0.3 m too close (front)', vertical, (z) => z.near - 0.3, 0],
      ['vertical 0.7, 0.1 m too close (front)', vertical, (z) => z.near - 0.1, 0],
      ['vertical 0.7, too far (hind)', vertical, (z) => z.far + 0.3, 0],
      ['vertical 0.7, at the reach (hind)', vertical, (z) => z.reach - 0.05, 0],
      ['vertical 0.7, 15 deg, too close', vertical, (z) => z.near - 0.1, 15],
      ['oxer 0.7/0.7, too close (front)', oxer, (z) => z.near - 0.1, 0],
      ['oxer 0.7/0.7, last take-off point', oxer, (z) => z.lastPoint + 0.1, 0],
      ['oxer 0.7/0.7, too far (hind)', oxer, (z) => z.far + 0.3, 0],
      ['cross 0.45 at trot, too close', crossTrot, (z) => z.near - 0.2, 0],
      ['cross 0.45 at trot, too far', crossTrot, (z) => z.far + 0.3, 0],
      ['cross 0.45 at canter, last take-off point', crossCanter, (z) => z.lastPoint + 0.02, 0],
      ['cross 0.45 at canter, too far', crossCanter, (z) => z.far + 0.3, 0],
    ];
    it.each(cases)('%s', (name, scenario, dist, angle) => {
      const r = measureKnocked({ ...scenario, dist, angle, size });
      expect(r.falls, 'the pole fell').toHaveLength(1);
      const labelled = /\((front|hind)\)$/.exec(name);
      if (labelled) expect(r.falls[0].contact, 'contact named in the label').toBe(labelled[1]);
      const w = r.worst;
      expect(w.body.v, `body bone ${w.body.w}`).toBeLessThanOrEqual(ROT_LIMIT.body);
      expect(w.rider.v, `rider bone ${w.rider.w}`).toBeLessThanOrEqual(JUMP_RIDER_LIMIT);
      expect(w.legStep.v, `leg joint ${w.legStep.w}`).toBeLessThanOrEqual(JUMP_LEG_LIMIT);
      expect(w.legAccel.v, `leg joint ${w.legAccel.w}`).toBeLessThanOrEqual(LEG_ACCEL);
    });
  },
);

// The touching hind hooves stay at the pole while the body flies on; the release must bring them
// back without a whip (the clean jump moves them by up to about 0.18 m per frame relative to the
// horse at the same phase).
describe.each(SIZES)(
  'knocked jumps: the hind hooves come back from the pole without a whip (%s)',
  (size) => {
    const HIND_HOOF_STEP = 0.2;
    const hindCases = [
      ['vertical 0.7 at gallop, too far', { kind: 'vertical', height: 0.7, speed: 5.8 }, 0.3, 0],
      [
        'vertical 0.7 at gallop, at the reach',
        { kind: 'vertical', height: 0.7, speed: 5.8 },
        -1,
        0,
      ],
      ['oxer 0.7/0.7, too far', { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 }, 0.3, 0],
      ['cross 0.45 at trot, too far', { kind: 'cross', height: 0.45, speed: 3.0 }, 0.3, 0],
      ['cross 0.45 at canter, too far', { kind: 'cross', height: 0.45, speed: 5.5 }, 0.3, 0],
      ['cross 0.45 at canter, at the reach', { kind: 'cross', height: 0.45, speed: 5.5 }, -1, 0],
      [
        'vertical 0.7 at gallop, 15 deg, too far',
        { kind: 'vertical', height: 0.7, speed: 5.8 },
        0.3,
        15,
      ],
    ];
    it.each(hindCases)('%s', (_name, scenario, past, angle) => {
      // past >= 0: that far beyond the far edge of the zone; -1: just short of the reach
      const dist = (z) => (past < 0 ? z.reach - 0.05 : z.far + past);
      const r = measureKnocked({ ...scenario, dist, angle, size });
      expect(r.falls, 'the pole fell').toHaveLength(1);
      const w = r.worst.hindHoofStep;
      expect(w.v, `hind hoof ${w.w}`).toBeLessThanOrEqual(HIND_HOOF_STEP);
    });
  },
);

// Fast hind-contact knocks (7-8 m/s, take-off between zone centre and far edge): the hind hooves
// leave the pole towards the pose of the end of the release (poses.js, applyContact), so they do
// not swing back, forward and back again over the landing. The absolute guard below is set
// about 10 % above the worst measured step (0.229 m/frame, horse and pony); the comparison with
// the clean jump is 'the hooves leave the pole like the clean jump' further down.
describe.each(SIZES)(
  'knocked jumps: fast hind contact stays below the measured worst hoof step (%s)',
  (size) => {
    const FAST_HIND_HOOF_STEP = 0.25;
    const fastCases = [
      ['oxer 0.7/0.7 at 8 m/s', { kind: 'oxer', height: 0.7, spread: 0.7, speed: 8 }, 0],
      ['oxer 0.7/0.7 at 7.5 m/s', { kind: 'oxer', height: 0.7, spread: 0.7, speed: 7.5 }, 0],
      ['vertical 0.7 at 8 m/s', { kind: 'vertical', height: 0.7, speed: 8 }, 0],
      ['vertical 0.7 at 7.5 m/s, 20 deg', { kind: 'vertical', height: 0.7, speed: 7.5 }, 20],
    ];
    it.each(fastCases)('%s', (_name, scenario, angle) => {
      const dist = (z) => (z.center + z.far) / 2;
      const r = measureKnocked({ ...scenario, dist, angle, size });
      expect(r.falls, 'the pole fell').toHaveLength(1);
      expect(r.worst.hindHoofStep.v, `hind hoof ${r.worst.hindHoofStep.w}`).toBeLessThanOrEqual(
        FAST_HIND_HOOF_STEP,
      );
      expect(r.worst.legStep.v, `leg joint ${r.worst.legStep.w}`).toBeLessThanOrEqual(
        JUMP_LEG_LIMIT,
      );
      expect(r.worst.legAccel.v, `leg joint ${r.worst.legAccel.w}`).toBeLessThanOrEqual(LEG_ACCEL);
    });
  },
);

// Fore-hoof release after a front contact: the guard keeps the release from getting faster than
// measured; each bound is about 10 % above the worst fore-hoof step (m per frame, relative to the
// horse) in the 20 frames after the fall, measured on the bones of the real model at 60 fps. The
// release towards the clean jump (criterion 7) is 'the hooves leave the pole like the clean jump'.
describe.each(SIZES)(
  'knocked jumps: the fore hooves leave the pole no faster than measured (%s)',
  (size) => {
    const vertical = { kind: 'vertical', height: 0.7, speed: 5.8 };
    const oxer = { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 };
    const crossTrot = { kind: 'cross', height: 0.45, speed: 3.0 };
    const crossCanter = { kind: 'cross', height: 0.45, speed: 5.5 };
    // [name, scenario, take-off distance, measured worst step (m/frame), bound (m/frame)]
    const foreCases = [
      ['vertical 0.7 at 5.8 m/s, last point', vertical, (z) => z.lastPoint, 0.175, 0.193],
      ['vertical 0.7 at 5.8 m/s, 0.3 m too close', vertical, (z) => z.near - 0.3, 0.18, 0.198],
      ['cross 0.45 at trot, last point', crossTrot, (z) => z.lastPoint, 0.328, 0.33],
      [
        'cross 0.45 at canter, last point + 0.02 m',
        crossCanter,
        (z) => z.lastPoint + 0.02,
        0.189,
        0.208,
      ],
      ['oxer 0.7/0.7 at 5.8 m/s, last point', oxer, (z) => z.lastPoint, 0.334, 0.368],
    ];
    it.each(foreCases)(
      '%s: at most the bound (measured step in the table)',
      (_name, scenario, dist, _measured, bound) => {
        const r = measureKnocked({ ...scenario, dist, size });
        expect(r.falls, 'the pole fell').toHaveLength(1);
        expect(r.falls[0].contact, 'front contact').toBe('front');
        const w = r.worst.foreHoofStep;
        expect(w.v, `fore hoof ${w.w}`).toBeLessThanOrEqual(bound);
      },
    );
  },
);

// --- the release of a touch is no faster than the clean jump (rule 24, SRT-018, criteria 5 and 7) ---
// After a knock the touching hooves leave the pole. Measured against the clean jump from the same
// take-off in the same 20 frames after the fall (the hoof step per frame, relative to the horse),
// the release is at most RELEASE_RATIO times as fast: no whip back-forward-back of the hind hooves
// that overlaps the landing, no sweep of the forelegs. Why not a unit test: the step of the hoof is
// what the IK, the joint limiter and the landing make of the pose blend (see poses.test.js for the
// blend itself).
const RELEASE_RATIO = 1.15;
describe.each(SIZES)(
  'knocked jumps: the hooves leave the pole like the clean jump (%s)',
  (size) => {
    const CLEAN = () => 0.9999;
    const kinds = [
      ['vertical 0.7', { kind: 'vertical', height: 0.7 }, [5.8, 7.5, 8]],
      ['oxer 0.7/0.7', { kind: 'oxer', height: 0.7, spread: 0.7 }, [5.8, 7.5, 8]],
      ['cross 0.45', { kind: 'cross', height: 0.45 }, [3, 5.5]],
    ];
    const spots = [
      ['the last point', (z) => z.lastPoint + 0.02],
      ['0.3 m too close', (z) => z.near - 0.3],
      ['the near edge', (z) => z.near],
      ['between centre and far edge', (z) => (z.center + z.far) / 2],
      ['the reach', (z) => z.reach - 0.05],
    ];
    const cases = [];
    for (const [kind, k, speeds] of kinds)
      for (const speed of speeds)
        for (const angle of [0, 20])
          for (const [spot, dist] of spots)
            cases.push([
              `${kind} at ${speed} m/s, ${angle} deg, ${spot}`,
              { ...k, speed },
              dist,
              angle,
            ]);
    // Known open (SRT-018, see the open points of the ticket): a hind contact of the cross at the
    // trot from the reach: the hind hoof moves 1.25-1.5 times as fast as in the clean jump (still
    // far below the absolute guards; the knocked jump lands closer than the clean one). The flip
    // test below turns red when this is solved: remove the names.
    const OPEN = new Set(
      {
        horse: ['cross 0.45 at 3 m/s, 20 deg, the reach'],
        pony: ['cross 0.45 at 3 m/s, 0 deg, the reach', 'cross 0.45 at 3 m/s, 20 deg, the reach'],
      }[size],
    );
    const check = (scenario, dist, angle) => {
      const r = measureKnocked({ ...scenario, dist, angle, size });
      if (r.falls.length === 0) return null; // no knock from this take-off (risk 0 there)
      const group = r.falls[0].contact === 'front' ? 'foreHoofStep' : 'hindHoofStep';
      const clean = measureKnocked({
        ...scenario,
        dist,
        angle,
        size,
        rng: CLEAN,
        hoofFrom: r.falls[0].frame,
      });
      const k = r.worst[group];
      const c = clean.worst[group];
      return { k, c, group, ok: k.v <= RELEASE_RATIO * c.v };
    };
    it.each(cases.filter(([name]) => !OPEN.has(name)))('%s', (_name, scenario, dist, angle) => {
      const res = check(scenario, dist, angle);
      if (!res) return;
      expect(res.k.v, `${res.group} ${res.k.w} (clean ${res.c.v.toFixed(3)})`).toBeLessThanOrEqual(
        RELEASE_RATIO * res.c.v,
      );
    });
    it('the known open cases are still open (turns red when solved: remove them)', () => {
      const solved = cases
        .filter(([name]) => OPEN.has(name))
        .filter(([, scenario, dist, angle]) => check(scenario, dist, angle)?.ok !== false)
        .map(([name]) => name);
      expect(solved).toEqual([]);
    });
  },
);
