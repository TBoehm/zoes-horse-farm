import { describe, expect, it } from 'vitest';
import { TUNING } from './tuning.js';
import {
  cleanAhead,
  contactGroup,
  contactMoment,
  contactShare,
  difficultyOf,
  jumpPhase,
  landingDistance,
  nearbyPoles,
  gaitAllows,
  safeAngle,
  selfMinSpeed,
  speedBand,
  takeoffRisk,
  zoneForElement,
  zoneWindow,
} from './jump.js';
import { DEG, makeElement } from '../../../tests/support/sim-utils.js';

const cross = makeElement('cross', 0.45);
const vertical60 = makeElement('vertical', 0.6);
const vertical80 = makeElement('vertical', 0.8);
const oxer70 = makeElement('oxer', 0.7, { spread: 0.6 });
const oxer85 = makeElement('oxer', 0.85, { spread: 0.7 });
const all = [cross, vertical60, vertical80, oxer70, oxer85];

const core = (el, speed) => {
  const zone = zoneForElement(el, speed, TUNING);
  return { gait: 'canter', speed, distance: zone.center, angle: 0 };
};

describe('Takeoff zone, reach, last takeoff point', () => {
  it('reach > far > near > lastPoint > 0.25 m for all kinds and speeds', () => {
    for (const el of all) {
      for (const v of [0, 2.6, 3.2, 4.5, 5.8, 8]) {
        const z = zoneForElement(el, v, TUNING);
        expect(z.reach).toBeGreaterThan(z.far);
        expect(z.far).toBeGreaterThan(z.near);
        expect(z.near).toBeGreaterThan(z.lastPoint);
        expect(z.lastPoint).toBeGreaterThan(0.25);
        expect(z.reach).toBeLessThan(TUNING.approachDistance);
      }
    }
  });

  it('zone center is realistically about 1.3–1.8 m (40–85 cm, working pace)', () => {
    expect(zoneForElement(cross, 3.2, TUNING).center).toBeGreaterThan(1.2);
    for (const el of [vertical60, vertical80, oxer70, oxer85]) {
      const c = zoneForElement(el, 5.8, TUNING).center;
      expect(c).toBeGreaterThanOrEqual(1.3);
      expect(c).toBeLessThanOrEqual(1.85);
    }
  });

  it('an oxer is approached slightly closer than a vertical of the same height', () => {
    const v = makeElement('vertical', 0.85);
    expect(zoneForElement(oxer85, 5.8, TUNING).center).toBeLessThan(
      zoneForElement(v, 5.8, TUNING).center,
    );
  });

  it('reach starts well before the zone', () => {
    const z = zoneForElement(vertical60, 5.8, TUNING);
    expect(z.reach - z.far).toBeGreaterThanOrEqual(0.35 * 5.8 - 1e-9);
  });

  it('time window: generous for a cross, narrower when higher/wider', () => {
    expect(zoneWindow(cross, TUNING)).toBeCloseTo(0.22, 9);
    expect(zoneWindow(vertical80, TUNING)).toBeLessThan(zoneWindow(vertical60, TUNING));
    expect(zoneWindow(oxer85, TUNING)).toBeLessThan(zoneWindow(vertical80, TUNING));
    expect(zoneWindow(oxer85, TUNING)).toBeGreaterThan(0.09);
    expect(zoneWindow(oxer85, TUNING)).toBeLessThan(0.12);
  });

  it('the window narrows only above the tuning height reference', () => {
    const raised = {
      ...TUNING,
      jump: { ...TUNING.jump, window: { ...TUNING.jump.window, heightRef: 0.6 } },
    };
    expect(zoneWindow(vertical60, raised)).toBeCloseTo(TUNING.jump.window.base, 9);
    expect(zoneWindow(vertical80, raised)).toBeGreaterThan(zoneWindow(vertical80, TUNING));
  });

  it('the last takeoff point is capped by the tuning share of the near edge', () => {
    const strict = {
      ...TUNING,
      jump: { ...TUNING.jump, lastPoint: { lead: 0, min: 0.1, maxShareOfNear: 0.5 } },
    };
    const z = zoneForElement(vertical80, 5.8, strict);
    expect(z.lastPoint).toBeCloseTo(z.near * 0.5, 9);
  });

  it('the zone adapts to speed (farther away and deeper at higher speed)', () => {
    const slow = zoneForElement(vertical80, 4.5, TUNING);
    const fast = zoneForElement(vertical80, 7, TUNING);
    expect(fast.far).toBeGreaterThan(slow.far);
    expect(fast.center).toBeGreaterThan(slow.center);
    expect(fast.far - fast.near).toBeGreaterThan(slow.far - slow.near);
  });
});

