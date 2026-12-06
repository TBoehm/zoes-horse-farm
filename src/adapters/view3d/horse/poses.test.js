import { describe, expect, it } from 'vitest';
import {
  JUMP_KEYS,
  LEG_OFFSET,
  POSE_KEYS,
  POSE_SIZE,
  CONTACT_RELEASE,
  CONTACT_RELEASE_HIND,
  applyContact,
  contactEnvelope,
  contactRelease,
  createContactState,
  hoofPoint,
  jumpParam,
  posesFor,
  STOP_POSE,
  resetContactState,
  samplePoses,
} from './poses.js';
import { PROFILES } from './profile.js';
import { TUNING } from '../../../domain/sim/tuning.js';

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

  it('envelope: 0 at the start of the jump, 1 at the contact, 0 after the J-based fall', () => {
    expect(contactEnvelope(0, 1.5)).toBe(0);
    expect(contactEnvelope(3, 1.5)).toBe(0);
    expect(contactEnvelope(1.5, 1.5)).toBeCloseTo(1, 9);
    // a contact in the first instants rises from 0 at J = 0, it does not start in the middle
    expect(contactEnvelope(0, 0.4)).toBe(0);
    expect(contactEnvelope(0.4, 0.4)).toBe(1);
    let prev = 0;
    for (let J = 0; J <= 3; J += 0.01) {
      const e = contactEnvelope(J, 1.5);
      expect(Math.abs(e - prev)).toBeLessThan(0.1);
      prev = e;
    }
  });

  it('envelope: holds the given factor after the contact (the pole is still up, then released)', () => {
    expect(contactEnvelope(1.9, 1.5, 'front', 1)).toBe(1);
    expect(contactEnvelope(2.8, 1.5, 'front', 0.3)).toBe(0.3);
    expect(contactEnvelope(1.0, 1.5, 'front', 0.3)).toBeLessThan(1);
  });

  it('release: 1 right after the fall, 0 after CONTACT_RELEASE seconds, smooth in between', () => {
    expect(contactRelease(0)).toBe(1);
    expect(contactRelease(CONTACT_RELEASE)).toBe(0);
    expect(contactRelease(CONTACT_RELEASE * 2)).toBe(0);
    let prev = 1;
    for (let t = 0; t <= CONTACT_RELEASE; t += 1 / 600) {
      const f = contactRelease(t);
      expect(f).toBeLessThanOrEqual(prev + 1e-9);
      expect(prev - f).toBeLessThan(0.1);
      prev = f;
    }
  });

  it('release: the hind hooves take longer than the fore hooves to come back', () => {
    expect(CONTACT_RELEASE_HIND).toBeGreaterThan(CONTACT_RELEASE);
    expect(contactRelease(CONTACT_RELEASE, CONTACT_RELEASE_HIND)).toBeGreaterThan(0);
    expect(contactRelease(CONTACT_RELEASE_HIND, CONTACT_RELEASE_HIND)).toBe(0);
  });

  it('resetContactState clears the time state', () => {
    const state = createContactState();
    state.sinceFall = 0.05;
    state.pitch = -0.2;
    state.e = 0.5;
    expect(resetContactState(state)).toEqual(createContactState());
  });

  describe('with a time state', () => {
    const frame = 1 / 60;
    const c = (J, w = 1) => ({ group: 'front', J, Jc: 1.2, top: 0.7, y: 0.5, offset: 0.15, w });

    it('holds the pose at the pole until the pole has fallen, then releases it by time', () => {
      const state = createContactState();
      // J long past Jc, but the pole is still up: still fully at the pole
      applyContact(natural(1.9), c(1.9), { state, dt: frame, fallen: false });
      expect(state.e).toBe(1);
      // the pole falls: held for this frame, then released over CONTACT_RELEASE
      const es = [];
      for (let i = 0; i < 12; i++) {
        applyContact(natural(1.9), c(1.9), { state, dt: frame, fallen: true });
        es.push(state.e);
      }
      expect(es[0]).toBe(1);
      expect(es[es.length - 1]).toBe(0);
      expect(es.filter((e) => e > 0 && e < 1).length).toBeGreaterThanOrEqual(
        Math.floor(CONTACT_RELEASE / frame) - 2,
      );
      for (let i = 1; i < es.length; i++) expect(es[i]).toBeLessThanOrEqual(es[i - 1]);
    });

    it('a hind contact is released over the longer hind time', () => {
      const state = createContactState();
      const hind = { ...c(1.9), group: 'hind' };
      applyContact(natural(1.9), hind, { state, dt: frame, fallen: true });
      let t = 0;
      while (t < CONTACT_RELEASE + 2 * frame) {
        applyContact(natural(1.9), hind, { state, dt: frame, fallen: true });
        t += frame;
      }
      expect(state.e).toBeGreaterThan(0.1);
      while (t < CONTACT_RELEASE_HIND + 2 * frame) {
        applyContact(natural(1.9), hind, { state, dt: frame, fallen: true });
        t += frame;
      }
      expect(state.e).toBe(0);
    });

    it('the pitch change from flattening the body is slew-limited per second', () => {
      const state = createContactState();
      const p0 = natural(0.8)[0];
      let prev = p0;
      let worst = 0;
      for (let i = 0; i < 20; i++) {
        const out = applyContact(natural(0.8), c(0.8), { state, dt: frame, fallen: false });
        worst = Math.max(worst, Math.abs(out[0] - prev));
        prev = out[0];
      }
      // without the limit the pitch would go to about 0 in one frame (p0 is about -0.3)
      expect(Math.abs(p0)).toBeGreaterThan(0.2);
      expect(worst).toBeLessThan(0.15);
    });

    it('the hooves are at the pole top and the contact offset at the contact, weight 1 or less', () => {
      for (const w of [1, 0.5]) {
        const state = createContactState();
        const out = applyContact(natural(1.2), c(1.2, w), { state, dt: frame, fallen: false });
        // the pitch limit has not yet let the body get flat: only the pole height is checked
        for (const leg of [0, 1]) {
          const h = hoofPoint(out, leg, undefined, w);
          expect(0.5 + h.height).toBeGreaterThan(0.55);
          expect(0.5 + h.height).toBeLessThan(0.85);
        }
      }
    });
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

  it('with a jump weight below 1 the hooves still get to the pole (pitch and pivot count by w)', () => {
    for (const w of [0.4, 0.7]) {
      const out = applyContact(natural(1.2), {
        group: 'front',
        J: 1.2,
        Jc: 1.2,
        top: 0.7,
        y: 0.5,
        offset: C.frontLead,
        w,
      });
      for (const leg of [0, 1]) {
        const h = hoofPoint(out, leg, undefined, w);
        expect(0.5 + h.height).toBeCloseTo(0.7, 1);
        expect(h.along).toBeCloseTo(C.frontLead, 2);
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
});

describe('posesFor', () => {
  const PIVOT = POSE_KEYS.indexOf('pivot');
  const legDz = (leg) => LEG_OFFSET + leg * 4;
  const legDy = (leg) => LEG_OFFSET + leg * 4 + 1;

  it('gives the horse its module constants themselves', () => {
    const set = posesFor(PROFILES.horse);
    expect(set.jumpKeys).toBe(JUMP_KEYS);
    expect(set.stopPose).toBe(STOP_POSE);
    expect(posesFor()).toBe(set);
  });

  it('scales the pony offsets by body length and leg height, angles stay', () => {
    const horse = posesFor(PROFILES.horse);
    const pony = posesFor(PROFILES.pony);
    const sz = pony.restZ[0] / horse.restZ[0];
    const len = PROFILES.pony.legScale;
    expect(sz).not.toBe(1);
    [...JUMP_KEYS.keys()].forEach((k) => {
      const a = JUMP_KEYS[k];
      const b = pony.jumpKeys[k];
      expect(b[PIVOT]).toBeCloseTo(a[PIVOT] * sz, 12);
      for (let leg = 0; leg < 4; leg++) {
        expect(b[legDz(leg)]).toBeCloseTo(a[legDz(leg)] * sz, 12);
        expect(b[legDy(leg)]).toBeCloseTo(a[legDy(leg)] * len, 12);
        expect(b[legDz(leg) + 2]).toBe(a[legDz(leg) + 2]);
        expect(b[legDz(leg) + 3]).toBe(a[legDz(leg) + 3]);
      }
      POSE_KEYS.forEach((name, i) => {
        if (name !== 'pivot') expect(b[i]).toBe(a[i]);
      });
    });
    expect(pony.stopPose[legDy(0)]).toBeCloseTo(STOP_POSE[legDy(0)] * len, 12);
    expect(pony.stopPose[PIVOT]).toBeCloseTo(STOP_POSE[PIVOT] * sz, 12);
    expect(pony.originZ).toBe(pony.restZ[0]);
    expect(pony.reachMin.front).toBeCloseTo(horse.reachMin.front * len, 12);
    expect(pony.reachMin.hind).toBeCloseTo(horse.reachMin.hind * len, 12);
    expect(posesFor(PROFILES.pony)).toBe(pony);
  });

  it('hindLift raises only the hind hooves of the flight keys 3 to 5', () => {
    const base = posesFor(PROFILES.pony);
    const lifted = posesFor({ ...PROFILES.pony, jump: { hindLift: 0.05 } });
    JUMP_KEYS.forEach((_, k) => {
      for (let leg = 0; leg < 4; leg++) {
        const want = base.jumpKeys[k][legDy(leg)] + (leg >= 2 && k >= 3 && k <= 5 ? 0.05 : 0);
        expect(lifted.jumpKeys[k][legDy(leg)]).toBeCloseTo(want, 12);
      }
    });
  });
});
