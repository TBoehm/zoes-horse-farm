import { describe, expect, it } from 'vitest';
import {
  JUMP_KEYS,
  LEG_OFFSET,
  POSE_KEYS,
  POSE_SIZE,
  applyContact,
  contactEnvelope,
  hoofPoint,
  jumpParam,
  samplePoses,
} from './poses.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { railLayout, zoneForElement } from '../../../domain/sim/jump.js';
import { toLocal } from '../../../domain/sim/geometry.js';
import {
  DEG,
  drive,
  makeElement,
  makeSim,
  ofType,
  placeBefore,
  pressAt,
} from '../../../../tests/support/sim-utils.js';

describe('jump poses', () => {
  it('Phase + progress → J ∈ [0, 3]', () => {
    expect(jumpParam(null)).toBe(0);
    expect(jumpParam({ phase: 'takeoff', progress: 0.5 })).toBe(0.5);
    expect(jumpParam({ phase: 'flight', progress: 0.25 })).toBe(1.25);
    expect(jumpParam({ phase: 'landing', progress: 1 })).toBe(3);
    expect(jumpParam({ phase: 'landing', progress: 7 })).toBe(3);
  });

  it('hits the key poses at the knots', () => {
    JUMP_KEYS.forEach((k, i) => {
      const p = samplePoses(JUMP_KEYS, i * 0.5);
      for (let j = 0; j < POSE_SIZE; j++) expect(p[j]).toBeCloseTo(k[j], 6);
    });
  });

  it('take-off nose up, flight bascule, landing nose down', () => {
    const pitch = POSE_KEYS.indexOf('pitch');
    const bend = POSE_KEYS.indexOf('bend');
    expect(samplePoses(JUMP_KEYS, 0.9)[pitch]).toBeLessThan(-0.2);
    expect(samplePoses(JUMP_KEYS, 1.5)[bend]).toBeGreaterThan(0.1);
    expect(samplePoses(JUMP_KEYS, 2.0)[pitch]).toBeGreaterThan(0.2);
  });
});

