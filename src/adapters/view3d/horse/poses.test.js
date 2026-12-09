import { describe, expect, it } from 'vitest';
import {
  JUMP_KEYS,
  LEG_OFFSET,
  POSE_KEYS,
  POSE_SIZE,
  CONTACT_RELEASE,
  CONTACT_RELEASE_HIND,
  TAKEOFF_CLEAR,
  applyContact,
  applyDeep,
  contactEnvelope,
  contactRelease,
  createContactState,
  deepOf,
  holdBackStep,
  holdWeight,
  hoofPoint,
  jumpParam,
  resetContactState,
  samplePoses,
} from './poses.js';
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

    it.each(['front', 'hind'])(
      'releases a %s contact towards the natural pose of the end of the release, not the moving one',
      (group) => {
        // the jump runs on at a steady J rate (as in the flight); the pole falls at Jc
        const rate = 0.06;
        const Jc = 1.1;
        const state = createContactState();
        const cc = (J) => ({
          group,
          J,
          Jc,
          top: 0.7,
          y: 0.5,
          offset: group === 'front' ? 0.15 : -0.95,
        });
        const legs = group === 'front' ? [0, 1] : [2, 3];
        const dz = (pose, leg) => pose[LEG_OFFSET + leg * 4];
        let J = Jc - 0.3;
        const time = (fallen) => ({ state, dt: frame, fallen });
        while (J < Jc) {
          applyContact(natural(J), cc(J), time(false));
          J += rate;
        }
        const duration = group === 'front' ? CONTACT_RELEASE : CONTACT_RELEASE_HIND;
        const shown = [];
        const free = [];
        for (let i = 0; i <= Math.ceil(duration / frame) + 3; i++) {
          const out = applyContact(natural(J), cc(J), time(true));
          shown.push(legs.map((l) => dz(out, l)));
          free.push(legs.map((l) => dz(natural(J), l)));
          J += rate;
        }
        // after the release the pose is the natural pose again, with no jump at the hand-over
        const last = shown.length - 1;
        for (let k = 0; k < legs.length; k++) {
          expect(Math.abs(shown[last][k] - free[last][k])).toBeLessThan(1e-9);
          const handOver = Math.abs(shown[last - 1][k] - shown[last][k]);
          const naturalStep = Math.max(...free.slice(1).map((f, i) => Math.abs(f[k] - free[i][k])));
          expect(handOver).toBeLessThanOrEqual(1.15 * naturalStep + 0.01);
          // and the hoof never moves faster than the natural pose does over the release
          const worst = Math.max(...shown.slice(1).map((f, i) => Math.abs(f[k] - shown[i][k])));
          expect(worst).toBeLessThanOrEqual(1.15 * naturalStep + 0.01);
        }
      },
    );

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

    it('the pitch goes back slowly while the legs leave the pole (no jump of the hooves at the fall)', () => {
      const state = createContactState();
      let prev = natural(0.8)[0];
      for (let i = 0; i < 30; i++) {
        prev = applyContact(natural(0.8), c(0.8), { state, dt: frame, fallen: false })[0];
      }
      let worst = 0;
      for (let i = 0; i < 6; i++) {
        const out = applyContact(natural(0.8), c(0.8), { state, dt: frame, fallen: true });
        worst = Math.max(worst, Math.abs(out[0] - prev));
        prev = out[0];
      }
      expect(worst).toBeLessThanOrEqual(2 * frame + 1e-9);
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

describe('clean deep take-off (rule 23, SRT-018)', () => {
  const D = TAKEOFF_CLEAR.deep;
  const blank = () => new Array(POSE_SIZE).fill(0);

  it('deepOf is 1 at a gap up to full, 0 from none on, and falls smoothly in between', () => {
    expect(deepOf(0.1)).toBe(1);
    expect(deepOf(D.full)).toBe(1);
    expect(deepOf(D.none)).toBe(0);
    expect(deepOf(3)).toBe(0);
    let last = 1;
    for (let g = D.full; g <= D.none; g += 0.02) {
      const k = deepOf(g);
      expect(k).toBeLessThanOrEqual(last + 1e-12);
      last = k;
    }
    expect(deepOf((D.full + D.none) / 2)).toBeCloseTo(0.5, 6);
  });

  it('applyDeep rocks the body back, pulls the forehooves back and folds the knees at the take-off', () => {
    const out = applyDeep(blank(), 1, 1);
    expect(out[POSE_KEYS.indexOf('pitch')]).toBeCloseTo(-D.pitch, 6); // nose up
    for (const leg of [0, 1]) {
      const o = LEG_OFFSET + leg * 4;
      expect(out[o]).toBeCloseTo(-D.dz, 6);
      expect(out[o + 2]).toBeCloseTo(D.flex, 6);
    }
  });

  it('applyDeep leaves the hind legs and every other key alone', () => {
    const out = applyDeep(blank(), 1, 1);
    for (let i = 0; i < POSE_SIZE; i++) {
      const front = i >= LEG_OFFSET && i < LEG_OFFSET + 8;
      if (i !== 0 && !front) expect(out[i]).toBe(0);
    }
    for (const leg of [2, 3]) {
      for (let k = 0; k < 4; k++) expect(out[LEG_OFFSET + leg * 4 + k]).toBe(0);
    }
  });

  it('applyDeep is 0 at the start of the jump and from the end of its fade-out, and scales with deep', () => {
    expect(applyDeep(blank(), 0, 1)).toEqual(blank());
    expect(applyDeep(blank(), D.off[1], 1)).toEqual(blank());
    expect(applyDeep(blank(), 3, 1)).toEqual(blank());
    expect(applyDeep(blank(), 1, 0)).toEqual(blank());
    const half = applyDeep(blank(), 1, 0.5);
    const full = applyDeep(blank(), 1, 1);
    expect(half[0]).toBeCloseTo(full[0] / 2, 9);
  });

  it('comes in over the first part of the jump and goes out over the last part, without a jump', () => {
    const at = (J) => Math.abs(applyDeep(blank(), J, 1)[0]);
    let last = 0;
    for (let J = 0; J <= D.on[1]; J += 0.01) {
      expect(at(J)).toBeGreaterThanOrEqual(last - 1e-12);
      last = at(J);
    }
    expect(at(D.on[1])).toBeCloseTo(D.pitch, 9);
    last = D.pitch;
    for (let J = D.off[0]; J <= D.off[1]; J += 0.01) {
      expect(at(J)).toBeLessThanOrEqual(last + 1e-12);
      last = at(J);
    }
  });
});

describe('hold of a foreleg behind the standing pole (rule 23, SRT-018)', () => {
  const H = TAKEOFF_CLEAR.hold;

  it('holdWeight is 1 while the leg is below the pole top and 0 above top + margin', () => {
    expect(holdWeight(0.2, 0.7)).toBe(1);
    expect(holdWeight(0.7, 0.7)).toBe(1);
    expect(holdWeight(0.7 + H.above, 0.7)).toBe(0);
    expect(holdWeight(1.5, 0.7)).toBe(0);
    const mid = holdWeight(0.7 + H.above / 2, 0.7);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });

  it('holdBackStep grows only while the front of the leg is closer to the pole than the gap', () => {
    const pole = 1;
    const v = 5;
    const dt = 1 / 60;
    // front far from the pole: nothing to hold, the hold stays at 0
    expect(holdBackStep(0, 0.2, pole, v, dt)).toBe(0);
    // front 0.1 m into the gap: the hold grows by (excess · k)
    const front = pole - H.gap + 0.1 - v * dt;
    expect(holdBackStep(0, front, pole, v, dt)).toBeCloseTo(0.1 * H.k, 6);
    // and it falls again once the leg is behind, never below 0
    expect(holdBackStep(0.05, pole - H.gap - 0.5, pole, v, dt)).toBe(0);
    expect(holdBackStep(0.3, pole - H.gap - 0.1 - v * dt, pole, v, dt)).toBeCloseTo(
      0.3 - 0.1 * H.k,
      6,
    );
  });
});
