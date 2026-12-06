// The pony jumps cleanly over the poles (STA-009, A18/A19): in no frame of a jump that is not
// knocked does a vertex of the bare trunk (without hair, without the legs) lie inside the upper
// poles (rails of the element, not the fixed ground poles), whatever the height, speed and
// take-off point. The legs may cross the poles by less than LEG_INTRUSION (bound accepted for
// STA-009, see the comment at LEG_INTRUSION). In a knocked jump the trunk is never in a pole
// either, and the touching hooves are visibly lower than in the clean jump at the same place.
// The riding horse is not part of this test: it keeps its motion.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { toLocal } from '../../../domain/sim/geometry.js';
import { speedBand } from '../../../domain/sim/jump.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { rideKnocked } from '../../../../tests/support/knock-helper.js';
import { POLE_RADIUS, polesOf } from '../world-layout.js';
import { withoutHair } from './anatomy-metrics.js';
import { bakeSkinnedGeometry } from './calm-geometry.js';

const SHARES = [0, 0.5, 1];
// no knock: the rng draws just under 1
const CLEAN_RNG = () => 0.9999;

const spreadOf = (height) => {
  const { byMaxHeight, tall } = TUNING.course.oxerSpread;
  return byMaxHeight.find((e) => height <= e.maxHeight)?.spread ?? tall;
};

/** The element, speed and zone share of every case of a kind (heights of the courses). */
function casesOf(kind, heights) {
  const out = [];
  for (const height of heights) {
    const spread = kind === 'oxer' ? spreadOf(height) : 0;
    const el = { kind, height, spread };
    const speeds =
      kind === 'cross'
        ? [3.0, 5.5]
        : [speedBand(el, TUNING).min, speedBand(el, TUNING).max].map((v) => +v.toFixed(3));
    for (const speed of speeds)
      for (const share of SHARES) out.push({ kind, height, spread, speed, share });
  }
  return out;
}

const KINDS = {
  cross: casesOf('cross', [0.4, 0.45, 0.5]),
  vertical: casesOf('vertical', [0.6, 0.65, 0.7, 0.75, 0.8, 0.85]),
  oxer: casesOf('oxer', [0.7, 0.75, 0.8, 0.85]),
};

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

const LEG_BONES = /^(L|R)(scapula|humerus|forearm|fcannon|fpastern|femur|tibia|hcannon|hpastern)$/;
// Bound accepted for STA-009 (coordination decision, recorded in the STA-009 ticket, A18): a lower
// leg swings through the pole in the landing or take-off of a close approach, because the hooves
// land 4-16 cm behind the pole (from the simulation). The riding horse does it by up to 4.6 cm
// (measured, STA-009), the pony by 4.7 cm; both stay short of the axis of the pole. SRT-018 moves
// the landing for both sizes and tightens this bound to 1 cm (its first criterion); until then it keeps the pony from getting
// worse.
const LEG_INTRUSION = 0.05;
const PASTERNS = ['Lfpastern', 'Rfpastern', 'Lhpastern', 'Rhpastern'];

/**
 * Rides one jump of the pony. Returns the smallest clearance (m) of a bare body vertex to the upper
 * poles (negative: inside) for the trunk (all bones except the legs) and for the legs, with where it
 * happens, the heights of the four hooves per frame, and the frame and group of the first fall.
 */
function ride(c, rng) {
  const trunk = { worst: Infinity, where: '' };
  const legs = { worst: Infinity, where: '' };
  const hooves = [];
  let fall = null;
  const v = new THREE.Vector3();
  rideKnocked(
    {
      kind: c.kind,
      height: c.height,
      spread: c.spread,
      speed: c.speed,
      size: 'pony',
      rider: false,
      rng,
      dist: (zone) => zone.near + (zone.far - zone.near) * c.share,
    },
    ({ horse, sim, events, frame, el }) => {
      const h = sim.horse;
      if (!fall && events.some((e) => e.type === 'railDown')) {
        fall = { frame, group: h.jump?.contact ?? null };
      }
      horse.object.position.set(h.x, h.y, h.z);
      horse.object.rotation.y = h.heading;
      horse.object.updateMatrixWorld(true);
      hooves[frame] = PASTERNS.map(
        (name) => horse.object.getObjectByName(name).matrixWorld.elements[13],
      );
      // after the fall of a pole its place is not that of the layout any more
      if (!h.jump || fall) return;
      const body = horse.object.getObjectByName('horse-body');
      const g = withoutHair(bakeSkinnedGeometry(body.geometry, body));
      const p = g.attributes.position.array;
      const skin = body.geometry.attributes.skinIndex.array;
      const poles = polesOf(el).filter((q) => q.rail >= 0);
      for (const i of new Set(g.index.array)) {
        v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(body.matrixWorld);
        const l = toLocal(el, v.x, v.z);
        const q = [-l.across, v.y, l.along];
        const bone = body.skeleton.bones[skin[i * 4]].name;
        const into = LEG_BONES.test(bone) ? legs : trunk;
        for (const pole of poles) {
          const d = segDist(q, pole.a, pole.b) - POLE_RADIUS;
          if (d < into.worst) {
            into.worst = d;
            into.where = `${bone}, frame ${frame} ${h.jump.phase} ${(h.jump.progress ?? 0).toFixed(2)} y ${h.y.toFixed(2)}`;
          }
        }
      }
    },
  );
  return { trunk, legs, hooves, fall };
}

const label = (c) => `${c.kind} ${c.height} m at ${c.speed} m/s, zone share ${c.share}`;

describe('the pony clears the poles in a clean jump', () => {
  for (const [kind, cases] of Object.entries(KINDS)) {
    it(`${kind}: the trunk is clear of the upper poles, the legs cross them by less than 5 cm (${cases.length} jumps)`, () => {
      const bad = [];
      for (const c of cases) {
        const r = ride(c, CLEAN_RNG);
        if (r.trunk.worst < 0)
          bad.push(`${label(c)}: trunk ${r.trunk.worst.toFixed(3)} (${r.trunk.where})`);
        if (r.legs.worst < -LEG_INTRUSION) {
          bad.push(`${label(c)}: leg ${r.legs.worst.toFixed(3)} (${r.legs.where})`);
        }
      }
      expect(bad).toEqual([]);
    }, 900000);
  }
});

describe('the pony in a knocked jump', () => {
  // the rng always draws 0: a jump outside the safe core is knocked, one inside it is clean
  const cases = Object.values(KINDS)
    .flat()
    .filter((c) => c.share === 1 || (c.share === 0.5 && c.height >= 0.7));
  it('the trunk is never in a pole before it falls, the touching hooves are lower than in the clean jump', () => {
    const bad = [];
    let knocked = 0;
    for (const c of cases) {
      const k = ride(c, () => 0);
      if (k.trunk.worst < 0)
        bad.push(`${label(c)}: trunk ${k.trunk.worst.toFixed(3)} (${k.trunk.where})`);
      if (!k.fall?.group) continue;
      knocked++;
      const clean = ride(c, CLEAN_RNG);
      const pair = k.fall.group === 'front' ? [0, 1] : [2, 3];
      const low = (r) => Math.min(...pair.map((i) => r.hooves[k.fall.frame][i]));
      // the same approach, so the same frame of the same ride until the contact
      if (low(k) > low(clean) - 0.05) {
        bad.push(`${label(c)}: hoof ${low(k).toFixed(2)} m, clean jump ${low(clean).toFixed(2)} m`);
      }
    }
    expect(knocked).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  }, 900000);
});
