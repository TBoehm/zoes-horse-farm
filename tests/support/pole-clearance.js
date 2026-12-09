// Test helper: rides one jump of the real sim with the real horse model and measures how far the
// vertices of the rendered skinned mesh (legs, tail, trunk) are from the standing poles
// (test support, not production code).
import * as THREE from 'three';
import { toLocal } from '../../src/domain/sim/geometry.js';
import { POLE_RADIUS, polesOf } from '../../src/adapters/view3d/world-layout.js';
import { bakeSkinnedGeometry } from '../../src/adapters/view3d/horse/calm-geometry.js';
import { rideKnocked } from './knock-helper.js';

// frames after the end of the jump that are measured too (the poles stand on, the horse canters on)
const AFTER_FRAMES = 30;
const FRONT_BONES = /^(L|R)(scapula|humerus|forearm|fcannon|fpastern)$/;
const HIND_BONES = /^(L|R)(femur|tibia|hcannon|hpastern)$/;
const TAIL_BONES = /^tail\d$/;

/** Group of a bone for the measurement: 'front', 'hind', 'tail' or 'trunk'. */
export function groupOfBone(name) {
  if (FRONT_BONES.test(name)) return 'front';
  if (HIND_BONES.test(name)) return 'hind';
  if (TAIL_BONES.test(name)) return 'tail';
  return 'trunk';
}

function segDist(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = Math.max(
    0,
    Math.min(
      1,
      (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2),
    ),
  );
  return Math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1], ap[2] - t * ab[2]);
}

/**
 * Rides one jump and returns, per group (front, hind, tail, trunk), the smallest clearance (m) of
 * a mesh vertex to a standing pole of the element (negative: inside) over the frames of the jump
 * and 30 after it, and where it happens. Scenario as for rideKnocked; the poles are the upper
 * poles of the element and, with `ground`, its fixed ground pole too. In a jump where a pole falls
 * the frames before the fall count only; with `standing` the whole jump counts, against the poles
 * that stay up (the falling pole itself is the one the hooves touch).
 */
export function measureClearance(scenario) {
  const worst = {};
  for (const g of ['front', 'hind', 'tail', 'trunk']) worst[g] = { v: Infinity, w: '' };
  let fell = false;
  let fallenRail; // the rail that has fallen (it lies on the ground, no leg touches it any more)
  let jumped = false;
  let after = 0;
  let skin = null;
  let names = null;
  const v = new THREE.Vector3();
  rideKnocked(scenario, ({ horse, sim, events, frame, el }) => {
    const down = events.find((e) => e.type === 'railDown');
    if (down) fell = true;
    if (down && scenario.standing) fallenRail = down.rail;
    const h = sim.horse;
    horse.object.position.set(h.x, h.y, h.z);
    horse.object.rotation.y = h.heading;
    horse.object.updateMatrixWorld(true);
    if (h.jump) {
      jumped = true;
      after = 0;
    } else if (jumped) after++;
    if ((!h.jump && (!jumped || after > AFTER_FRAMES)) || (fell && !scenario.standing)) return;
    // the pole that falls, or has fallen
    const skip = scenario.standing
      ? (h.poles?.find((q) => q.falls)?.rail ?? fallenRail)
      : undefined;
    const body = horse.object.getObjectByName('horse-body');
    if (!skin) {
      skin = body.geometry.attributes.skinIndex.array;
      names = body.skeleton.bones.map((b) => groupOfBone(b.name));
    }
    const g = bakeSkinnedGeometry(body.geometry, body);
    const p = g.attributes.position.array;
    const poles = polesOf(el).filter((q) => (scenario.ground || q.rail >= 0) && q.rail !== skip);
    for (let i = 0; i < p.length / 3; i++) {
      v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(body.matrixWorld);
      const l = toLocal(el, v.x, v.z);
      const q = [-l.across, v.y, l.along];
      const into = worst[names[skin[i * 4]]];
      const boneName = body.skeleton.bones[skin[i * 4]].name;
      for (const pole of poles) {
        const d = segDist(q, pole.a, pole.b) - POLE_RADIUS;
        if (d < into.v) {
          into.v = d;
          into.w =
            `${boneName} y ${v.y.toFixed(2)} u ${l.along.toFixed(2)} ` +
            (h.jump
              ? `frame ${frame} ${h.jump.phase} ${(h.jump.progress ?? 0).toFixed(2)}`
              : `frame ${frame} after the jump`);
        }
      }
    }
  });
  return worst;
}
