// Test helper: drives the real riding sim into the real horse model at a chosen frame rate, so a
// knocked jump (rule 23) is animated exactly as the game does it (test support, not production).
import * as THREE from 'three';
import { createRng } from '../../src/adapters/view3d/textures.js';
import { profileFor } from '../../src/adapters/view3d/horse/profile.js';
import { createHorse } from '../../src/adapters/view3d/horse/index.js';
import { toLocal } from '../../src/domain/sim/geometry.js';
import { railLayout, zoneForElement } from '../../src/domain/sim/jump.js';
import { tuningForSize } from '../../src/domain/sim/size-tuning.js';
import { TUNING } from '../../src/domain/sim/tuning.js';
import { DEG, drive, makeElement, makeSim, placeBefore, pressAt } from './sim-utils.js';

/**
 * Rides one jump that is knocked (the rng always draws 0) and feeds every frame to the horse.
 * `scenario`: { kind, height, spread, speed, gallop, dist (zone => m before the leading edge),
 * angle (deg), dt, quality, rider, size ('horse' | 'pony', default 'horse') }.
 * `onFrame({ horse, sim, events, frame, el })` runs after each frame; `frame` counts from the start
 * of the ride. Returns { el, frames, events }.
 */
export function rideKnocked(scenario, onFrame) {
  const { kind, height, spread = 0, speed, gallop = speed > 4, angle = 0, dt = 1 / 60 } = scenario;
  const el = makeElement(kind, height, { id: 'e', spread });
  const sim = makeSim([el], {
    rng: scenario.rng ?? (() => 0),
    tuning: tuningForSize(scenario.size),
  });
  const zone = zoneForElement(el, speed, TUNING);
  placeBefore(sim, el, 12, { speed, gallop, angle: angle * DEG });
  const horse = createHorse({
    quality: scenario.quality ?? 'low',
    rider: scenario.rider ?? true,
    size: scenario.size,
    rng: createRng(3),
  });
  const press = pressAt(gallop ? { gallop: true } : {}, scenario.dist(zone));
  let frame = 0;
  let airborne = 0;
  const all = [];
  drive(sim, press, {
    maxT: 8,
    dt,
    until: () => airborne > 90 && sim.horse.jump === null,
    onStep: (s, events) => {
      all.push(...events);
      horse.object.position.y = s.horse.y;
      horse.update(dt, s.horse);
      if (s.horse.jump) airborne = Math.max(airborne, 1);
      if (airborne) airborne++;
      onFrame({ horse, sim: s, events, frame, el });
      frame++;
    },
  });
  horse.dispose();
  return { el, frames: frame, events: all };
}

// frames after the fall of the pole over which the hoof step is measured
const HOOF_WINDOW = 20;
const PASTERN = ['Lfpastern', 'Rfpastern', 'Lhpastern', 'Rhpastern'];
/** Rest hoof and fetlock points (per leg: LF, RF, LH, RH) of the model of a size. */
export function restPoints(size) {
  const R = profileFor(size).rest;
  const legs = [R.front, R.front, R.hind, R.hind];
  const point = (name) =>
    legs.map(
      (l, i) => new THREE.Vector3(i % 2 === 0 ? l[name][0] : -l[name][0], l[name][1], l[name][2]),
    );
  return { hoof: point('hoof'), fetlock: point('fetlock') };
}
const LEG_BONE = /^(L|R)(scapula|humerus|forearm|fcannon|fpastern|femur|tibia|hcannon|hpastern)$/;
const BODY_BONE = /^(root|spine|neck|head)/;
const RIDER_BONE = /^(pelvis|spine|chest|neck|head|(L|R)(upperArm|forearm|hand|thigh|shin|foot))$/;

/**
 * Rides a knocked jump (see rideKnocked) and measures what the rules want to see:
 * - worst per-frame rotation (rad) of the body bones (root, spine, neck, head), of the rider bones
 *   and of the leg joints, plus the worst change of a leg joint's per-frame rotation (accel),
 *   all while the jump runs;
 * - at the frame of each railDown event, for each touching hoof: height above the pole top (dy)
 *   and distance along the jump ahead of the pole (dz), both in m, measured on the bones; the
 *   same for every frame within 4 frames of the fall (`window`).
 */
