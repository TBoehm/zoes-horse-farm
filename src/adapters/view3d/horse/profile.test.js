// Size profiles (STA-009): the horse is the reference, the pony is derived from it by `place`.
import { describe, expect, it } from 'vitest';
import { REST, SADDLE_SEAT } from './anatomy.js';
import { HORSE_SCALE, scaleOf } from './gaits.js';
import { PROFILES, profileFor, restPoint } from './profile.js';

const pt = (x, y, z) => ({ x, y, z });
const pony = PROFILES.pony;
const place = (p) => pony.place(p, pt(0, 0, 0));

describe('profiles', () => {
  it('the horse is the reference: no place, the old literals', () => {
    const h = PROFILES.horse;
    expect(h.size).toBe('horse');
    expect(h.place).toBe(null);
    expect(h.rest).toEqual(REST);
    expect(h.seat).toEqual([...SADDLE_SEAT]);
    expect(h.legScale).toBe(1);
    expect(h.cadence).toBe(1);
    expect(h.earScale).toBe(1);
    expect(h.jump.hindLift).toBe(0);
    expect(h.hair).toEqual({
      maneThickness: 1,
      maneFall: 0,
      forelockThickness: 1,
      forelockEnd: 0.1,
      tailExtra: [],
      tailRadius: 1,
    });
  });

  it('is frozen deeply', () => {
    expect(Object.isFrozen(PROFILES)).toBe(true);
    for (const p of Object.values(PROFILES)) {
      expect(Object.isFrozen(p)).toBe(true);
      expect(Object.isFrozen(p.rest)).toBe(true);
      expect(Object.isFrozen(p.rest.front)).toBe(true);
      expect(Object.isFrozen(p.hair)).toBe(true);
      expect(Object.isFrozen(p.seat)).toBe(true);
    }
  });

  it('profileFor falls back to the horse for unknown values', () => {
    expect(profileFor('pony')).toBe(PROFILES.pony);
    expect(profileFor('horse')).toBe(PROFILES.horse);
    for (const bad of [undefined, null, 'donkey', 3, {}, '__proto__', 'constructor'])
      expect(profileFor(bad)).toBe(PROFILES.horse);
  });

  it('the pony rest pose is place(REST) and the seat is place(SADDLE_SEAT)', () => {
    const r = pony.rest;
    expect(r.root).toEqual(restPoint(pony, REST.root));
    expect(r.front.hoof[1]).toBe(0);
    expect(r.hind.hoof[1]).toBe(0);
    expect(r.head).toEqual(restPoint(pony, REST.head));
    expect(r.neck).toHaveLength(3);
    expect(r.tail).toHaveLength(5);
    expect(pony.seat).toEqual(restPoint(pony, [0, 1.63, 0.08]));
    // the withers are 1.40 m high
    const dyBody = r.root[1] - REST.root[1];
    expect(dyBody).toBeLessThan(-0.2);
  });

  it('the pony has shorter legs, the cadence of the horse and shorter ears', () => {
    expect(pony.legScale).toBeGreaterThan(0.7);
    expect(pony.legScale).toBeLessThan(0.85);
    // dynamic similarity would ask for 1 / √legScale, the joint limits of rule 24 do not allow it
    expect(pony.cadence).toBe(1);
    expect(pony.earScale).toBeLessThan(1);
  });

  it('the pony hair is thicker, falls further and the tail is longer', () => {
    const h = pony.hair;
    expect(h.maneThickness).toBeCloseTo(1.8, 6);
    expect(h.maneFall).toBeCloseTo(0.35, 6);
    expect(h.forelockThickness).toBeCloseTo(1.5, 6);
    expect(h.forelockEnd).toBeLessThanOrEqual(0.11);
    expect(h.tailExtra.length).toBeGreaterThan(0);
    expect(h.tailExtra[h.tailExtra.length - 1][1]).toBeCloseTo(0.32, 2);
    expect(h.tailRadius).toBeCloseTo(1.25, 6);
  });
});