describe('Jumpability and target ranges', () => {
  it('gait: halt/walk never, trot only crosses, canter everything (rule 16)', () => {
    for (const el of all) {
      expect(gaitAllows(el, 'halt')).toBe(false);
      expect(gaitAllows(el, 'walk')).toBe(false);
      expect(gaitAllows(el, 'canter')).toBe(true);
      expect(gaitAllows(el, 'trot')).toBe(el.kind === 'cross');
    }
  });

  it('target speed range rises with height and spread', () => {
    expect(speedBand(cross, TUNING).min).toBeLessThanOrEqual(2.6);
    expect(speedBand(cross, TUNING).min).toBeLessThan(TUNING.speeds.trotMedium);
    expect(speedBand(vertical60, TUNING).min).toBeGreaterThanOrEqual(4.6);
    expect(speedBand(vertical80, TUNING).min).toBeGreaterThan(speedBand(vertical60, TUNING).min);
    expect(speedBand(oxer85, TUNING).min).toBeGreaterThanOrEqual(5.55);
    for (const el of all) {
      const b = speedBand(el, TUNING);
      expect(b.max).toBeGreaterThan(b.min);
      expect(b.max).toBeLessThanOrEqual(TUNING.speeds.canterMax);
      // medium canter speed is always within the safe core
      expect(TUNING.speeds.canterMedium).toBeGreaterThanOrEqual(b.min);
      expect(TUNING.speeds.canterMedium).toBeLessThanOrEqual(b.max);
    }
  });

  it('self-jump minimum speed is below the target range', () => {
    for (const el of all) expect(selfMinSpeed(el, TUNING)).toBeLessThan(speedBand(el, TUNING).min);
    expect(selfMinSpeed(oxer85, TUNING)).toBeGreaterThan(TUNING.speeds.canterMin);
  });

  it('angle tolerance 14–16°, narrower for heavy obstacles', () => {
    expect(safeAngle(cross, TUNING) / DEG).toBeLessThanOrEqual(16);
    expect(safeAngle(oxer85, TUNING) / DEG).toBeGreaterThanOrEqual(14);
    expect(safeAngle(oxer85, TUNING)).toBeLessThan(safeAngle(cross, TUNING));
    expect(difficultyOf(oxer85, TUNING)).toBeGreaterThan(difficultyOf(cross, TUNING));
  });
});