export function measureKnocked(scenario) {
  const angle = (scenario.angle ?? 0) * DEG;
  const { hoof: HOOF_REST, fetlock: FETLOCK_REST } = restPoints(scenario.size);
  const none = { v: 0, w: '' };
  const worst = {
    body: { ...none },
    rider: { ...none },
    legStep: { ...none },
    legAccel: { ...none },
    // largest per-frame move (m) of a hoof relative to the horse (not the world), over the frames
    // from the fall of the pole to HOOF_WINDOW frames later: the release of the touch
    hoofStep: { ...none },
    foreHoofStep: { ...none },
    hindHoofStep: { ...none },
  };
  let fellAt = scenario.hoofFrom ?? -1;
  const prevHoof = [null, null, null, null];
  const falls = [];
  // the touching hooves of every frame of a knocked jump relative to the falling rail
  // ({ frame, hooves: [{ dy, dz }] }), for the look of the touch around the fall (rule 23)
  const trace = [];
  let fallingRail = -1;
  const prevQ = new Map();
  const prevX = new Map();
  const prevD = new Map();
  const hoof = new THREE.Vector3();
  let bones = null;
  let riderSet = null;
  const result = rideKnocked(scenario, ({ horse, sim, events, frame, el }) => {
    if (!bones) {
      bones = [];
      horse.object.traverse((o) => o.isBone && bones.push(o));
      riderSet = new Set();
      horse.rider?.object.traverse((o) => riderSet.add(o));
    }
    horse.object.updateMatrixWorld(true);
    const h = sim.horse;
    if (h.jump) {
      for (const b of bones) {
        const isRider = riderSet.has(b);
        if (!isRider && LEG_BONE.test(b.name)) {
          const x = b.rotation.x;
          if (prevX.has(b)) {
            const d = x - prevX.get(b);
            if (Math.abs(d) > worst.legStep.v)
              worst.legStep = { v: Math.abs(d), w: `${b.name}@${frame}` };
            if (prevD.has(b) && Math.abs(d - prevD.get(b)) > worst.legAccel.v) {
              worst.legAccel = { v: Math.abs(d - prevD.get(b)), w: `${b.name}@${frame}` };
            }
            prevD.set(b, d);
          }
          prevX.set(b, x);
          continue;
        }
        const q = prevQ.get(b);
        prevQ.set(b, b.quaternion.clone());
        if (!q || b.name.endsWith('lid')) continue;
        const a = 2 * Math.acos(Math.min(1, Math.abs(q.dot(b.quaternion))));
        if (isRider) {
          if (RIDER_BONE.test(b.name) && a > worst.rider.v)
            worst.rider = { v: a, w: `${b.name}@${frame}` };
        } else if (BODY_BONE.test(b.name) && a > worst.body.v) {
          worst.body = { v: a, w: `${b.name}@${frame}` };
        }
      }
    }
    if (fellAt < 0 && events.some((e) => e.type === 'railDown')) fellAt = frame;
    if (fellAt >= 0 && frame <= fellAt + HOOF_WINDOW && h.jump) {
      const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
      for (let leg = 0; leg < 4; leg++) {
        hoof
          .copy(HOOF_REST[leg])
          .sub(FETLOCK_REST[leg])
          .applyMatrix4(byName[PASTERN[leg]].matrixWorld);
        horse.object.worldToLocal(hoof);
        const prev = prevHoof[leg];
        if (prev) {
          const d = Math.hypot(hoof.z - prev.z, hoof.y - prev.y);
          if (d > worst.hoofStep.v) worst.hoofStep = { v: d, w: `${PASTERN[leg]}@${frame}` };
          const group = leg >= 2 ? worst.hindHoofStep : worst.foreHoofStep;
          if (d > group.v) {
            const next = { v: d, w: `${PASTERN[leg]}@${frame}` };
            if (leg >= 2) worst.hindHoofStep = next;
            else worst.foreHoofStep = next;
          }
        }
        prevHoof[leg] = { z: hoof.z, y: hoof.y };
      }
    }
    if (h.jump && h.jump.contact) {
      const marked = h.poles.find((p) => p.falls);
      if (marked) fallingRail = marked.rail;
      if (fallingRail >= 0) {
        const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
        const rail = railLayout(el).find((r) => r.rail === fallingRail).along;
        const front = toLocal(el, h.x, h.z).along;
        const legs = h.jump.contact === 'front' ? [0, 1] : [2, 3];
        trace.push({
          frame,
          hooves: legs.map((leg) => {
            hoof
              .copy(HOOF_REST[leg])
              .sub(FETLOCK_REST[leg])
              .applyMatrix4(byName[PASTERN[leg]].matrixWorld);
            return { dy: hoof.y - h.jump.contactTop, dz: front + hoof.z * Math.cos(angle) - rail };
          }),
        });
      }
    }
    for (const e of events) {
      if (e.type !== 'railDown' || !h.jump) continue;
      const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
      const rail = railLayout(el).find((r) => r.rail === e.rail).along;
      const front = toLocal(el, h.x, h.z).along;
      const legs = h.jump.contact === 'front' ? [0, 1] : [2, 3];
      falls.push({
        frame,
        contact: h.jump.contact,
        hooves: legs.map((leg) => {
          hoof
            .copy(HOOF_REST[leg])
            .sub(FETLOCK_REST[leg])
            .applyMatrix4(byName[PASTERN[leg]].matrixWorld);
          // dz runs along the body axis, projected onto the jump (cos). The sideways stance of
          // the hoof (hoof.x) is left out on purpose: on an angled approach the two hooves of a
          // pair sit a further |x| * sin(angle) apart along the jump (about 0.075 m at 28 deg),
          // which the view does not compensate (SRT-016 criterion 2, SRT-018).
          return { dy: hoof.y - h.jump.contactTop, dz: front + hoof.z * Math.cos(angle) - rail };
        }),
      });
    }
  });
  for (const f of falls) f.window = trace.filter((t) => Math.abs(t.frame - f.frame) <= 4);
  return { ...result, worst, falls };
}
