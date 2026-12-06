// The pony in motion (STA-009): the pure motion model with a size profile (no sliding at equal
// speed, cadence and hoof heights follow the profile), the pelvis, the leg joints, the hooves on the
// ground, the hair swing, and the rider on the lower back (seat, reins, legs, hands).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRng } from '../textures.js';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import { createHorse } from './index.js';
import { createMotion, stepMotion } from './motion.js';
import { PROFILES, restPoint } from './profile.js';
import { buildTackGeometry } from './geometry.js';
import { createSkeletonBones } from './skeleton.js';
import { FRAME, SEQUENCES, runScript } from '../../../../tests/support/sequence-helper.js';

const { horse: HORSE, pony: PONY } = PROFILES;
const PASTERNS = ['Lfpastern', 'Rfpastern', 'Lhpastern', 'Rhpastern'];

// --- pure motion model -------------------------------------------------------------------------

describe('motion model with a size profile', () => {
  it('a planted hoof does not slide in any sequence at the same speeds as the horse (<= 1 mm)', () => {
    for (const name of Object.keys(SEQUENCES)) {
      const m = createMotion({ rng: createRng(5), profile: PONY });
      const prev = [null, null, null, null];
      let bodyZ = 0;
      let worst = 0;
      runScript(
        SEQUENCES[name],
        (dt, state) => {
          stepMotion(m, dt, state);
          bodyZ += (state.speed || 0) * dt;
        },
        () => {
          m.legs.forEach((L, k) => {
            const world = bodyZ + L.dz;
            const planted = L.y === 0 && !L.squaring;
            if (prev[k] && planted && prev[k].planted) {
              worst = Math.max(worst, Math.abs(world - prev[k].world));
            }
            prev[k] = { world, planted };
          });
        },
      );
      expect(worst, name).toBeLessThanOrEqual(0.001);
    }
  });

  /** Number of lift-offs of the left foreleg and highest hoof in a steady gait (10 s). */
  function steady(profile, gait, speed) {
    const m = createMotion({ rng: createRng(5), profile });
    let lifts = 0;
    let was = false;
    let peak = 0;
    for (let i = 0; i < 12 * 60; i++) {
      stepMotion(m, FRAME, { gait, speed, turnRate: 0, y: 0 });
      if (i < 120) continue;
      const up = m.legs[0].y > 0;
      if (up && !was) lifts++;
      was = up;
      for (const L of m.legs) peak = Math.max(peak, L.y);
    }
    return { lifts, peak };
  }

  it('the stride frequency follows profile.cadence (a synthetic profile with 1.25)', () => {
    const base = steady(PONY, 'trot', 3.2);
    const quick = steady({ ...PONY, cadence: 1.25 }, 'trot', 3.2);
    expect(quick.lifts / base.lifts).toBeGreaterThan(1.15);
    expect(quick.lifts / base.lifts).toBeLessThan(1.35);
  });

  it('the hoof heights of the gaits follow the length of the legs', () => {
    for (const [gait, speed] of [
      ['walk', 1.6],
      ['trot', 3.2],
      ['canter', 6],
    ]) {
      const h = steady(HORSE, gait, speed).peak;
      const p = steady(PONY, gait, speed).peak;
      expect(p / h, gait).toBeGreaterThan(PONY.legScale * 0.95);
      expect(p / h, gait).toBeLessThan(PONY.legScale * 1.05);
    }
  });

  it('the horse model is the same with and without the horse profile', () => {
    const a = createMotion({ rng: createRng(5) });
    const b = createMotion({ rng: createRng(5), profile: HORSE });
    for (let i = 0; i < 300; i++) {
      const state = {
        gait: i < 150 ? 'trot' : 'canter',
        speed: i < 150 ? 3.2 : 6,
        turnRate: 0,
        y: 0,
      };
      stepMotion(a, FRAME, state);
      stepMotion(b, FRAME, state);
    }
    expect(b.legs.map((l) => [l.dz, l.y, l.flex, l.past])).toEqual(
      a.legs.map((l) => [l.dz, l.y, l.flex, l.past]),
    );
  });
});

// --- the real model ----------------------------------------------------------------------------