describe('Knockdown risk (rules 15, 18, 19, 20)', () => {
  it('safe core: exactly 0 across the whole zone, target range and angle tolerance', () => {
    for (const el of all) {
      const band = speedBand(el, TUNING);
      for (const v of [band.min, (band.min + band.max) / 2, band.max]) {
        const z = zoneForElement(el, v, TUNING);
        for (const d of [z.near, z.center, z.far]) {
          for (const a of [0, safeAngle(el, TUNING)]) {
            const gait = v <= TUNING.speeds.trotMax && el.kind === 'cross' ? 'trot' : 'canter';
            expect(takeoffRisk(el, { gait, speed: v, distance: d, angle: a }, TUNING)).toBe(0);
          }
        }
      }
    }
  });

  it('rises monotonically with the speed deviation', () => {
    const band = speedBand(vertical60, TUNING);
    let prev = 0;
    for (const dv of [0.2, 0.5, 1.0]) {
      const s = { ...core(vertical60, band.max + dv), speed: band.max + dv };
      s.distance = zoneForElement(vertical60, s.speed, TUNING).center;
      const r = takeoffRisk(vertical60, s, TUNING);
      expect(r).toBeGreaterThan(prev);
      prev = r;
    }
  });

  it('rises monotonically with the distance deviation (too early and too close)', () => {
    const z = zoneForElement(vertical60, 5.8, TUNING);
    let prevEarly = 0;
    for (const dd of [0.2, 0.6, 1.2]) {
      const r = takeoffRisk(vertical60, { ...core(vertical60, 5.8), distance: z.far + dd }, TUNING);
      expect(r).toBeGreaterThan(prevEarly);
      prevEarly = r;
    }
    const tooClose = takeoffRisk(
      vertical60,
      { ...core(vertical60, 5.8), distance: z.lastPoint },
      TUNING,
    );
    expect(tooClose).toBeGreaterThan(0);
  });

  it('rises monotonically with the angle beyond the tolerance', () => {
    let prev = 0;
    for (const a of [18, 24, 30]) {
      const r = takeoffRisk(vertical60, { ...core(vertical60, 5.8), angle: a * DEG }, TUNING);
      expect(r).toBeGreaterThan(prev);
      prev = r;
    }
  });

  it('85 cm oxer is riskier than a cross at the same deviation', () => {
    const v = 6.5;
    const cases = [
      (el) => ({ distance: zoneForElement(el, v, TUNING).far + 0.5, angle: 0, speed: v }),
      (el) => ({ distance: zoneForElement(el, v, TUNING).center, angle: 20 * DEG, speed: v }),
      (el) => ({
        distance: zoneForElement(el, speedBand(el, TUNING).max + 0.4, TUNING).center,
        angle: 0,
        speed: speedBand(el, TUNING).max + 0.4,
      }),
    ];
    for (const mk of cases) {
      const rc = takeoffRisk(cross, { gait: 'canter', ...mk(cross) }, TUNING);
      const ro = takeoffRisk(oxer85, { gait: 'canter', ...mk(oxer85) }, TUNING);
      expect(rc).toBeGreaterThan(0);
      expect(ro).toBeGreaterThan(rc);
    }
  });

  it('a self jump always carries clearly increased risk', () => {
    for (const el of all) {
      const s = core(el, speedBand(el, TUNING).min + 0.3);
      const self = takeoffRisk(el, { ...s, self: true }, TUNING);
      expect(self).toBeGreaterThanOrEqual(0.2);
    }
  });

  it('self jump stays riskier than the same takeoff with Space', () => {
    for (const el of all) {
      const s = core(el, speedBand(el, TUNING).min + 0.3);
      const withSpace = takeoffRisk(el, s, TUNING);
      const self = takeoffRisk(el, { ...s, self: true }, TUNING);
      expect(self).toBeGreaterThan(withSpace + 0.1);
    }
  });

  it('decent approach (speed in range, <= 0.3 m off the zone, <= 15 deg): <= 8 % at cross/vertical <= 0.7 m', () => {
    const kinds = ['cross', 'vertical'];
    for (const kind of kinds) {
      for (const height of [0.3, 0.4, 0.5, 0.6, 0.7]) {
        const el = { id: 'x', kind, height, spread: 0 };
        const band = speedBand(el, TUNING);
        for (const v of [band.min, (band.min + band.max) / 2, band.max]) {
          const z = zoneForElement(el, v, TUNING);
          for (const d of [z.far + 0.3, z.near - 0.3, z.center]) {
            for (const a of [0, 8, 15]) {
              const r = takeoffRisk(
                el,
                { gait: 'canter', speed: v, distance: d, angle: a * DEG },
                TUNING,
              );
              expect(r).toBeLessThanOrEqual(0.08);
            }
          }
        }
      }
    }
  });

  it('is capped', () => {
    const r = takeoffRisk(
      oxer85,
      { gait: 'canter', speed: 4.5, distance: 6, angle: 29 * DEG, self: true },
      TUNING,
    );
    expect(r).toBeLessThanOrEqual(TUNING.jump.risk.max);
    expect(r).toBeGreaterThan(0.8);
  });
});