describe('place (pony)', () => {
  it('keeps the hoof bottom on the ground and is deterministic', () => {
    expect(place(pt(0.16, 0, 0.7)).y).toBe(0);
    expect(place(pt(0.16, 1, 0.7))).toEqual(place(pt(0.16, 1, 0.7)));
  });

  it('writes into `out` and returns it; the input stays untouched', () => {
    const out = pt(9, 9, 9);
    const p = pt(0.2, 1.4, 0.3);
    expect(pony.place(p, out)).toBe(out);
    expect(p).toEqual(pt(0.2, 1.4, 0.3));
    expect(pony.place(p, p)).toBe(p);
  });

  it('is strictly increasing in y for the body and the body above 1.05 is only moved', () => {
    let last = -Infinity;
    for (let y = -0.1; y < 2.0; y += 0.01) {
      const v = place(pt(0.1, y, -0.3)).y;
      expect(v).toBeGreaterThan(last);
      last = v;
    }
    const d1 = place(pt(0.1, 1.2, -0.3)).y - 1.2;
    const d2 = place(pt(0.1, 1.6, -0.3)).y - 1.6;
    expect(d1).toBeCloseTo(d2, 12);
    expect(d1).toBeLessThan(0);
  });

  it('has a positive Jacobian determinant on a 5 cm grid over the bounding sphere', () => {
    const e = 1e-4;
    const f = (x, y, z) => {
      const o = place(pt(x, y, z));
      return [o.x, o.y, o.z];
    };
    let minDet = Infinity;
    for (let x = -0.8; x <= 0.8; x += 0.05)
      for (let y = 0; y <= 2.5; y += 0.05)
        for (let z = -1.3; z <= 2.0; z += 0.05) {
          // inside the bounding sphere (centre (0, 1, -0.7), radius 2.3 in the reference space)
          if (Math.hypot(x, y - 1.0, z) > 2.3) continue;
          const cols = [
            [e, 0, 0],
            [0, e, 0],
            [0, 0, e],
          ].map(([a, b, c]) => {
            const p = f(x + a, y + b, z + c);
            const m = f(x - a, y - b, z - c);
            return p.map((v, i) => (v - m[i]) / (2 * e));
          });
          const [a, b, c] = cols;
          const det =
            a[0] * (b[1] * c[2] - b[2] * c[1]) -
            a[1] * (b[0] * c[2] - b[2] * c[0]) +
            a[2] * (b[0] * c[1] - b[1] * c[0]);
          minDet = Math.min(minDet, det);
        }
    expect(minDet).toBeGreaterThan(0.05);
  });

  it('shrinks the head about the poll (0.8) and leaves the neck alone', () => {
    const g = REST.head;
    const gp = place(pt(...g));
    const muzzle = [0, g[1] - 0.5, g[2] + 0.36];
    const m = place(pt(...muzzle));
    expect(m.z - gp.z).toBeCloseTo(0.8 * 0.36, 6);
    expect(gp.y - m.y).toBeCloseTo(0.8 * 0.5, 6);
    // neck: body map (x 0.95 about the axis, y shifted)
    const n = place(pt(0.1, 1.5, 0.8));
    expect(n.x).toBeCloseTo(0.095, 9);
  });
});

describe('motion scale of a profile', () => {
  it('is the horse scale for the horse and for a missing profile', () => {
    expect(scaleOf(PROFILES.horse)).toBe(HORSE_SCALE);
    expect(scaleOf(undefined)).toBe(HORSE_SCALE);
  });

  it('keeps the cadence of a profile whose legs are as long as the horse legs', () => {
    expect(scaleOf({ legScale: 1, cadence: 1.1 })).toEqual({ len: 1, cadence: 1.1 });
    expect(scaleOf(PROFILES.pony)).toEqual({ len: pony.legScale, cadence: pony.cadence });
  });
});