function ride(size, state, seconds, onFrame, options = {}) {
  const horse = createHorse({
    quality: 'low',
    rider: false,
    tack: false,
    rng: createRng(3),
    size,
    ...options,
  });
  for (let i = 0; i < seconds * 60; i++) {
    const s = typeof state === 'function' ? state(i) : { turnRate: 0, y: 0, ...state };
    horse.object.position.y = s.y || 0;
    horse.update(FRAME, s);
    onFrame?.(horse, i, s);
  }
  return horse;
}

const widen = (range, v) => {
  range[0] = Math.min(range[0], v);
  range[1] = Math.max(range[1], v);
};
const span = (range) => range[1] - range[0];
const deg = (range) => (span(range) * 180) / Math.PI;

describe('pelvis of the pony (rule 24)', () => {
  function pelvisRange(state, seconds = 4) {
    const r = {
      roll: [Infinity, -Infinity],
      pitch: [Infinity, -Infinity],
      tailY: [Infinity, -Infinity],
    };
    const p = new THREE.Vector3();
    const horse = ride('pony', state, seconds, (h, i) => {
      if (i < 90) return;
      const pelvis = h.object.getObjectByName('spineRear');
      widen(r.roll, pelvis.rotation.z);
      widen(r.pitch, pelvis.rotation.x);
      h.object.updateMatrixWorld(true);
      widen(r.tailY, h.object.getObjectByName('tail1').getWorldPosition(p).y);
    });
    horse.dispose();
    return r;
  }

  it('rolls in the walk by 8-12 degrees peak to peak', () => {
    const roll = deg(pelvisRange({ gait: 'walk', speed: 1.6 }).roll);
    expect(roll).toBeGreaterThan(8);
    expect(roll).toBeLessThan(12);
  });

  it('lifts and lowers the tail root in the trot by a few centimetres', () => {
    const { tailY } = pelvisRange({ gait: 'trot', speed: 3.2 });
    expect(span(tailY)).toBeGreaterThan(0.04);
    expect(span(tailY)).toBeLessThan(0.085);
  });

  it('rocks about the pitch axis in the canter', () => {
    expect(deg(pelvisRange({ gait: 'canter', speed: 6 }).pitch)).toBeGreaterThan(4);
  });

  it('stands still at halt', () => {
    const r = pelvisRange({ gait: 'halt', speed: 0 }, 2);
    expect(deg(r.roll)).toBeLessThan(0.1);
    expect(span(r.tailY)).toBeLessThan(0.005);
  });
});

describe('the pony moves as visibly as the horse', () => {
  /** Range of every leg joint over a gait, summed. */
  function jointRange(size, state) {
    const ranges = new Map();
    const horse = ride(size, state, 4, (h, i) => {
      if (i < 90) return;
      h.object.traverse((o) => {
        if (
          !o.isBone ||
          !/^(L|R)(f|h)?(scapula|humerus|forearm|fcannon|hcannon|femur|tibia|pastern)|^(L|R)(fpastern|hpastern)/.test(
            o.name,
          )
        )
          return;
        if (!ranges.has(o.name)) ranges.set(o.name, [Infinity, -Infinity]);
        widen(ranges.get(o.name), o.rotation.x);
      });
    });
    horse.dispose();
    let sum = 0;
    for (const r of ranges.values()) sum += span(r);
    return sum;
  }

  it.each([
    ['walk', { gait: 'walk', speed: 1.6 }],
    ['trot', { gait: 'trot', speed: 3.2 }],
    ['canter', { gait: 'canter', speed: 6 }],
    ['rein-back', { gait: 'back', speed: -0.8 }],
  ])('the leg joints cover at least 70 %% of the horse range in the %s', (_, state) => {
    const h = jointRange('horse', state);
    const p = jointRange('pony', state);
    expect(h).toBeGreaterThan(0.5);
    expect(p / h).toBeGreaterThanOrEqual(0.7);
  });

  it('a jump rocks the body and lifts it about as much as the horse does (+-10 %)', () => {
    function jumpRange(size) {
      const pitch = [Infinity, -Infinity];
      const lift = [Infinity, -Infinity];
      const total = 60;
      const horse = ride(
        size,
        (i) => {
          if (i < 120) return { gait: 'canter', speed: 5, turnRate: 0, y: 0 };
          const f = i - 120;
          const p = Math.min(1, f / total);
          const y = 0.35 * Math.sin(Math.PI * p);
          const phase = p < 0.2 ? 'takeoff' : p < 0.75 ? 'flight' : 'landing';
          const progress = p < 0.2 ? p / 0.2 : p < 0.75 ? (p - 0.2) / 0.55 : (p - 0.75) / 0.25;
          return { gait: 'canter', speed: 5, turnRate: 0, y, jump: { phase, progress } };
        },
        3,
        (h, i) => {
          if (i < 120 || i > 180) return;
          widen(pitch, h.object.getObjectByName('root').rotation.x);
          widen(
            lift,
            h.object.getObjectByName('spineRear').getWorldPosition(new THREE.Vector3()).y,
          );
        },
      );
      horse.dispose();
      return { pitch: span(pitch), lift: span(lift) };
    }
    const h = jumpRange('horse');
    const p = jumpRange('pony');
    expect(p.pitch / h.pitch).toBeGreaterThan(0.9);
    expect(p.pitch / h.pitch).toBeLessThan(1.1);
    expect(p.lift / h.lift).toBeGreaterThan(0.9);
    expect(p.lift / h.lift).toBeLessThan(1.1);
  });
});