describe('Contact moment of a knockdown (rule 23)', () => {
  const C = TUNING.jump.contact;
  const span = { u0: -1, uEnd: 2 };

  it('the fore hooves lead the reference point, the hind hooves trail it by about a metre', () => {
    expect(C.frontLead).toBeGreaterThan(0);
    expect(C.frontLead).toBeLessThan(0.4);
    expect(C.hindLag).toBeGreaterThan(0.7);
    expect(C.hindLag).toBeLessThan(TUNING.horse.rearLength);
  });

  it('front contact: the share where the fore hooves reach the pole', () => {
    const s = contactShare('front', { ...span, railU: 0 }, TUNING);
    // the reference point has to be frontLead short of the pole
    expect(s).toBeCloseTo((0 - C.frontLead - span.u0) / (span.uEnd - span.u0), 6);
  });

  it('hind contact: the share where the hind hooves reach the pole, later than the front', () => {
    const f = contactShare('front', { ...span, railU: 0 }, TUNING);
    const h = contactShare('hind', { ...span, railU: 0 }, TUNING);
    expect(h).toBeCloseTo((0 + C.hindLag - span.u0) / (span.uEnd - span.u0), 6);
    expect(h - f).toBeCloseTo((C.hindLag + C.frontLead) / (span.uEnd - span.u0), 6);
  });

  it('contactMoment: a contact in the first instants of the jump waits for the legs to reach it', () => {
    // a long jump of 1.2 s: the raw front contact comes at a share of about 0.065
    const early = { ...span, railU: 0, u0: -0.3, uEnd: 2, duration: 1.2 };
    const raw = contactShare('front', early, TUNING);
    expect(raw * early.duration).toBeLessThan(C.minDelay);
    const m = contactMoment('front', early, TUNING);
    expect(m.share * early.duration).toBeCloseTo(C.minDelay, 6);
    // the hooves are at the pole when it falls: the chest is past the pole, the offset is behind it
    const chest = early.u0 + m.share * (early.uEnd - early.u0);
    expect(chest + m.offset).toBeCloseTo(0, 6);
    expect(m.offset).toBeLessThan(C.frontLead);
  });

  it('contactMoment: the hooves trail the chest by maxTrail at most, the pole falls earlier then', () => {
    // fast and short: the legs would have to wait 0.15 s, the chest would be 0.58 m past the pole
    const fast = { railU: 0, u0: -0.3, uEnd: 5, duration: 0.9 };
    const wait = C.minDelay / fast.duration;
    const m = contactMoment('front', fast, TUNING);
    expect(m.share).toBeLessThan(wait);
    expect(m.offset).toBeCloseTo(-C.maxTrail, 6);
    const chest = fast.u0 + m.share * (fast.uEnd - fast.u0);
    expect(chest + m.offset).toBeCloseTo(0, 6);
  });

  it('contactMoment: an angled approach counts the hoof offsets along the jump by cos(angle)', () => {
    const angle = 28 * DEG;
    const k = Math.cos(angle);
    const hind = { ...span, railU: 0, duration: 1.2, angle };
    const s = contactShare('hind', hind, TUNING);
    expect(s).toBeCloseTo((C.hindLag * k - span.u0) / (span.uEnd - span.u0), 6);
    const early = { railU: 0, u0: -0.3, uEnd: 5, duration: 0.9, angle };
    const m = contactMoment('front', early, TUNING);
    const chest = early.u0 + m.share * (early.uEnd - early.u0);
    // the offset is in body units: along the jump it is shorter by cos(angle)
    expect(chest + m.offset * k).toBeCloseTo(0, 6);
    expect(m.offset).toBeCloseTo(-C.maxTrail, 6);
  });

  it('contactMoment: a later contact keeps its share and the fixed hoof offset', () => {
    const late = { ...span, railU: 0, duration: 1.2 };
    for (const group of ['front', 'hind']) {
      const m = contactMoment(group, late, TUNING);
      expect(m.share).toBeCloseTo(contactShare(group, late, TUNING), 9);
      expect(m.offset).toBe(group === 'front' ? C.frontLead : -C.hindLag);
    }
  });

  it('stays inside the jump (0..1), also for poles at the very start or beyond the landing', () => {
    expect(contactShare('front', { ...span, railU: -5 }, TUNING)).toBe(0);
    expect(contactShare('hind', { ...span, railU: 5 }, TUNING)).toBe(1);
  });

  it('jumpPhase maps the share onto takeoff, flight and landing', () => {
    const f = TUNING.jump.flight;
    expect(jumpPhase(0, f)).toEqual({ phase: 'takeoff', progress: 0 });
    expect(jumpPhase(f.takeoffShare / 2, f).phase).toBe('takeoff');
    expect(jumpPhase(0.5, f).phase).toBe('flight');
    const l = jumpPhase(1 - f.landingShare / 2, f);
    expect(l.phase).toBe('landing');
    expect(l.progress).toBeCloseTo(0.5, 6);
  });
});