describe('knocked jump poses (rule 23)', () => {
  const C = TUNING.jump.contact;
  const natural = (J) => samplePoses(JUMP_KEYS, J);

  it('envelope is 0 outside the window, 1 at the contact and continuous', () => {
    expect(contactEnvelope(0, 1.5)).toBe(0);
    expect(contactEnvelope(3, 1.5)).toBe(0);
    expect(contactEnvelope(1.5, 1.5)).toBeCloseTo(1, 9);
    let prev = 0;
    for (let J = 0; J <= 3; J += 0.01) {
      const e = contactEnvelope(J, 1.5);
      expect(Math.abs(e - prev)).toBeLessThan(0.1);
      prev = e;
    }
  });

  it('hoofPoint: hooves rest on the ground at the rest offsets', () => {
    const rest = new Array(POSE_SIZE).fill(0);
    expect(hoofPoint(rest, 0).height).toBeCloseTo(0, 6);
    expect(hoofPoint(rest, 0).along).toBeCloseTo(0, 6);
    // the hind hooves stand about 1.3 m behind the origin since the SRT-017 anatomy
    expect(hoofPoint(rest, 2).along).toBeLessThan(-1.2);
    expect(hoofPoint(rest, 2).along).toBeGreaterThan(-1.4);
  });

  it('front contact moves only the forelegs, hind contact only the hind legs', () => {
    for (const [group, J, legs] of [
      ['front', 1.2, [0, 1]],
      ['hind', 2.1, [2, 3]],
    ]) {
      const base = natural(J);
      const out = applyContact(natural(J), { group, J, Jc: J, top: 0.7, y: 0.5, offset: 0 });
      for (let leg = 0; leg < 4; leg++) {
        const o = LEG_OFFSET + leg * 4;
        const same = [0, 1, 2, 3].every((k) => out[o + k] === base[o + k]);
        expect(same).toBe(!legs.includes(leg));
      }
    }
  });

  it('at the contact the hooves are at the pole top and at the contact offset', () => {
    for (const [group, J, offset] of [
      ['front', 1.2, C.frontLead],
      ['hind', 2.1, -C.hindLag],
    ]) {
      const out = applyContact(natural(J), { group, J, Jc: J, top: 0.7, y: 0.5, offset });
      for (const leg of group === 'front' ? [0, 1] : [2, 3]) {
        const h = hoofPoint(out, leg);
        expect(0.5 + h.height).toBeCloseTo(0.7, 1);
        expect(h.along).toBeCloseTo(offset, 2);
      }
    }
  });

  it('does nothing without a contact group or far from the contact', () => {
    const J = 1.2;
    expect(
      applyContact(natural(J), { group: null, J, Jc: J, top: 0.7, y: 0.5, offset: 0 }),
    ).toEqual(natural(J));
    expect(
      applyContact(natural(0.05), {
        group: 'front',
        J: 0.05,
        Jc: 1.5,
        top: 0.7,
        y: 0.5,
        offset: 0,
      }),
    ).toEqual(natural(0.05));
  });

  // The domain says when and where the hooves meet the pole; the view must put the hooves there.
  // Replays knocked jumps of the sim and checks the hooves of the pose at the railDown frame.
  describe('ties the view to the domain: the hooves are at the pole when it falls', () => {
    const cases = [
      ['vertical 0.7, too close 0.3 m', 'vertical', 0.7, 0, 5.8, (z) => z.near - 0.3, 0],
      ['vertical 0.7, too close 0.1 m', 'vertical', 0.7, 0, 5.8, (z) => z.near - 0.1, 0],
      ['vertical 0.7, zone, 20 deg', 'vertical', 0.7, 0, 5.8, (z) => z.center - 0.5, 20],
      ['vertical 0.7, too far 0.3 m', 'vertical', 0.7, 0, 5.8, (z) => z.far + 0.3, 0],
      ['vertical 0.7, far reach', 'vertical', 0.7, 0, 5.8, (z) => z.reach - 0.05, 0],
      ['oxer 0.7 near rail', 'oxer', 0.7, 0.7, 5.8, (z) => z.near - 0.1, 0],
      ['oxer 0.7 far rail', 'oxer', 0.7, 0.7, 5.8, (z) => z.far + 0.3, 0],
      ['cross 0.45 trot', 'cross', 0.45, 0, 3.0, (z) => z.far + 0.3, 0],
    ];
    it.each(cases)('%s', (_name, kind, height, spread, speed, dist, angle) => {
      const el = makeElement(kind, height, { id: 'e', spread });
      const sim = makeSim([el], { rng: () => 0 });
      const z = zoneForElement(el, speed, TUNING);
      const gallop = speed > 4;
      placeBefore(sim, el, 12, { speed, gallop, angle: angle * DEG });
      const press = pressAt(gallop ? { gallop: true } : {}, dist(z));
      let checked = 0;
      drive(sim, press, {
        maxT: 6,
        onStep: (s, events) => {
          for (const e of ofType(events, 'railDown')) {
            const h = s.horse;
            const J = jumpParam(h.jump);
            const pose = applyContact(natural(J), {
              group: h.jump.contact,
              J,
              Jc: jumpParam(h.jump.contactAt),
              top: h.jump.contactTop,
              y: h.y,
              offset: h.jump.contactOffset,
            });
            const legs = h.jump.contact === 'front' ? [0, 1] : [2, 3];
            const rail = railLayout(el).find((r) => r.rail === e.rail).along;
            const front = toLocal(el, h.x, h.z).along;
            for (const leg of legs) {
              const p = hoofPoint(pose, leg);
              // height: hoof at the pole top (within 0.1 m); along: at the pole (within 0.15 m)
              expect(Math.abs(h.y + p.height - height)).toBeLessThan(0.1);
              expect(Math.abs(front + p.along * Math.cos(angle * DEG) - rail)).toBeLessThan(0.15);
            }
            checked++;
          }
        },
      });
      expect(checked).toBe(1);
    });
  });
});