describe('hooves of the pony on the ground', () => {
  /** Heights (m above the ground) of the four hoof soles of a horse (object not lifted). */
  function soles(horse, size) {
    const R = PROFILES[size].rest;
    const legs = [R.front, R.front, R.hind, R.hind];
    horse.object.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    return PASTERNS.map((name, k) => {
      const l = legs[k];
      const sx = k % 2 === 0 ? 1 : -1;
      const bone = horse.object.getObjectByName(name);
      v.set(sx * (l.hoof[0] - l.fetlock[0]), l.hoof[1] - l.fetlock[1], l.hoof[2] - l.fetlock[2]);
      return v.applyMatrix4(bone.matrixWorld).y;
    });
  }

  it('at halt all four hooves stand on the ground (+-1 cm)', () => {
    const horse = ride('pony', { gait: 'halt', speed: 0 }, 2);
    for (const y of soles(horse, 'pony')) expect(Math.abs(y)).toBeLessThan(0.01);
    horse.dispose();
  });

  /** Lowest sole and number of frames in which no hoof stands on the ground (+-1 cm). */
  function groundContact(size, script) {
    const horse = createHorse({
      quality: 'low',
      rider: false,
      tack: false,
      rng: createRng(3),
      size,
    });
    const r = { lowest: Infinity, airborne: 0 };
    runScript(
      script,
      (dt, state) => horse.update(dt, state),
      (state) => {
        const y = soles(horse, size);
        r.lowest = Math.min(r.lowest, ...y);
        // frames without a hoof on the ground in the gaits that always have one on it
        const grounded =
          (['halt', 'back'].includes(state.gait) ||
            (state.gait === 'walk' && state.speed >= 1.55)) &&
          !state.jump;
        if (grounded && !y.some((v) => Math.abs(v) < 0.01)) r.airborne++;
      },
    );
    horse.dispose();
    return r;
  }

  const SCRIPTS = {
    gaitLadder: SEQUENCES.gaitLadder,
    reinBack: [
      { for: 1, gait: 'halt' },
      { for: 4, gait: 'back', speed: -0.8 },
      { for: 1, gait: 'halt' },
    ],
  };

  it.each(Object.keys(SCRIPTS))(
    'in %s no hoof sinks into the ground, and one stands on it as often as on the horse',
    (name) => {
      const h = groundContact('horse', SCRIPTS[name]);
      const p = groundContact('pony', SCRIPTS[name]);
      expect(p.lowest).toBeGreaterThan(-0.01);
      // a few more frames in the speed ramps (shorter strides at the cadence of the horse)
      expect(p.airborne).toBeLessThanOrEqual(h.airborne + 6);
    },
  );

  it('the hooves are on the ground at the start of the take-off and at the end of the landing', () => {
    for (const [phase, progress] of [
      ['takeoff', 0],
      ['landing', 1],
    ]) {
      const horse = createHorse({
        quality: 'low',
        rider: false,
        tack: false,
        rng: createRng(3),
        size: 'pony',
      });
      const run = { gait: 'halt', speed: 0, turnRate: 0, y: 0 };
      for (let i = 0; i < 120; i++) horse.update(FRAME, run);
      // the jump pose has no weight yet at the start of the take-off and none left after the landing
      horse.update(FRAME, { ...run, jump: { phase, progress } });
      for (const y of soles(horse, 'pony')) expect(Math.abs(y), phase).toBeLessThan(0.01);
      horse.dispose();
    }
  });
});