describe('Contact group of a knockdown (rule 23)', () => {
  it('too close: forelegs, too far: hind legs, deterministic', () => {
    const z = zoneForElement(vertical60, 5.8, TUNING);
    expect(contactGroup(z.near - 0.2, z)).toBe('front');
    expect(contactGroup(z.center, z)).toBe('front');
    expect(contactGroup(z.center + 0.01, z)).toBe('hind');
    expect(contactGroup(z.far + 0.5, z)).toBe('hind');
  });

  it('a knocked jump flies lower than a clean one but above the pole', () => {
    const f = TUNING.jump.flight;
    expect(f.knockClearance).toBeGreaterThan(0);
    expect(f.knockClearance).toBeLessThan(f.clearance / 2);
  });
});

describe('Poles near the horse (rule 23, SRT-018)', () => {
  const up = () => true;
  const at = (x, z, heading = 0) => ({ x, z, heading });
  // element at the origin, axis n = +z for rot 0 (see geometry.js); a horse at z = -3 heading +z
  const oxer = makeElement('oxer', 0.7, { spread: 0.7, id: 'ox' });

  it('lists the poles ahead of a horse that rides towards the element, nearest first', () => {
    const poles = nearbyPoles([oxer], at(0, -3, 0), up, TUNING);
    expect(poles).toHaveLength(2);
    expect(poles[0].along).toBeCloseTo(2.65, 5);
    expect(poles[1].along).toBeCloseTo(3.35, 5);
    expect(poles[0].top).toBeCloseTo(0.7, 5);
  });

  it('the same poles are behind a horse that has passed the element', () => {
    const poles = nearbyPoles([oxer], at(0, 2, 0), up, TUNING);
    expect(poles.map((p) => +p.along.toFixed(2))).toEqual([-2.35, -1.65]);
  });

  it('leaves out poles too far ahead or behind, beside the element, and fallen poles', () => {
    const far = TUNING.jump.clearance;
    expect(nearbyPoles([oxer], at(0, -(far.lookAhead + 1), 0), up, TUNING)).toEqual([]);
    expect(nearbyPoles([oxer], at(0, far.lookBehind + 1, 0), up, TUNING)).toEqual([]);
    expect(nearbyPoles([oxer], at(20, -3, 0), up, TUNING)).toEqual([]);
    const poles = nearbyPoles([oxer], at(0, -3, 0), (id, rail) => rail === 1, TUNING);
    expect(poles).toHaveLength(1);
    expect(poles[0].rail).toBe(1);
  });

  it('counts along the body: an angled approach lengthens the distance by 1 / cos', () => {
    const k = Math.cos(30 * DEG);
    const poles = nearbyPoles([oxer], at(0, -3, 30 * DEG), up, TUNING);
    expect(poles[0].along).toBeCloseTo(2.65 / k, 3);
  });

  it('ignores an element that the horse rides along (almost parallel to the poles)', () => {
    expect(nearbyPoles([oxer], at(-3, 0, Math.PI / 2), up, TUNING)).toEqual([]);
  });
});

describe('Landing distance (rule 23, SRT-018)', () => {
  it('a clean jump lands at least landMin behind the rear pole, a knocked jump at least landMinKnocked', () => {
    const f = TUNING.jump.flight;
    for (const el of all) {
      for (const d of [0.4, 1, 2, 3]) {
        const clean = landingDistance(el, d, TUNING);
        const knocked = landingDistance(el, d, TUNING, true);
        expect(clean).toBeGreaterThanOrEqual(f.landMin);
        expect(knocked).toBeGreaterThanOrEqual(f.landMinKnocked);
        expect(knocked).toBeLessThanOrEqual(clean);
        expect(clean).toBeLessThanOrEqual(f.landMax);
      }
    }
  });

  it('a knocked jump with a standing pole behind the falling one lands as far as a clean jump', () => {
    for (const el of [oxer70, oxer85]) {
      for (const d of [0.4, 1, 2, 3]) {
        expect(landingDistance(el, d, TUNING, true, true)).toBe(landingDistance(el, d, TUNING));
        // the last pole falling (nothing stands behind it) keeps the short landing
        expect(landingDistance(el, d, TUNING, true, false)).toBe(
          landingDistance(el, d, TUNING, true),
        );
      }
    }
  });

  it('the clean landing leaves the hind hooves (1.3 m behind the chest) and the tail behind the pole', () => {
    expect(TUNING.jump.flight.landMin).toBeGreaterThan(1.9 + 0.3);
  });
});