describe('hair of the pony does not reach into the body', () => {
  /** Deepest hair vertex inside the bare body, saddle or rider (m, negative), over 10 s. */
  function hairDepth(size, state) {
    const horse = createHorse({ quality: 'low', rider: true, rng: createRng(6), size });
    let worst = Infinity;
    const tri = new THREE.Triangle();
    const closest = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const p = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < 600; i++) {
      horse.update(FRAME, { turnRate: i > 300 ? 0.4 : 0, y: 0, ...state });
      if (i % 5 !== 4) continue;
      horse.object.updateMatrixWorld(true);
      const baked = (mesh) =>
        bakeSkinnedGeometry(mesh.geometry, mesh).applyMatrix4(mesh.matrixWorld);
      const bodyGeo = baked(horse.object.getObjectByName('horse-body'));
      const mat = bodyGeo.attributes.aMat.array;
      const isHair = (k) => mat[k * 4] > 0.5;
      // triangles of the bare body, the saddle and the rider
      const surfaces = [
        { geo: bodyGeo, keep: (a, b, c) => !isHair(a) && !isHair(b) && !isHair(c) },
        { geo: baked(horse.object.getObjectByName('horse-tack')), keep: () => true },
        { geo: baked(horse.rider.object.getObjectByName('rider-body')), keep: () => true },
      ];
      const pos = bodyGeo.attributes.position;
      for (let h = 0; h < pos.count; h++) {
        if (!isHair(h)) continue;
        p.fromBufferAttribute(pos, h);
        let best = Infinity;
        let depth = 0;
        for (const { geo, keep } of surfaces) {
          const sp = geo.attributes.position;
          const idx = geo.index.array;
          for (let t = 0; t < idx.length; t += 3) {
            if (!keep(idx[t], idx[t + 1], idx[t + 2])) continue;
            tri.a.fromBufferAttribute(sp, idx[t]);
            if (tri.a.distanceToSquared(p) > 0.15 * 0.15) continue;
            tri.b.fromBufferAttribute(sp, idx[t + 1]);
            tri.c.fromBufferAttribute(sp, idx[t + 2]);
            tri.closestPointToPoint(p, closest);
            const d = closest.distanceToSquared(p);
            if (d < best) {
              best = d;
              tri.getNormal(normal);
              depth = v.copy(p).sub(closest).dot(normal) < 0 ? -Math.sqrt(d) : Math.sqrt(d);
            }
          }
        }
        // The sign of the nearest triangle only means 'inside' close to the surface: a hair tip that
        // hangs more than 10 cm from every surface (the tail end next to a hind leg) is outside.
        if (best < 0.1 * 0.1) worst = Math.min(worst, depth);
      }
    }
    horse.dispose();
    return worst;
  }

  it.each([
    ['standing', { gait: 'halt', speed: 0 }],
    ['walking and turning', { gait: 'walk', speed: 1.6 }],
  ])(
    'no hair vertex is deeper in the body, tack or rider than the roots of the horse hair (%s)',
    (_, state) => {
      // The roots of the mane and tail sit in the skin on purpose (the riding horse: 4.8 cm): the
      // pony has to be no deeper than that, plus the thicker hair of the pony.
      const horse = hairDepth('horse', state);
      const pony = hairDepth('pony', state);
      expect(horse).toBeLessThan(0);
      expect(pony).toBeGreaterThan(horse - 0.01);
    },
    300000,
  );
});