describe('A take-off nearby would still be clean (rule 23, SRT-018)', () => {
  const v = makeElement('vertical', 0.7);
  const speed = 5.8;
  const zone = zoneForElement(v, speed, TUNING);
  const at = (distance) => ({ gait: 'canter', speed, distance, angle: 0 });
  const look = TUNING.jump.stride.lookahead;

  it('a roll of 0 (the most knock-prone) is clean inside the zone and below it only until the risk starts', () => {
    expect(cleanAhead(v, at(zone.center), 0, TUNING)).toBe(true);
    expect(cleanAhead(v, at(zone.near + look * speed + 0.01), 0, TUNING)).toBe(true);
    expect(cleanAhead(v, at(zone.near - 0.1), 0, TUNING)).toBe(false);
    expect(cleanAhead(v, at(zone.lastPoint), 0, TUNING)).toBe(false);
  });

  it('a roll just below 1 is always clean (the risk never reaches it)', () => {
    for (const d of [zone.far, zone.center, zone.near, zone.lastPoint]) {
      expect(cleanAhead(v, at(d), 0.9999, TUNING)).toBe(true);
    }
  });

  it('is monotonic in the roll: a higher roll stays clean at least as far down', () => {
    for (let d = zone.lastPoint; d <= zone.far; d += 0.05) {
      let was = false;
      for (let u = 0; u <= 1; u += 0.02) {
        const clean = cleanAhead(v, at(d), u, TUNING);
        expect(clean || !was).toBe(true);
        was = clean;
      }
    }
  });

  it('looks a few frames ahead but never past the last take-off point', () => {
    const risk = (d) => takeoffRisk(v, { ...at(d), self: false }, TUNING);
    const u = takeoffRisk(v, { ...at(zone.lastPoint), self: true }, TUNING) + 1e-6; // clean even as a self-jump
    expect(cleanAhead(v, at(zone.lastPoint), u, TUNING)).toBe(true);
    expect(cleanAhead(v, at(zone.lastPoint - 1), u, TUNING)).toBe(true);
    const u2 = risk(zone.near - 0.2); // knocked once the horse is 0.2 m below the near edge
    expect(cleanAhead(v, at(zone.near - 0.2 + look * speed + 0.02), u2, TUNING)).toBe(true);
    expect(cleanAhead(v, at(zone.near - 0.2 + look * speed - 0.02), u2 - 1e-9, TUNING)).toBe(false);
  });

  it('at the last take-off point the jump that is not asked for (self-jump) counts: its risk is higher', () => {
    const risk = (self) => takeoffRisk(v, { ...at(zone.lastPoint), self }, TUNING);
    expect(risk(true)).toBeGreaterThan(risk(false));
    // a roll between the two risks: a Space take-off would be clean, the self-jump is knocked
    const u = (risk(true) + risk(false)) / 2;
    expect(cleanAhead(v, at(zone.lastPoint), u, TUNING)).toBe(false);
    // away from the last point (not clamped) the Space risk is the one that counts
    const d = zone.near + 1;
    expect(cleanAhead(v, at(d), 0.0001, TUNING)).toBe(true);
  });
});

describe('Target speed range scale (R47)', () => {
  const scaled = (scale) => ({
    ...TUNING,
    jump: { ...TUNING.jump, speedBand: { ...TUNING.jump.speedBand, scale } },
  });

  it('a missing or 1 scale leaves the range and the self-jump minimum as they are', () => {
    const { scale: _scale, ...without } = TUNING.jump.speedBand;
    const bare = { ...TUNING, jump: { ...TUNING.jump, speedBand: without } };
    for (const el of all) {
      expect(speedBand(el, bare)).toEqual(speedBand(el, TUNING));
      expect(speedBand(el, scaled(1))).toEqual(speedBand(el, TUNING));
      expect(selfMinSpeed(el, bare)).toBe(selfMinSpeed(el, TUNING));
    }
  });

  it('scales lower limit, upper limit and self-jump minimum of every element', () => {
    const t = scaled(1.1);
    for (const el of all) {
      const plain = speedBand(el, TUNING);
      expect(speedBand(el, t).min).toBeCloseTo(1.1 * plain.min, 9);
      expect(selfMinSpeed(el, t)).toBeCloseTo(1.1 * selfMinSpeed(el, TUNING), 9);
    }
  });

  it('the upper limit stays capped by canterMax', () => {
    const t = { ...scaled(1.5), speeds: { ...TUNING.speeds, canterMax: 7 } };
    for (const el of [vertical80, oxer85]) expect(speedBand(el, t).max).toBeLessThanOrEqual(7);
  });
});