describe('hair of the pony swings', () => {
  function swing(size) {
    const horse = createHorse({
      quality: 'low',
      rider: false,
      tack: false,
      rng: createRng(2),
      size,
    });
    const bones = ['mane3', 'tail3', 'forelock'].map((n) => horse.object.getObjectByName(n));
    const state = { gait: 'canter', speed: 6, turnRate: 0, y: 0 };
    for (let i = 0; i < 180; i++) horse.update(FRAME, state);
    const before = bones.map((b) => b.quaternion.clone());
    state.gait = 'halt';
    state.speed = 0;
    const move = [0, 0, 0];
    for (let i = 0; i < 30; i++) {
      horse.update(FRAME, state);
      bones.forEach((b, k) => (move[k] = Math.max(move[k], before[k].angleTo(b.quaternion))));
    }
    horse.dispose();
    return move;
  }

  it('mane, tail and forelock swing at least 70 % as far as the horse hair after a stop', () => {
    const h = swing('horse');
    const p = swing('pony');
    p.forEach((v, k) => expect(v / h[k]).toBeGreaterThanOrEqual(0.7));
  });
});

// --- rider on the pony -------------------------------------------------------------------------

describe('rider on the pony', () => {
  const make = (size) => createHorse({ quality: 'low', rider: true, rng: createRng(4), size });
  const bakedRider = (horse) => {
    horse.object.updateMatrixWorld(true);
    const mesh = horse.rider.object.getObjectByName('rider-body');
    return bakeSkinnedGeometry(mesh.geometry, mesh).applyMatrix4(mesh.matrixWorld);
  };

  it('is the same rider: geometry and rest bones are the same as on the horse', () => {
    const h = make('horse');
    const p = make('pony');
    expect(p.rider.object.getObjectByName('rider-body').geometry.attributes.position.array).toEqual(
      h.rider.object.getObjectByName('rider-body').geometry.attributes.position.array,
    );
    for (const name of Object.keys(h.rider.bones)) {
      expect(p.rider.bones[name].position.toArray(), name).toEqual(
        h.rider.bones[name].position.toArray(),
      );
      expect(p.rider.bones[name].quaternion.toArray(), name).toEqual(
        h.rider.bones[name].quaternion.toArray(),
      );
    }
    h.dispose();
    p.dispose();
  });

  it('sits as much lower as the back is lower, and as deep in the saddle', () => {
    const [hx, hy, hz] = HORSE.seat;
    const [, py, pz] = PONY.seat;
    expect(pz).toBeLessThan(hz + 0.2);
    // the back at the seat: a point of the reference back, placed
    const backHorse = 1.5;
    const backPony = restPoint(PONY, [hx, backHorse, hz])[1];
    expect(hy - py).toBeCloseTo(backHorse - backPony, 2);
    expect(Math.abs(hy - py - (backHorse - backPony))).toBeLessThanOrEqual(0.005);
    // world position of the rider pelvis
    const h = make('horse');
    const p = make('pony');
    h.update(FRAME, { gait: 'halt', speed: 0 });
    p.update(FRAME, { gait: 'halt', speed: 0 });
    h.object.updateMatrixWorld(true);
    p.object.updateMatrixWorld(true);
    const wh = h.rider.bones.pelvis.getWorldPosition(new THREE.Vector3());
    const wp = p.rider.bones.pelvis.getWorldPosition(new THREE.Vector3());
    expect(Math.abs(wh.y - wp.y - (backHorse - backPony))).toBeLessThanOrEqual(0.005 + 0.012);
    h.dispose();
    p.dispose();
  });

  it('sits at the same height over the top of the saddle as on the horse (+-1 cm)', () => {
    const over = (profile) => {
      const geo = buildTackGeometry(createSkeletonBones(profile).index, 'low', profile);
      const pos = geo.attributes.position;
      const [sx, sy, sz] = profile.seat;
      let top = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getX(i) - sx) < 0.06 && Math.abs(pos.getZ(i) - sz) < 0.06) {
          top = Math.max(top, pos.getY(i));
        }
      }
      return sy - top;
    };
    expect(Math.abs(over(PONY) - over(HORSE))).toBeLessThanOrEqual(0.01);
  });

  /** Deepest point of the rider inside the body or tack, along the surface normal. */
  function worstDepth(size, state) {
    const horse = make(size);
    for (let i = 0; i < 150; i++) horse.update(FRAME, { turnRate: 0, y: 0, ...state });
    horse.object.updateMatrixWorld(true);
    const surfaces = ['horse-body', 'horse-tack'].map((name) => {
      const m = horse.object.getObjectByName(name);
      return bakeSkinnedGeometry(m.geometry, m).applyMatrix4(m.matrixWorld);
    });
    const points = [];
    const rider = bakedRider(horse);
    const rp = rider.attributes.position;
    for (let i = 0; i < rp.count; i += 3)
      points.push(new THREE.Vector3().fromBufferAttribute(rp, i));
    const q = new THREE.Vector3();
    const n = new THREE.Vector3();
    let worst = Infinity;
    for (const p of points) {
      let best = Infinity;
      let depth = 0;
      for (const surface of surfaces) {
        const sp = surface.attributes.position;
        const sn = surface.attributes.normal;
        for (let j = 0; j < sp.count; j += 2) {
          q.fromBufferAttribute(sp, j);
          const d = p.distanceToSquared(q);
          if (d < best) {
            best = d;
            n.fromBufferAttribute(sn, j).normalize();
            depth = p.clone().sub(q).dot(n);
          }
        }
      }
      // far from every surface vertex the nearest normal says nothing: that point is outside
      if (best < 0.1 * 0.1) worst = Math.min(worst, depth);
    }
    horse.dispose();
    return worst;
  }

  it.each([
    ['halt', { gait: 'halt', speed: 0 }],
    ['walk', { gait: 'walk', speed: 1.6 }],
    ['trot', { gait: 'trot', speed: 3.2 }],
    ['canter', { gait: 'canter', speed: 6 }],
  ])(
    'hands and legs of the rider sit no deeper in the body or saddle than on the horse (%s)',
    (_, state) => {
      const h = worstDepth('horse', state);
      const p = worstDepth('pony', state);
      expect(p).toBeGreaterThanOrEqual(h - 0.01);
    },
    120000,
  );

  const GAITS_A24 = [
    ['halt', { gait: 'halt', speed: 0 }],
    ['walk', { gait: 'walk', speed: 1.6 }],
    ['trot', { gait: 'trot', speed: 3.2 }],
    ['canter', { gait: 'canter', speed: 6 }],
  ];

  /** The baked bare body (no hair) of a horse in world space: positions and normals. */
  function bareBody(horse) {
    const m = horse.object.getObjectByName('horse-body');
    const geo = bakeSkinnedGeometry(m.geometry, m).applyMatrix4(m.matrixWorld);
    const mat = geo.attributes.aMat.array;
    const keep = [];
    for (let j = 0; j < geo.attributes.position.count; j++) if (mat[j * 4] < 0.5) keep.push(j);
    return { geo, keep };
  }

  /**
   * Leg vertices of the rider (skin weight on the thigh or shin bones): the smallest distance to the
   * bare body, and the deepest one inside it along the surface normal of the nearest body vertex.
   */
  function legContact(size, state) {
    const horse = make(size);
    for (let i = 0; i < 150; i++) horse.update(FRAME, { turnRate: 0, y: 0, ...state });
    horse.object.updateMatrixWorld(true);
    const { geo, keep } = bareBody(horse);
    const rm = horse.rider.object.getObjectByName('rider-body');
    const rider = bakeSkinnedGeometry(rm.geometry, rm).applyMatrix4(rm.matrixWorld);
    const legIds = new Set(
      rm.skeleton.bones
        .map((b, k) => (/(thigh|shin)/i.test(b.name) ? k : -1))
        .filter((k) => k >= 0),
    );
    expect(legIds.size).toBe(4);
    const si = rm.geometry.attributes.skinIndex.array;
    const sw = rm.geometry.attributes.skinWeight.array;
    const rp = rider.attributes.position;
    const bp = geo.attributes.position;
    const bn = geo.attributes.normal;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const n = new THREE.Vector3();
    let gap = Infinity;
    let depth = Infinity;
    let counted = 0;
    for (let i = 0; i < rp.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (legIds.has(si[i * 4 + k])) w += sw[i * 4 + k];
      if (w < 0.5) continue;
      counted++;
      p.fromBufferAttribute(rp, i);
      let best = Infinity;
      let bestJ = -1;
      for (const j of keep) {
        q.fromBufferAttribute(bp, j);
        const d = p.distanceToSquared(q);
        if (d < best) {
          best = d;
          bestJ = j;
        }
      }
      gap = Math.min(gap, Math.sqrt(best));
      if (best < 0.1 * 0.1) {
        q.fromBufferAttribute(bp, bestJ);
        n.fromBufferAttribute(bn, bestJ).normalize();
        depth = Math.min(depth, p.clone().sub(q).dot(n));
      }
    }
    horse.dispose();
    expect(counted).toBeGreaterThan(50);
    return { gap, depth };
  }

  it.each(GAITS_A24)(
    'the legs of the rider lie against the trunk and do not sink into it (%s)',
    (_, state) => {
      const h = legContact('horse', state);
      const p = legContact('pony', state);
      // the narrower trunk of the pony may take the legs at most 2 cm further from the vertices
      expect(p.gap).toBeLessThanOrEqual(h.gap + 0.02);
      expect(p.depth).toBeGreaterThanOrEqual(-0.01);
    },
    120000,
  );

  /** Deepest rein vertex inside the bare body (m, negative), sampled over 2.5 s. */
  function reinDepth(size, state) {
    const horse = make(size);
    let worst = Infinity;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let f = 0; f < 150; f++) {
      horse.update(FRAME, { turnRate: 0, y: 0, ...state });
      if (f % 10 !== 9) continue;
      horse.object.updateMatrixWorld(true);
      const { geo, keep } = bareBody(horse);
      const reins = horse.object.getObjectByName('horse-reins');
      const rp = reins.geometry.attributes.position;
      const bp = geo.attributes.position;
      const bn = geo.attributes.normal;
      for (let i = 0; i < rp.count; i++) {
        p.fromBufferAttribute(rp, i).applyMatrix4(reins.matrixWorld);
        let best = Infinity;
        let depth = 0;
        for (const j of keep) {
          q.fromBufferAttribute(bp, j);
          const d = p.distanceToSquared(q);
          if (d < best) {
            best = d;
            n.fromBufferAttribute(bn, j).normalize();
            depth = p.clone().sub(q).dot(n);
          }
        }
        if (best < 0.1 * 0.1) worst = Math.min(worst, depth);
      }
    }
    horse.dispose();
    return worst;
  }

  it.each(GAITS_A24)(
    'the reins run from the bit to the hands without going through the neck (%s)',
    (_, state) => {
      const h = reinDepth('horse', state);
      const p = reinDepth('pony', state);
      // the deepest point is the bit end in the mouth; the pony must not be deeper than the horse
      expect(p).toBeGreaterThanOrEqual(h - 0.01);
    },
    120000,
  );

  it('in the jump the hands go forward and down to the neck, as far as on the horse (+2 cm)', () => {
    function hand(size) {
      const horse = make(size);
      const seen = { ride: null, release: null, neckGap: Infinity };
      const neck = horse.object.getObjectByName('neck3');
      const p = new THREE.Vector3();
      const q = new THREE.Vector3();
      for (let i = 0; i < 360; i++) {
        let s = { gait: 'canter', speed: 5, turnRate: 0, y: 0 };
        if (i >= 150 && i < 210) {
          const t = (i - 150) / 60;
          const phase = t < 0.2 ? 'takeoff' : t < 0.75 ? 'flight' : 'landing';
          const progress = t < 0.2 ? t / 0.2 : t < 0.75 ? (t - 0.2) / 0.55 : (t - 0.75) / 0.25;
          s = { ...s, y: 0.3 * Math.sin(Math.PI * t), jump: { phase, progress } };
        }
        horse.object.position.y = s.y;
        horse.update(FRAME, s);
        horse.object.updateMatrixWorld(true);
        horse.rider.hands[0].getWorldPosition(p);
        const local = horse.object.worldToLocal(p.clone());
        if (i === 149) seen.ride = local.clone();
        if (i >= 150 && i < 210) {
          neck.getWorldPosition(q);
          seen.neckGap = Math.min(seen.neckGap, p.distanceTo(q));
          if (!seen.release || local.z > seen.release.z) seen.release = local.clone();
        }
      }
      horse.dispose();
      return seen;
    }
    const h = hand('horse');
    const p = hand('pony');
    expect(p.release.z).toBeGreaterThan(p.ride.z);
    expect(p.release.y).toBeLessThan(p.ride.y);
    expect(p.neckGap).toBeLessThanOrEqual(h.neckGap + 0.02);
  }, 60000);
});
