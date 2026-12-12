import { describe, expect, it } from 'vitest';
import { ARENA, COMBI_DISTANCE, TUNING } from './tuning.js';
import { approachInfo, toLocal, wrapAngle } from './geometry.js';
import { tuningForBoost } from './boost-tuning.js';
import { tuningForSize } from './size-tuning.js';
import { blockExtents, railLayout, speedBand, zoneForElement } from './jump.js';
import { createRidingSim } from './riding-sim.js';
import { createRng } from './rng.js';
import {
  DEG,
  DT,
  brakeToHalt,
  countingRng,
  drive,
  insideBlock,
  makeElement,
  makeSim,
  obstaclesOf,
  ofType,
  placeBefore,
  pressAt,
  turnInPlace,
} from '../../../tests/support/sim-utils.js';

const S = TUNING.speeds;
const TROT = { throttle: 0 };
const CANTER = { gallop: true };

/** Space in the zone center for the current speed. */
const atCenter = (sim, a) =>
  sim.zoneFor(a.elementId, a.dir, sim.horse.speed).far * 0.5 +
  sim.zoneFor(a.elementId, a.dir, sim.horse.speed).near * 0.5;

/** Share of the whole jump (0..1) from the announced phase and progress. */
const jumpShare = (j) => {
  const f = TUNING.jump.flight;
  if (!j) return 1;
  if (j.phase === 'takeoff') return j.progress * f.takeoffShare;
  if (j.phase === 'flight')
    return f.takeoffShare + j.progress * (1 - f.takeoffShare - f.landingShare);
  return 1 - f.landingShare + j.progress * f.landingShare;
};

const untilQuiet = (s) => !s.horse.jump && !s.horse.refusal && s.horse.z > 4;

describe('Contract', () => {
  it('provides horse, rails, approach, zoneFor, rebuild, rebuildAll', () => {
    const v = makeElement('vertical', 0.6, { id: 'v' });
    const o = makeElement('oxer', 0.7, { id: 'o', x: 10 });
    const sim = makeSim([v, o]);
    sim.reset({ x: 0, z: -10, heading: 0 });
    expect(Object.keys(sim.horse).sort()).toEqual(
      [
        'poles',
        'x',
        'z',
        'heading',
        'speed',
        'gait',
        'gallop',
        'y',
        'jump',
        'hop',
        'refusal',
        'turnRate',
      ].sort(),
    );
    expect(sim.horse.gait).toBe('halt');
    expect(sim.horse.gallop).toBe(false);
    expect(sim.rails).toBeInstanceOf(Map);
    expect(sim.rails.get('v')).toEqual([true]);
    expect(sim.rails.get('o')).toEqual([true, true]);
    expect(sim.approach).toMatchObject({ elementId: 'v', dir: 1 });
    expect(sim.approach.distance).toBeCloseTo(10, 9);
    const z = sim.zoneFor('v', 1, 5.8);
    expect(Object.keys(z).sort()).toEqual(['far', 'lastPoint', 'near', 'reach']);
    expect(sim.zoneFor('nope', 1, 5)).toBeNull();
    expect(sim.step(1 / 60, {})).toEqual([]);
  });

  it('approach: null when facing away, dir −1 from the other side', () => {
    const v = makeElement('vertical', 0.6, { id: 'v' });
    const sim = makeSim([v]);
    sim.reset({ x: 0, z: -5, heading: Math.PI });
    expect(sim.approach).toBeNull();
    sim.reset({ x: 0, z: 5, heading: Math.PI });
    expect(sim.approach).toMatchObject({ elementId: 'v', dir: -1 });
    sim.reset({ x: 0, z: -20, heading: 0 });
    expect(sim.approach).toBeNull();
  });
});

describe('Jumpability by gait (rule 16)', () => {
  it('walk at a cross: Space does nothing, refusal at the last takeoff point', () => {
    const c = makeElement('cross', 0.45);
    const sim = makeSim([c]);
    placeBefore(sim, c, 4, { speed: 1.5 });
    const { events } = drive(sim, pressAt({}, 1.2), { maxT: 6 });
    expect(ofType(events, 'takeoff')).toHaveLength(0);
    expect(ofType(events, 'hop')).toHaveLength(0);
    expect(ofType(events, 'refusal')).toEqual([
      { type: 'refusal', elementId: c.id, dir: 1, reason: 'gait' },
    ]);
  });

  it('trot at a cross: jump with Space in the zone, no knockdown', () => {
    const c = makeElement('cross', 0.45);
    const sim = makeSim([c]);
    placeBefore(sim, c, 6, { speed: S.trotMedium });
    const { events } = drive(sim, pressAt(TROT, atCenter), { until: untilQuiet });
    expect(ofType(events, 'takeoff')).toEqual([
      { type: 'takeoff', elementId: c.id, dir: 1, self: false, risk: 0 },
    ]);
    expect(ofType(events, 'landed')).toEqual([
      { type: 'landed', elementId: c.id, dir: 1, knocked: false },
    ]);
  });

  it('trot at a vertical: Space does nothing, refusal (stops)', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMedium });
    const { events } = drive(sim, pressAt(TROT, atCenter), { maxT: 5 });
    expect(ofType(events, 'takeoff')).toHaveLength(0);
    expect(ofType(events, 'hop')).toHaveLength(0);
    expect(ofType(events, 'refusal')[0]).toMatchObject({ reason: 'gait' });
    expect(sim.horse.gait).toBe('halt');
  });

  it('canter: vertical and oxer are jumped', () => {
    for (const el of [makeElement('vertical', 0.8), makeElement('oxer', 0.85)]) {
      const sim = makeSim([el]);
      placeBefore(sim, el, 8, { speed: S.canterMedium, gallop: true });
      const { events } = drive(sim, pressAt(CANTER, atCenter), { until: untilQuiet });
      expect(ofType(events, 'landed')).toEqual([
        { type: 'landed', elementId: el.id, dir: 1, knocked: false },
      ]);
    }
  });

  it('both directions are jumpable', () => {
    const o = makeElement('oxer', 0.7, { spread: 0.6 });
    const sim = makeSim([o]);
    placeBefore(sim, o, 8, { dir: -1, speed: S.canterMedium, gallop: true });
    const { events } = drive(sim, pressAt(CANTER, atCenter), {
      until: (s) => !s.horse.jump && s.horse.z < -4,
    });
    expect(ofType(events, 'landed')).toEqual([
      { type: 'landed', elementId: o.id, dir: -1, knocked: false },
    ]);
  });
});

describe('Approach angle (rule 17)', () => {
  it('over 30°: no jump even with Space, refusal with run-out, then trot', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 8, { angle: 35 * DEG, speed: S.canterMedium, gallop: true });
    let inside = false;
    const { events } = drive(sim, pressAt(CANTER, atCenter), {
      maxT: 6,
      onStep: (s) => {
        if (insideBlock(s, v)) inside = true;
      },
    });
    expect(ofType(events, 'takeoff')).toHaveLength(0);
    expect(ofType(events, 'hop')).toHaveLength(0);
    expect(ofType(events, 'refusal')).toEqual([
      { type: 'refusal', elementId: v.id, dir: 1, reason: 'angle' },
    ]);
    expect(ofType(events, 'gallopEnded')).toEqual([{ type: 'gallopEnded', reason: 'refusal' }]);
    expect(inside).toBe(false);
    expect(sim.horse.refusal).toBeNull();
    expect(sim.horse.gait).toBe('trot');
    expect(sim.horse.gallop).toBe(false);
    // is past the obstacle
    const p = toLocal(v, sim.horse.x, sim.horse.z);
    expect(p.along).toBeGreaterThan(0);
  });

  it('runout sets horse.refusal with type runout', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 4, { angle: 40 * DEG, speed: S.canterMedium, gallop: true });
    let seen = null;
    drive(sim, CANTER, {
      maxT: 3,
      onStep: (s) => {
        if (s.horse.refusal && !seen) seen = { ...s.horse.refusal };
      },
    });
    expect(seen).toMatchObject({ type: 'runout' });
  });

  it('up to 30° it is jumped, beyond the tolerance with risk', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 8, { angle: 25 * DEG, speed: S.canterMedium, gallop: true });
    const { events } = drive(sim, pressAt(CANTER, atCenter), { maxT: 4 });
    const take = ofType(events, 'takeoff');
    expect(take).toHaveLength(1);
    expect(take[0].risk).toBeGreaterThan(0);
    expect(ofType(events, 'landed')).toHaveLength(1);
  });
});

/** One jump with Space at the given distance/speed/angle; returns knocked. */
function jumpOnce(el, seed, { speed, distance, angle = 0 }) {
  const sim = makeSim([el], { seed });
  const gallop = !(el.kind === 'cross' && speed <= S.trotMax);
  placeBefore(sim, el, distance + 0.5, { speed, gallop, angle });
  const input = gallop ? { gallop: true } : {};
  const { events } = drive(sim, pressAt(input, distance), { maxT: 4 });
  const take = ofType(events, 'takeoff');
  const landed = ofType(events, 'landed');
  if (take.length !== 1 || landed.length !== 1) throw new Error('no jump');
  return { knocked: landed[0].knocked, risk: take[0].risk, events };
}

function knockRate(el, opts, seeds = 300) {
  let n = 0;
  for (let s = 1; s <= seeds; s++) if (jumpOnce(el, s, opts).knocked) n++;
  return n / seeds;
}

describe('Safe core and knockdown risk (rules 15, 18, 19)', () => {
  it('safe core: never knocked, whatever the pre-rolled number is', () => {
    const cases = [
      [makeElement('cross', 0.45), 3.2],
      [makeElement('vertical', 0.6), 5.8],
      [makeElement('oxer', 0.85), 6.2],
    ];
    for (const [el, speed] of cases) {
      const z = zoneForElement(el, speed, TUNING);
      // 0 is the most knock-prone number a roll can have; the seeds cover the rest
      const rngs = [() => 0, ...Array.from({ length: 200 }, (_, i) => countingRng(i + 1))];
      rngs.forEach((rng, i) => {
        const sim = makeSim([el], { rng });
        const gallop = el.kind !== 'cross';
        placeBefore(sim, el, z.far + 1.5, { speed, gallop });
        // Space is pressed in the first frame with distance ≤ target (up to v · dt closer)
        const target = z.near + speed / 60 + ((z.far - z.near - speed / 60) * (i + 1)) / 202;
        const { events } = drive(sim, pressAt(gallop ? CANTER : TROT, target), { maxT: 4 });
        expect(ofType(events, 'takeoff')[0].risk).toBe(0);
        expect(ofType(events, 'landed')[0].knocked).toBe(false);
        expect(ofType(events, 'railDown')).toHaveLength(0);
      });
    }
  });

  it('draws the knock number once per approached element, before the take-off', () => {
    const el = makeElement('vertical', 0.6);
    const speed = 5.8;
    const z = zoneForElement(el, speed, TUNING);
    const rng = countingRng(7);
    const sim = makeSim([el], { rng });
    placeBefore(sim, el, z.far + 3, { speed, gallop: true });
    const callsAtPress = [];
    const input = pressAt(CANTER, z.center);
    drive(
      sim,
      (s, t) => {
        const i = input(s, t);
        if (i.jump) callsAtPress.push(rng.calls);
        return i;
      },
      { maxT: 4 },
    );
    // the number was drawn when the element came into the approach; a risk-0 take-off adds none
    expect(callsAtPress).toEqual([1]);
    expect(rng.calls).toBe(1);
  });

  it('keeps the knock probability: the rate over many seeds equals the mean take-off risk', () => {
    const cases = [
      [makeElement('vertical', 0.7), 5.8, 0.25],
      [makeElement('oxer', 0.7, { spread: 0.6 }), 6.5, 0.3],
      [makeElement('cross', 0.45), 3.2, 0.5],
    ].map(([el, speed, below]) => [
      el,
      { speed, distance: zoneForElement(el, speed, TUNING).near - below },
    ]);
    const seeds = 1500;
    for (const [el, opts] of cases) {
      let knocked = 0;
      let risk = 0;
      for (let seed = 1; seed <= seeds; seed++) {
        const r = jumpOnce(el, seed, opts);
        knocked += r.knocked ? 1 : 0;
        risk += r.risk;
      }
      const p = risk / seeds;
      expect(p).toBeGreaterThan(0);
      const sigma = Math.sqrt((p * (1 - p)) / seeds);
      expect(Math.abs(knocked / seeds - p)).toBeLessThan(4 * sigma + 1e-9);
    }
  });

  it('is deterministic: the same seed and inputs give the same events', () => {
    const el = makeElement('vertical', 0.7);
    for (let seed = 1; seed <= 20; seed++) {
      const a = jumpOnce(el, seed, { speed: 5.8, distance: 0.7 });
      const b = jumpOnce(el, seed, { speed: 5.8, distance: 0.7 });
      expect(b.events).toEqual(a.events);
    }
  });

  it('knockdown rate rises with the distance deviation (too early)', () => {
    const v = makeElement('vertical', 0.6);
    const z = zoneForElement(v, 5.8, TUNING);
    const rates = [0.4, 1.0, 1.8].map((dd) => knockRate(v, { speed: 5.8, distance: z.far + dd }));
    expect(rates[0]).toBeGreaterThan(0);
    expect(rates[1]).toBeGreaterThan(rates[0]);
    expect(rates[2]).toBeGreaterThan(rates[1]);
  });

  it('knockdown rate rises with the speed deviation', () => {
    const v = makeElement('vertical', 0.8);
    const band = speedBand(v, TUNING);
    const at = (speed) => ({ speed, distance: zoneForElement(v, speed, TUNING).center });
    const inBand = knockRate(v, at(band.min + 0.2));
    const slight = knockRate(v, at(band.max + 0.3));
    const strong = knockRate(v, at(S.canterMax));
    expect(inBand).toBe(0);
    expect(slight).toBeGreaterThan(0);
    expect(strong).toBeGreaterThan(slight);
  });

  it('knockdown rate rises with the angle', () => {
    const v = makeElement('vertical', 0.6);
    const center = zoneForElement(v, 5.8, TUNING).center;
    const r = [5, 18, 29].map((a) =>
      knockRate(v, { speed: 5.8, distance: center, angle: a * DEG }),
    );
    expect(r[0]).toBe(0);
    expect(r[1]).toBeGreaterThan(0);
    expect(r[2]).toBeGreaterThan(r[1]);
  });

  it('85 cm oxer: higher knockdown rate than a cross at the same deviation', () => {
    const c = makeElement('cross', 0.45);
    const o = makeElement('oxer', 0.85, { spread: 0.7 });
    const opts = (el) => ({ speed: 6.5, distance: zoneForElement(el, 6.5, TUNING).far + 0.6 });
    const rc = knockRate(c, opts(c), 400);
    const ro = knockRate(o, opts(o), 400);
    expect(rc).toBeGreaterThan(0);
    expect(ro).toBeGreaterThan(rc * 1.5);
  });

  it('too close (between zone and last takeoff point) increases the risk', () => {
    const o = makeElement('oxer', 0.85, { spread: 0.7 });
    const z = zoneForElement(o, 5.8, TUNING);
    const { risk } = jumpOnce(o, 1, { speed: 5.8, distance: (z.near + z.lastPoint) / 2 });
    expect(risk).toBeGreaterThan(0);
  });
});

describe('Knockdown and poles (rule 23)', () => {
  it('knockdown: railDown when crossing, rails updated, landed knocked', () => {
    const c = makeElement('cross', 0.45, { id: 'c' });
    const sim = makeSim([c], { rng: () => 0 });
    const z = zoneForElement(c, S.trotMax, TUNING);
    placeBefore(sim, c, z.reach - 0.05, { speed: S.trotMax });
    let railAt = null;
    let takeoffSeen = false;
    const { events } = drive(sim, () => ({ jump: !takeoffSeen }), {
      maxT: 4,
      onStep: (s, ev) => {
        if (ofType(ev, 'takeoff').length) takeoffSeen = true;
        if (ofType(ev, 'railDown').length) railAt = toLocal(c, s.horse.x, s.horse.z).along;
      },
    });
    expect(ofType(events, 'railDown')).toEqual([
      { type: 'railDown', elementId: 'c', rail: 0, dir: 1 },
    ]);
    // takeoff at the far edge of the reach: the hind hooves touch, so the chest is already about
    // hindLag + hoof lead past the pole when it falls (rule 23)
    expect(railAt).toBeGreaterThan(TUNING.jump.contact.hindLag * 0.8);
    expect(railAt).toBeLessThan(TUNING.jump.contact.hindLag * 1.2);
    expect(sim.rails.get('c')).toEqual([false]);
    expect(ofType(events, 'landed')).toEqual([
      { type: 'landed', elementId: 'c', dir: 1, knocked: true },
    ]);

    // a pole already down does not fall again
    placeBefore(sim, c, z.reach - 0.05, { speed: S.trotMax });
    takeoffSeen = false;
    const again = drive(sim, () => ({ jump: !takeoffSeen }), {
      maxT: 4,
      onStep: (s, ev) => {
        if (ofType(ev, 'takeoff').length) takeoffSeen = true;
      },
    });
    expect(ofType(again.events, 'railDown')).toHaveLength(0);
    expect(ofType(again.events, 'landed')[0].knocked).toBe(false);

    sim.rebuild('c');
    expect(sim.rails.get('c')).toEqual([true]);
  });

  it('oxer: too close knocks the pole crossed first, depending on direction', () => {
    for (const dir of [1, -1]) {
      const o = makeElement('oxer', 0.85, { id: 'o', spread: 0.7 });
      const sim = makeSim([o], { rng: () => 0 });
      const z = zoneForElement(o, 5.8, TUNING);
      placeBefore(sim, o, z.near + 0.3, { dir, speed: 5.8, gallop: true });
      const { events } = drive(sim, pressAt(CANTER, (z.near + z.lastPoint) / 2), { maxT: 4 });
      expect(ofType(events, 'railDown')).toEqual([
        { type: 'railDown', elementId: 'o', rail: dir > 0 ? 0 : 1, dir },
      ]);
      expect(sim.rails.get('o')).toEqual(dir > 0 ? [false, true] : [true, false]);
      sim.rebuildAll();
      expect(sim.rails.get('o')).toEqual([true, true]);
    }
  });
});

/**
 * One jump over `el` with a fixed rng; records the highest horse.y and, when railDown is emitted,
 * the along positions of the front point and of the two contact points (fore hooves: frontLead
 * ahead of the front point, hind hooves: hindLag behind it) plus the jump share.
 */
function observeJump(
  el,
  rng,
  { dir = 1, speed = S.trotMax, distance = null, gallop = false, angle = 0 } = {},
) {
  const sim = makeSim([el], { rng });
  const z = zoneForElement(el, speed, TUNING);
  placeBefore(sim, el, z.reach - 0.05, { dir, speed, gallop, angle: angle * DEG });
  let takeoffSeen = false;
  let maxY = 0;
  let fallShare = null;
  let fallenBefore = false;
  // the offset of the touching hooves announced at the take-off (it follows the pole after the fall)
  let offset0 = null;
  const falls = [];
  const input = gallop ? { gallop: true } : {};
  const driver =
    distance === null ? () => ({ ...input, jump: !takeoffSeen }) : pressAt(input, distance);
  const { events } = drive(sim, driver, {
    maxT: 4,
    onStep: (s, ev) => {
      if (ofType(ev, 'takeoff').length) {
        takeoffSeen = true;
        offset0 = s.horse.jump.contactOffset;
      }
      maxY = Math.max(maxY, s.horse.y);
      if (s.horse.jump?.fallen && !ofType(ev, 'railDown').length && !falls.length) {
        fallenBefore = true;
      }
      for (const e of ofType(ev, 'railDown')) {
        const h = s.horse;
        fallShare = jumpShare(h.jump);
        const front = toLocal(el, h.x, h.z).along * dir;
        falls.push({
          rail: e.rail,
          front,
          // the touching hooves are announced offset from the reference point
          foreHoof: front + offset0,
          hindHoof: front + offset0,
          contact: h.jump?.contact,
          share: h.jump?.contactAt ? jumpShare(h.jump.contactAt) : null,
          top: h.jump?.contactTop,
          offset: offset0,
          fallen: h.jump?.fallen,
        });
      }
    },
  });
  return { sim, events, maxY, falls, fallShare, fallenBefore };
}

describe('Visible rail contact on a knockdown (rule 23, SRT-016)', () => {
  const cross = () => makeElement('cross', 0.45, { id: 'c' });

  it('knocked jump peaks only slightly above the rail, clean jump keeps the full clearance', () => {
    const knocked = observeJump(cross(), () => 0);
    const clean = observeJump(cross(), () => 0.999);
    expect(ofType(knocked.events, 'railDown')).toHaveLength(1);
    expect(ofType(clean.events, 'railDown')).toHaveLength(0);
    expect(clean.maxY).toBeCloseTo(0.45 + TUNING.jump.flight.clearance, 2);
    expect(knocked.maxY).toBeCloseTo(0.45 + TUNING.jump.flight.knockClearance, 2);
    expect(knocked.maxY).toBeLessThan(clean.maxY - 0.15);
  });

  it('a clean jump carries no contact flag and no contact data', () => {
    const el = cross();
    const sim = makeSim([el], { rng: () => 0.999 });
    const z = zoneForElement(el, S.trotMax, TUNING);
    placeBefore(sim, el, z.reach - 0.05, { speed: S.trotMax });
    let flagged = false;
    drive(sim, () => ({ jump: true }), {
      maxT: 4,
      onStep: (s) => {
        const j = s.horse.jump;
        if (j && (j.contact || j.contactAt !== null || j.contactTop !== null)) flagged = true;
        if (j && (j.contactOffset !== null || j.fallen)) flagged = true;
      },
    });
    expect(flagged).toBe(false);
  });

  const C = TUNING.jump.contact;
  // one frame at gallop moves the horse about 0.1 m
  const STEP = 0.12;

  it('front legs: the pole falls when the fore hooves reach it', () => {
    const el = cross();
    const z = zoneForElement(el, 5.8, TUNING);
    const o = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance: z.near - 0.1 });
    expect(o.falls).toHaveLength(1);
    expect(o.falls[0].contact).toBe('front');
    expect(o.falls[0].foreHoof).toBeGreaterThanOrEqual(0);
    expect(o.falls[0].foreHoof).toBeLessThan(STEP);
    expect(o.falls[0].top).toBe(0.45);
  });

  it('the announced hoof offsets: fore hooves ahead (or trailing at a close take-off), hind behind', () => {
    const el = cross();
    const z = zoneForElement(el, 3.0, TUNING);
    const front = observeJump(el, () => 0, { speed: 3.0, distance: z.near - 0.1 });
    expect(front.falls[0].contact).toBe('front');
    expect(front.falls[0].offset).toBeLessThanOrEqual(C.frontLead);
    expect(front.falls[0].offset).toBeGreaterThanOrEqual(-C.maxTrail - 0.05);
    const hind = observeJump(el, () => 0, { speed: 3.0, distance: z.far + 0.3 });
    expect(hind.falls[0].contact).toBe('hind');
    expect(hind.falls[0].offset).toBe(-C.hindLag);
  });

  it('after the fall the announced hoof offset keeps the hooves at the pole', () => {
    const el = makeElement('vertical', 0.7, { id: 'v' });
    const z = zoneForElement(el, 5.8, TUNING);
    const sim = makeSim([el], { rng: () => 0 });
    placeBefore(sim, el, z.near - 0.1, { speed: 5.8, gallop: true });
    const rail = railLayout(el)[0].along;
    const hoofs = [];
    drive(
      sim,
      { gallop: true, jump: true },
      {
        maxT: 4,
        onStep: (s) => {
          const j = s.horse.jump;
          if (j?.fallen) hoofs.push(toLocal(el, s.horse.x, s.horse.z).along + j.contactOffset);
        },
      },
    );
    expect(hoofs.length).toBeGreaterThan(5);
    for (const h of hoofs) expect(h).toBeCloseTo(rail, 6);
  });

  it('a very close take-off: the pole falls after the legs had time, the hooves are at it', () => {
    const el = makeElement('vertical', 0.7, { id: 'v' });
    const z = zoneForElement(el, 5.8, TUNING);
    const sim = makeSim([el], { rng: () => 0 });
    placeBefore(sim, el, z.lastPoint + 0.02, { speed: 5.8, gallop: true });
    let takeoffAt = null;
    let fallAt = null;
    let offset = null;
    drive(
      sim,
      { gallop: true, jump: true },
      {
        maxT: 4,
        onStep: (s, ev, t) => {
          if (ofType(ev, 'takeoff').length) {
            takeoffAt = t;
            offset = s.horse.jump.contactOffset; // announced at the take-off
          }
          if (ofType(ev, 'railDown').length) fallAt = t;
        },
      },
    );
    // the legs wait minDelay, unless the hooves would then trail more than maxTrail behind the
    // chest: the pole falls when they are maxTrail behind (within the frames of the fall)
    const waited = fallAt - takeoffAt >= C.minDelay - 2 / 60;
    if (!waited) expect(offset).toBeCloseTo(-C.maxTrail, 9);
    // the chest is past the pole, the hooves trail behind it, not further than maxTrail
    expect(offset).toBeLessThan(0);
    expect(offset).toBeGreaterThanOrEqual(-C.maxTrail);
  });

  it('angled approach: the hoof offsets count along the jump by cos(angle), at the fall and after it', () => {
    const angle = 28;
    const k = Math.cos(angle * DEG);
    const el = makeElement('vertical', 0.6, { id: 'v' });
    const z = zoneForElement(el, 5.8, TUNING);
    for (const [group, distance] of [
      ['hind', z.far + 0.3],
      ['front', z.near - 0.1],
    ]) {
      const o = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance, angle });
      expect(o.falls).toHaveLength(1);
      expect(o.falls[0].contact).toBe(group);
      // the hooves are offset along the body: along the jump the offset is shorter by cos(angle)
      const past = o.falls[0].front + o.falls[0].offset * k;
      expect(past).toBeGreaterThanOrEqual(0);
      expect(past).toBeLessThan(STEP);
      // after the fall the announced offset keeps them at the pole: front + offset * cos = pole
      const sim = makeSim([el], { rng: () => 0 });
      placeBefore(sim, el, z.reach - 0.05, { speed: 5.8, gallop: true, angle: angle * DEG });
      const press = pressAt({ gallop: true }, distance);
      const hoofs = [];
      drive(sim, press, {
        maxT: 4,
        onStep: (s) => {
          const j = s.horse.jump;
          if (j?.fallen) {
            hoofs.push(toLocal(el, s.horse.x, s.horse.z).along + j.contactOffset * k);
          }
        },
      });
      expect(hoofs.length).toBeGreaterThan(3);
      for (const h of hoofs) expect(h).toBeCloseTo(0, 6);
    }
  });

  it('hind legs: the pole falls when the hind hooves reach it', () => {
    const el = makeElement('vertical', 0.6, { id: 'v' });
    const z = zoneForElement(el, 5.8, TUNING);
    const hind = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance: z.far + 0.3 });
    expect(hind.falls[0].contact).toBe('hind');
    expect(hind.falls[0].hindHoof).toBeGreaterThanOrEqual(0);
    expect(hind.falls[0].hindHoof).toBeLessThan(STEP);
    expect(hind.falls[0].offset).toBe(-C.hindLag);
    // the chest is about hindLag past the pole by then
    expect(hind.falls[0].front).toBeCloseTo(C.hindLag, 1);
  });

  it('the pole falls at the announced contact share (the view centres its leg pose on it)', () => {
    const el = makeElement('vertical', 0.6, { id: 'v' });
    const z = zoneForElement(el, 5.8, TUNING);
    for (const distance of [z.near - 0.1, z.far + 0.3, z.reach - 0.05]) {
      const o = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance });
      expect(o.falls).toHaveLength(1);
      const { share } = o.falls[0];
      expect(share).toBeGreaterThanOrEqual(0);
      expect(share).toBeLessThanOrEqual(1);
      // the progress of the jump is announced for the same frame (phase + progress)
      expect(Math.abs(o.fallShare - share)).toBeLessThan(0.08);
    }
  });

  it('announces that the pole has fallen from the frame of the railDown event on', () => {
    const el = cross();
    const z = zoneForElement(el, 5.8, TUNING);
    const o = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance: z.near - 0.1 });
    expect(o.fallenBefore).toBe(false);
    expect(o.falls[0].fallen).toBe(true);
    const sim = makeSim([el], { rng: () => 0 });
    placeBefore(sim, el, z.near - 0.1, { speed: 5.8, gallop: true });
    let last = null;
    drive(
      sim,
      { gallop: true, jump: true },
      {
        maxT: 4,
        onStep: (s) => {
          if (s.horse.jump) last = s.horse.jump;
        },
      },
    );
    expect(last.fallen).toBe(true);
  });

  it('front and hind contact fall at different moments of the same jump geometry', () => {
    const el = makeElement('vertical', 0.6, { id: 'v' });
    const z = zoneForElement(el, 5.8, TUNING);
    const hind = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance: z.far + 0.3 });
    const front = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance: z.near - 0.1 });
    // the front point is about frontLead short of the pole when the fore hooves reach it, and
    // about hindLag beyond it when the hind hooves do: far past the pole when the hind falls
    expect(front.falls[0].foreHoof).toBeGreaterThanOrEqual(0);
    expect(front.falls[0].foreHoof).toBeLessThan(STEP);
    expect(hind.falls[0].front - front.falls[0].front).toBeGreaterThan(0.5);
  });

  it('oxer: the contact applies to the chosen rail (near: first, far: second)', () => {
    const el = makeElement('oxer', 0.7, { id: 'o', spread: 0.6 });
    const z = zoneForElement(el, 5.8, TUNING);
    const near = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance: z.near - 0.1 });
    const far = observeJump(el, () => 0, { speed: 5.8, gallop: true, distance: z.far + 0.3 });
    expect(near.falls.map((f) => f.rail)).toEqual([0]);
    expect(far.falls.map((f) => f.rail)).toEqual([1]);
    // fore hooves at the first pole (-0.3), hind hooves at the second pole (+0.3)
    expect(near.falls[0].foreHoof - -0.3).toBeGreaterThanOrEqual(0);
    expect(near.falls[0].foreHoof - -0.3).toBeLessThan(STEP);
    expect(far.falls[0].hindHoof - 0.3).toBeGreaterThanOrEqual(0);
    expect(far.falls[0].hindHoof - 0.3).toBeLessThan(STEP);
  });
});

describe('Jump sequence (rule 24)', () => {
  it('phases takeoff → flight → landing, height above the obstacle, steering locked', () => {
    const v = makeElement('vertical', 0.8);
    const sim = makeSim([v]);
    placeBefore(sim, v, 5, { speed: 6, gallop: true });
    const phases = [];
    let maxY = 0;
    let headingAtTakeoff = null;
    // straight run-in; full lock is held only once the jump has started (steering is locked)
    const press = pressAt({ gallop: true }, atCenter);
    drive(sim, (s, t) => ({ ...press(s, t), steer: s.horse.jump ? 1 : 0 }), {
      maxT: 3,
      onStep: (s, ev) => {
        if (ofType(ev, 'takeoff').length) headingAtTakeoff = s.horse.heading;
        if (s.horse.jump) {
          const last = phases[phases.length - 1];
          if (last !== s.horse.jump.phase) phases.push(s.horse.jump.phase);
          expect(s.horse.jump.progress).toBeGreaterThanOrEqual(0);
          expect(s.horse.jump.progress).toBeLessThanOrEqual(1);
          expect(s.horse.jump.elementId).toBe(v.id);
          expect(s.horse.heading).toBe(headingAtTakeoff);
          expect(s.horse.speed).toBe(6);
          maxY = Math.max(maxY, s.horse.y);
        }
      },
    });
    expect(phases).toEqual(['takeoff', 'flight', 'landing']);
    expect(maxY).toBeGreaterThan(v.height);
    expect(sim.horse.jump).toBeNull();
    expect(sim.horse.y).toBe(0);
  });
});

describe('Self jump and refusal (rules 20, 22)', () => {
  it('without Space: self jump with matching gait, angle and speed, with risk', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 8, { speed: 5.8, gallop: true });
    const { events } = drive(sim, CANTER, { until: untilQuiet });
    const take = ofType(events, 'takeoff');
    expect(take).toHaveLength(1);
    expect(take[0].self).toBe(true);
    expect(take[0].risk).toBeGreaterThanOrEqual(0.2);
    expect(ofType(events, 'landed')).toHaveLength(1);
    expect(ofType(events, 'refusal')).toHaveLength(0);
  });

  it('refusal only at the last takeoff point', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 8, { speed: S.trotMedium });
    let prevDistance = Infinity;
    let at = null;
    drive(sim, TROT, {
      maxT: 4,
      onStep: (s, ev) => {
        const info = approachInfo(v, s.horse, TUNING.approachDistance);
        if (ofType(ev, 'refusal').length) at = { prev: prevDistance, now: info.distance };
        if (!at && info) prevDistance = info.distance;
      },
    });
    const lp = zoneForElement(v, S.trotMedium, TUNING).lastPoint;
    expect(at).not.toBeNull();
    expect(at.prev).toBeGreaterThan(lp);
    expect(at.now).toBeLessThanOrEqual(lp + 1e-9);
  });

  it('striking off into canter beforehand: no refusal', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 10, { speed: S.trotMedium });
    sim.step(1 / 60, {});
    const { events } = drive(
      sim,
      (s) => ({ gallop: (sim.approach?.distance ?? 0) < 8 || s.horse.gallop }),
      { until: untilQuiet },
    );
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'landed')).toHaveLength(1);
  });

  it('a moderate steering correction in the last 5 m still jumps, without a refusal', () => {
    const v = makeElement('vertical', 0.8);
    const sim = makeSim([v]);
    placeBefore(sim, v, 8, { speed: 5.8, gallop: true });
    const press = pressAt({ gallop: true }, atCenter);
    let correctingSince = null;
    let maxHeading = 0;
    const { events } = drive(
      sim,
      (s, t) => {
        // the correction (steer 0.5) starts 5 m before the obstacle and lasts 0.3 s
        if (correctingSince === null && s.approach && s.approach.distance <= 5) correctingSince = t;
        const correcting = correctingSince !== null && t - correctingSince < 0.3;
        return { ...press(s, t), steer: correcting ? 0.5 : 0 };
      },
      {
        until: untilQuiet,
        maxT: 6,
        onStep: (s) => {
          maxHeading = Math.max(maxHeading, Math.abs(s.horse.heading));
        },
      },
    );
    expect(correctingSince).not.toBeNull();
    expect(maxHeading).toBeGreaterThan(0.05); // the correction really turned the horse
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'swerve')).toHaveLength(0);
    expect(ofType(events, 'takeoff')).toHaveLength(1);
    expect(ofType(events, 'landed')).toHaveLength(1);
  });

  it('turning away beforehand: no refusal', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 8, { speed: S.trotMedium });
    // from 6 m before the obstacle turn right until the course clearly misses it
    let turning = false;
    const { events } = drive(
      sim,
      (s) => {
        if (s.approach && s.approach.distance < 6) turning = true;
        if (s.horse.heading < -1.2) turning = false;
        return { steer: turning ? 1 : 0 };
      },
      { maxT: 6 },
    );
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'swerve')).toHaveLength(0);
  });

  it('gait: stops before the obstacle, halt, gallop off', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMax });
    let seenStop = false;
    let inside = false;
    const { events } = drive(sim, TROT, {
      maxT: 4,
      onStep: (s) => {
        if (s.horse.refusal?.type === 'stop') seenStop = true;
        if (insideBlock(s, v)) inside = true;
      },
    });
    expect(seenStop).toBe(true);
    expect(inside).toBe(false);
    expect(ofType(events, 'refusal')[0].reason).toBe('gait');
    expect(ofType(events, 'gallopEnded')).toEqual([{ type: 'gallopEnded', reason: 'refusal' }]);
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
    expect(sim.horse.refusal).toBeNull();
    const p = toLocal(v, sim.horse.x, sim.horse.z);
    expect(p.along).toBeLessThan(0);
    expect(p.along).toBeGreaterThan(-1);
  });

  it('a refusal after the gallop ended in the strike-off stays a halt (no trot fall-back)', () => {
    const c = makeElement('cross', 0.45);
    const sim = makeSim([c]);
    placeBefore(sim, c, 1.2, { speed: 0.6, gallop: true });
    // the gallop is released while still below trotMin, then the horse refuses the cross
    sim.step(1 / 60, { gallop: false });
    const { events } = drive(sim, {}, { maxT: 4 });
    expect(ofType(events, 'refusal')).toHaveLength(1);
    drive(sim, {}, { maxT: 3 });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
  });

  it('too little speed: refusal speed (stops)', () => {
    const o = makeElement('oxer', 0.85, { spread: 0.7 });
    const sim = makeSim([o]);
    placeBefore(sim, o, 8, { speed: S.canterMin, gallop: true });
    const { events } = drive(sim, CANTER, { maxT: 4 });
    expect(ofType(events, 'refusal')[0]).toMatchObject({ reason: 'speed' });
    expect(sim.horse.gait).toBe('halt');
    expect(sim.horse.gallop).toBe(false);

    const c = makeElement('cross', 0.45);
    const sim2 = makeSim([c]);
    placeBefore(sim2, c, 6, { speed: 2.0 });
    const r2 = drive(sim2, TROT, { maxT: 5 });
    expect(sim2.horse.gait).toBe('halt');
    expect(ofType(r2.events, 'refusal')[0]).toMatchObject({ reason: 'speed' });
  });

  it('Shift held: after the refusal canter only after a fresh key press', () => {
    const o = makeElement('oxer', 0.85, { spread: 0.7 });
    const sim = makeSim([o]);
    placeBefore(sim, o, 6, { speed: S.canterMin, gallop: true });
    drive(sim, CANTER, { maxT: 4 });
    expect(sim.horse.gallop).toBe(false);
    sim.step(1 / 60, { gallop: false });
    sim.step(1 / 60, { gallop: true });
    expect(sim.horse.gallop).toBe(true);
  });

  it('gait and angle together: gait behaviour (stops)', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMedium, angle: 40 * DEG });
    const { events } = drive(sim, TROT, { maxT: 4 });
    expect(ofType(events, 'refusal')).toEqual([
      { type: 'refusal', elementId: v.id, dir: 1, reason: 'gait' },
    ]);
    expect(sim.horse.gait).toBe('halt');
  });

  it('volte next to the obstacle: no refusal, no evasion', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    sim.reset({ x: 5, z: -2, heading: 0, speed: S.trotMedium });
    const { events } = drive(sim, { steer: -0.6 }, { maxT: 20 });
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'swerve')).toHaveLength(0);
  });

  it('course past the obstacle (outside the stands): no refusal', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    sim.reset({ x: 3.5, z: -8, heading: 0, speed: S.trotMedium });
    const { events } = drive(sim, TROT, { maxT: 4 });
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(sim.horse.z).toBeGreaterThan(2);
  });
});

describe('Lock after refusal (rule 22)', () => {
  it('approaching again within the approach distance: evasion instead of refusal', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMedium });
    drive(sim, TROT, { maxT: 3, until: (s) => s.horse.refusal === null && s.horse.speed === 0 });
    turnInPlace(sim, Math.PI);
    drive(sim, { throttle: 1 }, { until: (s) => s.horse.z < -7, maxT: 20 });
    brakeToHalt(sim);
    turnInPlace(sim, 0);
    // press gallop again and approach at canter without Space
    sim.step(1 / 60, { gallop: false });
    let inside = false;
    let speedAtSwerve = null;
    const { events } = drive(sim, CANTER, {
      maxT: 6,
      onStep: (s, ev) => {
        if (insideBlock(s, v)) inside = true;
        if (ofType(ev, 'swerve').length) speedAtSwerve = s.horse.speed;
      },
    });
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'takeoff')).toHaveLength(0);
    expect(ofType(events, 'swerve')).toEqual([{ type: 'swerve', elementId: v.id }]);
    expect(ofType(events, 'gallopEnded')).toHaveLength(0);
    expect(inside).toBe(false);
    expect(sim.horse.gallop).toBe(true);
    expect(sim.horse.gait).toBe('canter');
    expect(sim.horse.speed).toBe(speedAtSwerve);
    expect(toLocal(v, sim.horse.x, sim.horse.z).along).toBeGreaterThan(0);
  });

  it('while locked the horse jumps normally on Space', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMedium });
    drive(sim, TROT, { maxT: 3, until: (s) => s.horse.refusal === null && s.horse.speed === 0 });
    turnInPlace(sim, Math.PI);
    drive(sim, { throttle: 1 }, { until: (s) => s.horse.z < -9, maxT: 20 });
    brakeToHalt(sim);
    turnInPlace(sim, 0);
    sim.step(1 / 60, { gallop: false });
    const { events } = drive(sim, pressAt(CANTER, atCenter), { until: untilQuiet });
    const take = ofType(events, 'takeoff');
    expect(take).toHaveLength(1);
    expect(take[0].self).toBe(false);
    expect(ofType(events, 'landed')).toHaveLength(1);
  });

  it('after moving beyond the approach distance a refusal is possible again', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMedium });
    drive(sim, TROT, { maxT: 3, until: (s) => s.horse.refusal === null && s.horse.speed === 0 });
    turnInPlace(sim, Math.PI);
    drive(
      sim,
      { throttle: 1 },
      { until: (s) => s.horse.z < -TUNING.approachDistance - 1, maxT: 20 },
    );
    brakeToHalt(sim);
    turnInPlace(sim, 0);
    drive(sim, { throttle: 1 }, { until: (s) => s.horse.speed >= S.trotMedium, maxT: 5 });
    const { events } = drive(sim, TROT, { maxT: 8 });
    expect(ofType(events, 'refusal')).toHaveLength(1);
    expect(ofType(events, 'swerve')).toHaveLength(0);
  });
});

describe('Obstacles without refusal (rules.canRefuse = false)', () => {
  it('without Space: evade sideways, gait, speed and gallop are kept', () => {
    const v = makeElement('vertical', 0.6, { id: 'v' });
    const calls = [];
    const sim = makeSim([v], {
      canRefuse: (id, dir) => {
        calls.push([id, dir]);
        return false;
      },
    });
    placeBefore(sim, v, 8, { speed: 5.8, gallop: true });
    let inside = false;
    const { events } = drive(sim, CANTER, {
      maxT: 4,
      onStep: (s) => {
        if (insideBlock(s, v)) inside = true;
        expect(s.horse.gait).toBe('canter');
        expect(s.horse.speed).toBe(5.8);
      },
    });
    expect(calls).toEqual([['v', 1]]);
    expect(ofType(events, 'swerve')).toEqual([{ type: 'swerve', elementId: 'v' }]);
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'takeoff')).toHaveLength(0);
    expect(ofType(events, 'gallopEnded')).toHaveLength(0);
    expect(inside).toBe(false);
    expect(sim.horse.gallop).toBe(true);
    expect(toLocal(v, sim.horse.x, sim.horse.z).along).toBeGreaterThan(0);
  });

  it('even with a disallowed gait: evade without stopping', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v], { canRefuse: () => false });
    placeBefore(sim, v, 6, { speed: S.trotMedium });
    const { events } = drive(sim, TROT, { maxT: 4 });
    expect(ofType(events, 'swerve')).toHaveLength(1);
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(sim.horse.speed).toBe(S.trotMedium);
    expect(sim.horse.gait).toBe('trot');
  });

  it('with Space: normal jump', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v], { canRefuse: () => false });
    placeBefore(sim, v, 8, { speed: 5.8, gallop: true });
    const { events } = drive(sim, pressAt(CANTER, atCenter), { until: untilQuiet });
    expect(ofType(events, 'takeoff')[0]).toMatchObject({ self: false, risk: 0 });
    expect(ofType(events, 'landed')).toHaveLength(1);
  });
});

describe('Stands (rule 22)', () => {
  it('body hits the stand: evade instead of running through', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    sim.reset({ x: 2.0, z: -8, heading: 0, speed: 5.8, gallop: true });
    let inside = false;
    const { events } = drive(sim, CANTER, {
      maxT: 4,
      onStep: (s) => {
        if (insideBlock(s, v)) inside = true;
      },
    });
    expect(ofType(events, 'swerve')).toHaveLength(1);
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(inside).toBe(false);
    expect(sim.horse.z).toBeGreaterThan(1);
  });

  it('sideways into the obstacle: the horse never runs through', () => {
    const v = makeElement('oxer', 0.7, { spread: 0.6 });
    const sim = makeSim([v]);
    sim.reset({ x: -10, z: 0, heading: Math.PI / 2, speed: S.trotMedium });
    let inside = false;
    const { events } = drive(sim, TROT, {
      maxT: 8,
      onStep: (s) => {
        if (insideBlock(s, v)) inside = true;
      },
    });
    expect(inside).toBe(false);
    expect(ofType(events, 'swerve')).toHaveLength(1);
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(sim.horse.x).toBeGreaterThan(3);
  });

  it('walking against the stand: evades like at trot, the horse never treads on the spot', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v], { canRefuse: () => false });
    sim.reset({ x: -10, z: 0, heading: Math.PI / 2, speed: 1.2 });
    let inside = false;
    const walk = (s) => ({ throttle: s.horse.speed < 1.2 ? 1 : 0 });
    const { events } = drive(sim, walk, {
      maxT: 16,
      onStep: (s) => {
        if (insideBlock(s, v)) inside = true;
        expect(s.horse.gait).not.toBe('trot');
      },
    });
    expect(inside).toBe(false);
    expect(ofType(events, 'swerve')).toHaveLength(1);
    expect(ofType(events, 'refusal')).toHaveLength(0);
    // it got past the obstacle instead of standing against it
    expect(sim.horse.x).toBeGreaterThan(3);
  });

  it('after a refusal stop, walking into the locked element evades instead of pinning', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMedium });
    drive(sim, TROT, { maxT: 3, until: (s) => s.horse.refusal === null && s.horse.speed === 0 });
    expect(sim.horse.speed).toBe(0);
    const walk = (s) => ({ throttle: s.horse.speed < 1.2 ? 1 : 0 });
    let inside = false;
    const { events } = drive(sim, walk, {
      maxT: 12,
      onStep: (s) => {
        if (insideBlock(s, v)) inside = true;
      },
    });
    expect(inside).toBe(false);
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'swerve')).toHaveLength(1);
    expect(toLocal(v, sim.horse.x, sim.horse.z).along).toBeGreaterThan(1);
  });

  it('standing at the obstacle (halt) does not trigger an evasion', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v], { canRefuse: () => false });
    placeBefore(sim, v, 0.2, { speed: 0 });
    const { events } = drive(sim, {}, { maxT: 2 });
    expect(ofType(events, 'swerve')).toHaveLength(0);
  });
});

describe('Values from tuning.js', () => {
  it('keeps the formerly hard-coded values in the tuning table', () => {
    expect(TUNING.refusal.stopDecelMin).toBe(4);
    expect(TUNING.refusal.driftSide).toBeCloseTo(Math.sin(10 * DEG), 12);
    expect(TUNING.jump.railChoice.firstProbability).toBe(0.5);
  });

  it('the refusal stop decelerates at least with refusal.stopDecelMin', () => {
    const stopAlong = (stopDecelMin) => {
      const v = makeElement('vertical', 0.6);
      const sim = makeSim([v], {
        tuning: { ...TUNING, refusal: { ...TUNING.refusal, stopDecelMin } },
      });
      placeBefore(sim, v, 6, { speed: 1.2 });
      drive(sim, { throttle: 0 }, { maxT: 8, until: (s) => s.horse.speed === 0 });
      return toLocal(v, sim.horse.x, sim.horse.z).along;
    };
    // a harder floor brakes earlier, so the horse stands further in front of the obstacle
    expect(stopAlong(40)).toBeLessThan(stopAlong(4));
  });

  it('refusal.driftSide decides when the course direction picks the evasion side', () => {
    const sideAfterEvading = (driftSide) => {
      const v = makeElement('vertical', 0.6);
      const sim = makeSim([v], {
        canRefuse: () => false,
        tuning: { ...TUNING, refusal: { ...TUNING.refusal, driftSide } },
      });
      // course drifts toward +t (15°) but meets the obstacle left of the center (-1 m)
      placeBefore(sim, v, 8, { speed: S.trotMedium, angle: 15 * DEG, crossing: -1 });
      drive(sim, TROT, { maxT: 5 });
      return Math.sign(toLocal(v, sim.horse.x, sim.horse.z).across);
    };
    expect(sideAfterEvading(TUNING.refusal.driftSide)).toBe(1);
    expect(sideAfterEvading(1)).toBe(-1);
  });

  it('jump.railChoice.firstProbability picks the rail in the middle of the oxer zone', () => {
    const speed = 4.8; // below the target range: risk > 0 although the horse is in the zone
    const railFor = (firstProbability, draw) => {
      const o = makeElement('oxer', 0.85, { id: 'o', spread: 0.7 });
      let calls = 0;
      // first draw: the knockdown (always), second draw: the rail choice
      const rng = () => (calls++ === 0 ? 0 : draw);
      const sim = makeSim([o], {
        rng,
        tuning: { ...TUNING, jump: { ...TUNING.jump, railChoice: { firstProbability } } },
      });
      const z = zoneForElement(o, speed, TUNING);
      const aim = (z.near + z.far) / 2;
      placeBefore(sim, o, aim + 0.5, { speed, gallop: true });
      const { events } = drive(sim, pressAt(CANTER, aim), { maxT: 4 });
      return ofType(events, 'railDown')[0]?.rail;
    };
    expect(railFor(0.5, 0.4)).toBe(0);
    expect(railFor(0.5, 0.6)).toBe(1);
    expect(railFor(0.9, 0.6)).toBe(0);
    expect(railFor(0.1, 0.6)).toBe(1);
  });
});

describe('Refusal stop and lock details', () => {
  it('the refusal stop leaves the horse a visible distance in front of the pole', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: 1.2 });
    drive(sim, TROT, { maxT: 8, until: (s) => s.horse.refusal === null && s.horse.speed === 0 });
    const distance = -toLocal(v, sim.horse.x, sim.horse.z).along;
    expect(distance).toBeGreaterThanOrEqual(0.35);
    expect(distance).toBeLessThan(1);
  });

  it('the lock is released by the same distance measure as the approach', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 6, { speed: S.trotMedium });
    drive(sim, TROT, { maxT: 3, until: (s) => s.horse.refusal === null && s.horse.speed === 0 });
    // back off 5 m, then ride sideways far beyond 12 m from the center, but along the
    // approach axis always closer than the approach distance
    turnInPlace(sim, Math.PI);
    drive(sim, { throttle: 1 }, { until: (s) => s.horse.z < -5, maxT: 20 });
    brakeToHalt(sim);
    turnInPlace(sim, Math.PI / 2);
    drive(sim, { throttle: 1 }, { until: (s) => s.horse.x > 13, maxT: 20 });
    brakeToHalt(sim);
    turnInPlace(sim, -Math.PI / 2);
    drive(sim, { throttle: 1 }, { until: (s) => s.horse.x < 0.2, maxT: 20 });
    brakeToHalt(sim);
    turnInPlace(sim, 0);
    drive(sim, { throttle: 1 }, { until: (s) => s.horse.speed >= S.trotMedium, maxT: 5 });
    const { events } = drive(sim, TROT, { maxT: 8 });
    expect(ofType(events, 'refusal')).toHaveLength(0);
    expect(ofType(events, 'swerve')).toHaveLength(1);
  });
});

describe('Space buffer while landing', () => {
  const center = (el) => {
    const z = zoneForElement(el, 5.8, TUNING);
    return (z.near + z.far) / 2;
  };

  /** Jumps `a` at canter and returns the z of the horse at landing (probe run). */
  function landingZ(a) {
    const probe = makeSim([a]);
    placeBefore(probe, a, center(a), { speed: 5.8, gallop: true });
    drive(probe, pressAt(CANTER, center(a)), {
      maxT: 4,
      until: (s, ev) => ofType(ev, 'landed').length > 0,
    });
    return probe.horse.z;
  }

  /** Space for `a` in its zone, then once more shortly before landing. */
  function pressTwice(a) {
    let first = false;
    let second = false;
    return (s) => {
      const jump = s.horse.jump;
      if (!first) {
        if (!jump && s.approach?.elementId === 'a' && s.approach.distance <= center(a)) {
          first = true;
          return { ...CANTER, jump: true };
        }
      } else if (!second && jump?.phase === 'landing' && jump.progress > 0.5) {
        second = true;
        return { ...CANTER, jump: true };
      }
      return CANTER;
    };
  }

  const pair = () => {
    const a = makeElement('vertical', 0.7, { id: 'a' });
    const b0 = makeElement('vertical', 0.7, { id: 'b' });
    // b lies so that it is in the middle of its takeoff zone at the moment of landing
    const b = { ...b0, z: landingZ(a) + center(b0) };
    return { a, b };
  };

  it('a press shortly before landing is carried over and jumps the next obstacle', () => {
    const { a, b } = pair();
    const sim = makeSim([a, b]);
    placeBefore(sim, a, center(a), { speed: 5.8, gallop: true });
    const { events } = drive(sim, pressTwice(a), { maxT: 3 });
    const takes = ofType(events, 'takeoff');
    expect(takes.map((e) => e.elementId)).toEqual(['a', 'b']);
    expect(takes[1].self).toBe(false);
  });

  it('a carried press expires without a hop when no obstacle comes within reach', () => {
    const { a } = pair();
    const sim = makeSim([a]);
    placeBefore(sim, a, center(a), { speed: 5.8, gallop: true });
    const { events } = drive(sim, pressTwice(a), { maxT: 3 });
    expect(ofType(events, 'takeoff')).toHaveLength(1);
    expect(ofType(events, 'hop')).toHaveLength(0);
  });

  it('a press far before landing is not carried over', () => {
    const { a, b } = pair();
    const sim = makeSim([a, b]);
    placeBefore(sim, a, center(a), { speed: 5.8, gallop: true });
    let first = false;
    let second = false;
    const { events } = drive(
      sim,
      (s) => {
        const jump = s.horse.jump;
        if (!first && !jump && s.approach?.elementId === 'a' && s.approach.distance <= center(a)) {
          first = true;
          return { ...CANTER, jump: true };
        }
        if (first && !second && jump?.phase === 'takeoff') {
          second = true;
          return { ...CANTER, jump: true };
        }
        return CANTER;
      },
      { maxT: 3 },
    );
    // no buffered jump: b is only jumped by itself (self jump) at its last takeoff point
    const takes = ofType(events, 'takeoff');
    expect(takes[1].self).toBe(true);
  });
});

describe('Hop (rule 21)', () => {
  it('trot with no obstacle in reach: hop without counting', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0, speed: S.trotMedium });
    const ev = sim.step(1 / 60, { jump: true });
    expect(ev).toEqual([{ type: 'hop' }]);
    let maxY = 0;
    const { events } = drive(
      sim,
      {},
      {
        maxT: 1,
        onStep: (s) => {
          maxY = Math.max(maxY, s.horse.y);
        },
      },
    );
    expect(maxY).toBeGreaterThan(0.1);
    expect(sim.horse.hop).toBeNull();
    expect(ofType(events, 'landed')).toHaveLength(0);
    expect(sim.horse.speed).toBeCloseTo(S.trotMedium, 9);
  });

  it('canter with no obstacle in reach: hop', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0, speed: 5.8, gallop: true });
    const ev = sim.step(1 / 60, { gallop: true, jump: true });
    expect(ev).toEqual([{ type: 'hop' }]);
    expect(sim.horse.hop).not.toBeNull();
  });

  it('halt and walk: nothing', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0 });
    expect(sim.step(1 / 60, { jump: true })).toEqual([]);
    sim.reset({ x: 0, z: 0, heading: 0, speed: 1.5 });
    expect(sim.step(1 / 60, { jump: true })).toEqual([]);
  });

  it('obstacle in reach, gait not allowed: no hop', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 2, { speed: S.trotMedium });
    expect(sim.step(1 / 60, { jump: true })).toEqual([]);
  });

  it('obstacle in reach, angle not allowed: no hop', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 2.5, { speed: 5.8, gallop: true, angle: 35 * DEG });
    expect(sim.step(1 / 60, { gallop: true, jump: true })).toEqual([]);
  });

  it('obstacle still out of reach: hop', () => {
    const v = makeElement('vertical', 0.6);
    const sim = makeSim([v]);
    placeBefore(sim, v, 9, { speed: 5.8, gallop: true });
    expect(sim.step(1 / 60, { gallop: true, jump: true })).toEqual([{ type: 'hop' }]);
  });
});

describe('Double combination', () => {
  for (const kind of ['vertical', 'oxer']) {
    it(`${kind}: a and b at canter with Space each in the zone, 2 counted jumps`, () => {
      const a = makeElement(kind, 0.8, { id: 'a', spread: 0.6 });
      const b = makeElement(kind, 0.8, { id: 'b', z: COMBI_DISTANCE, spread: 0.6 });
      const sim = makeSim([], {
        obstacles: [{ number: 5, elements: [a, b], directed: true }],
      });
      sim.reset({ x: 0, z: -20, heading: 0, speed: S.canterMedium, gallop: true });
      sim.step(1 / 60, { gallop: true });
      const pressedFor = new Set();
      const bApproachAfterLanding = [];
      const { events } = drive(
        sim,
        (s) => {
          const ap = s.approach;
          if (ap && !s.horse.jump && !pressedFor.has(ap.elementId)) {
            if (ap.distance <= atCenter(s, ap)) {
              pressedFor.add(ap.elementId);
              return { gallop: true, jump: true };
            }
          }
          return { gallop: true };
        },
        {
          until: (s) => s.horse.z > COMBI_DISTANCE + 4,
          onStep: (s, ev) => {
            if (ofType(ev, 'landed').some((e) => e.elementId === 'a')) {
              bApproachAfterLanding.push({ ...s.approach });
            }
          },
        },
      );
      expect(ofType(events, 'landed')).toEqual([
        { type: 'landed', elementId: 'a', dir: 1, knocked: false },
        { type: 'landed', elementId: 'b', dir: 1, knocked: false },
      ]);
      expect(ofType(events, 'takeoff').map((e) => e.risk)).toEqual([0, 0]);
      const zoneB = zoneForElement(b, S.canterMedium, TUNING);
      expect(bApproachAfterLanding[0].elementId).toBe('b');
      expect(bApproachAfterLanding[0].distance).toBeGreaterThan(zoneB.far);
    });
  }
});

describe('Determinism', () => {
  it('same seed, same inputs → same events', () => {
    const run = (seed) => {
      const v = makeElement('vertical', 0.8, { id: 'v' });
      const sim = makeSim([v], { seed });
      placeBefore(sim, v, 8, { speed: 7.5, gallop: true, angle: 20 * DEG });
      return drive(sim, pressAt(CANTER, 4), { maxT: 3 }).events;
    };
    const runs = [1, 2, 3, 4, 5].map(run);
    expect(run(1)).toEqual(runs[0]);
    expect(run(4)).toEqual(runs[3]);
  });

  it('defaults: runs without rules, rng and tuning', () => {
    const v = makeElement('vertical', 0.6);
    const sim = createRidingSim({ obstacles: obstaclesOf(v) });
    placeBefore(sim, v, 8, { speed: 5.8, gallop: true });
    const { events } = drive(sim, CANTER, { maxT: 3 });
    expect(ofType(events, 'landed')).toHaveLength(1);
  });
});

describe('Robustness', () => {
  it('random riding through a setup: never inside an obstacle, never outside the arena', () => {
    const els = [
      makeElement('cross', 0.45, { id: 'k', x: -10, z: -15 }),
      makeElement('vertical', 0.6, { id: 's', x: 10, z: -15, rot: Math.PI / 2 }),
      makeElement('oxer', 0.85, { id: 'o', x: -10, z: 15, rot: 0.4 }),
    ];
    const ca = makeElement('vertical', 0.7, { id: 'ca', x: 8, z: 10 });
    const cb = makeElement('oxer', 0.8, { id: 'cb', x: 8, z: 10 + COMBI_DISTANCE, spread: 0.6 });
    const all = [...els, ca, cb];
    const maxX = 20 - TUNING.horse.radius + 1e-9;
    const maxZ = 35 - TUNING.horse.radius + 1e-9;
    for (const seed of [1, 2, 3]) {
      const sim = makeSim([], {
        seed,
        obstacles: [
          ...els.map((e) => ({ number: null, elements: [e], directed: false })),
          { number: null, elements: [ca, cb], directed: false },
        ],
      });
      sim.reset({ x: 0, z: 0, heading: 0 });
      const rng = createRng(seed * 101);
      let input = {};
      let takeoffs = 0;
      let landed = 0;
      drive(
        sim,
        (_s, t) => {
          if (Math.round(t * 60) % 45 === 0) {
            input = {
              steer: rng() < 0.5 ? 0 : rng() * 2 - 1,
              throttle: rng() * 2 - 0.7,
              gallop: rng() < 0.6,
            };
          }
          return { ...input, jump: rng() < 0.03 };
        },
        {
          maxT: 120,
          onStep: (s, ev) => {
            takeoffs += ofType(ev, 'takeoff').length;
            landed += ofType(ev, 'landed').length;
            expect(Math.abs(s.horse.x)).toBeLessThanOrEqual(maxX);
            expect(Math.abs(s.horse.z)).toBeLessThanOrEqual(maxZ);
            for (const el of all) {
              if (s.horse.jump && s.horse.jump.elementId === el.id) continue;
              expect(insideBlock(s, el)).toBe(false);
            }
            expect(Number.isFinite(s.horse.heading)).toBe(true);
            // the random throttle can also rein the horse back (slowly)
            expect(s.horse.speed).toBeGreaterThanOrEqual(-TUNING.reinBack.maxSpeed - 1e-9);
            expect(s.horse.speed).toBeLessThanOrEqual(S.canterMax);
          },
        },
      );
      expect(landed).toBeGreaterThanOrEqual(takeoffs - 1);
      expect(landed).toBeLessThanOrEqual(takeoffs);
    }
  });
});

describe('Rein-back (rules 8, 9, 24)', () => {
  const R = TUNING.reinBack;
  const BACK = { throttle: -1 };
  const ARENA_HALF_LENGTH = ARENA.length / 2;

  /** Rear point (hindquarters) of the horse. */
  const rearOf = (h) => ({
    x: h.x - Math.sin(h.heading) * TUNING.horse.rearLength,
    z: h.z - Math.cos(h.heading) * TUNING.horse.rearLength,
  });
  const ext = (el) => blockExtents(el, TUNING);
  const NO_TROUBLE = ['takeoff', 'landed', 'refusal', 'swerve', 'hop', 'fenceStop', 'gallopEnded'];
  const noTrouble = (events) => {
    for (const type of NO_TROUBLE) expect(ofType(events, type)).toEqual([]);
  };

  it('waits a short pause in halt, then walks backwards with gait back', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0 });
    drive(sim, BACK, { maxT: R.delayS - 0.05 });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
    drive(sim, BACK, { maxT: 0.2 });
    expect(sim.horse.speed).toBeLessThan(0);
    expect(sim.horse.gait).toBe('back');
    expect(sim.horse.z).toBeLessThan(0);
    expect(sim.horse.x).toBeCloseTo(0, 9);
  });

  it('backs along the reverse of the heading, slower than the walk', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 90 * DEG });
    drive(sim, BACK, { maxT: 4 });
    expect(sim.horse.speed).toBeCloseTo(-R.maxSpeed, 9);
    expect(sim.horse.x).toBeLessThan(-1);
    expect(sim.horse.z).toBeCloseTo(0, 6);
    expect(R.maxSpeed).toBeLessThan(S.walkMax);
  });

  it('stops when S is released', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0 });
    drive(sim, BACK, { maxT: 2 });
    expect(sim.horse.gait).toBe('back');
    drive(sim, {}, { maxT: 1 });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
    const z = sim.horse.z;
    drive(sim, {}, { maxT: 1 });
    expect(sim.horse.z).toBe(z);
  });

  it('W ends it and the horse walks off forwards', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0 });
    drive(sim, BACK, { maxT: 2 });
    sim.step(DT, { throttle: 1 });
    expect(sim.horse.speed).toBeGreaterThanOrEqual(0);
    expect(sim.horse.gait).not.toBe('back');
    const zBack = sim.horse.z;
    drive(sim, { throttle: 1 }, { maxT: 2 });
    expect(sim.horse.z).toBeGreaterThan(zBack);
  });

  it('gallop ends it', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0 });
    drive(sim, BACK, { maxT: 2 });
    sim.step(DT, { throttle: -1, gallop: true });
    expect(sim.horse.gait).toBe('canter');
    expect(sim.horse.speed).toBeGreaterThanOrEqual(0);
  });

  it('can be steered while backing, the horse still moves backwards', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0 });
    drive(sim, BACK, { maxT: 1 });
    const heading = sim.horse.heading;
    drive(sim, { throttle: -1, steer: 1 }, { maxT: 1 });
    expect(Math.abs(wrapAngle(sim.horse.heading - heading))).toBeGreaterThan(0.3);
    expect(sim.horse.gait).toBe('back');
    expect(sim.horse.z).toBeLessThan(0);
    expect(Math.abs(sim.horse.x)).toBeGreaterThan(0.01);
  });

  it('braking from a walk with S stops first; backing starts only after the pause', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0, speed: 1.2 });
    let backedWhileMoving = false;
    drive(sim, BACK, {
      maxT: 2,
      onStep: (s) => {
        if (s.horse.gait === 'back' && s.horse.z > 0.001 && s.horse.speed > 0) {
          backedWhileMoving = true;
        }
      },
    });
    expect(backedWhileMoving).toBe(false);
    expect(sim.horse.gait).toBe('back');
  });

  it('Space does not jump or hop while backing', () => {
    const cross = makeElement('cross', 0.45, { id: 'c' });
    const sim = makeSim([cross]);
    placeBefore(sim, cross, 1.5);
    expect(sim.zoneFor('c', 1, 2).reach).toBeGreaterThan(1.5);
    const { events } = drive(
      sim,
      { throttle: -1, jump: true },
      {
        maxT: 4,
        onStep: (s) => {
          expect(s.horse.jump).toBeNull();
          expect(s.horse.hop).toBeNull();
          expect(s.horse.y).toBe(0);
        },
      },
    );
    expect(sim.horse.gait).toBe('back');
    noTrouble(events);
  });

  it('a Space pressed just before the backing starts is not carried into it', () => {
    const cross = makeElement('cross', 0.45, { id: 'c' });
    const sim = makeSim([cross]);
    placeBefore(sim, cross, 1.5);
    sim.step(DT, { throttle: -1, jump: true });
    const { events } = drive(sim, BACK, { maxT: 2 });
    noTrouble(events);
  });

  it('backing away from an obstacle triggers no refusal, swerve or takeoff', () => {
    const cross = makeElement('cross', 0.45, { id: 'c' });
    const sim = makeSim([cross]);
    // Walk up to it, brake (the obstacle is armed) and keep S held
    placeBefore(sim, cross, 3, { speed: 1 });
    const { events } = drive(sim, BACK, { maxT: 6 });
    noTrouble(events);
    expect(sim.horse.gait).toBe('back');
    expect(sim.approach).toBeNull();
  });

  it('backing very close to an obstacle front causes no events either', () => {
    const cross = makeElement('cross', 0.45, { id: 'c' });
    const sim = makeSim([cross]);
    placeBefore(sim, cross, 0.4);
    const { events } = drive(sim, BACK, { maxT: 4 });
    noTrouble(events);
    expect(toLocal(cross, sim.horse.x, sim.horse.z).along).toBeLessThan(-0.4);
  });

  it('riding forward at the obstacle works as before after backing off', () => {
    const cross = makeElement('cross', 0.45, { id: 'c' });
    const sim = makeSim([cross]);
    placeBefore(sim, cross, 1);
    drive(sim, BACK, { maxT: 3 });
    drive(sim, {}, { maxT: 1 });
    expect(sim.horse.gait).toBe('halt');
    const { events } = drive(sim, { throttle: 1 }, { until: (s) => s.horse.refusal, maxT: 10 });
    // a walking horse is not allowed to jump: a normal refusal, not a stuck state
    expect(ofType(events, 'refusal').length + ofType(events, 'takeoff').length).toBeGreaterThan(0);
  });

  it('the fence holds the hindquarters: no rear point outside, no fence stop, stays stopped', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 30, heading: Math.PI });
    const { events } = drive(sim, BACK, {
      maxT: 20,
      onStep: (s) => {
        expect(rearOf(s.horse).z).toBeLessThanOrEqual(
          ARENA_HALF_LENGTH - TUNING.horse.rearMargin + 1e-9,
        );
      },
    });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
    expect(rearOf(sim.horse).z).toBeGreaterThan(ARENA_HALF_LENGTH - TUNING.horse.rearMargin - 0.1);
    noTrouble(events);
    // S still held: it keeps standing instead of jittering against the fence
    const z = sim.horse.z;
    drive(sim, BACK, { maxT: 2 });
    expect(sim.horse.z).toBe(z);
    expect(sim.horse.speed).toBe(0);
  });

  it('can back away from the fence again after releasing S and pressing it anew', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 30, heading: Math.PI });
    drive(sim, BACK, { maxT: 20 });
    expect(sim.horse.speed).toBe(0);
    drive(sim, {}, { maxT: 0.1 });
    turnInPlace(sim, 0);
    const z = sim.horse.z;
    drive(sim, BACK, { maxT: 2 });
    expect(sim.horse.z).toBeLessThan(z - 0.2);
    expect(rearOf(sim.horse).z).toBeLessThanOrEqual(
      ARENA_HALF_LENGTH - TUNING.horse.rearMargin + 1e-9,
    );
  });

  it('an obstacle behind the horse stops it before the hindquarters reach it', () => {
    const v = makeElement('vertical', 0.6, { id: 'v' });
    const sim = makeSim([v]);
    // facing −z, obstacle in the back (+z side)
    sim.reset({ x: 0, z: -6, heading: Math.PI });
    const ext = blockExtents(v, TUNING);
    const { events } = drive(sim, BACK, {
      maxT: 30,
      onStep: (s) => {
        const rear = rearOf(s.horse);
        const p = toLocal(v, rear.x, rear.z);
        const inside =
          Math.abs(p.along) < ext.along - 1e-6 && Math.abs(p.across) < ext.across - 1e-6;
        expect(inside).toBe(false);
      },
    });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
    const rear = rearOf(sim.horse);
    expect(Math.abs(toLocal(v, rear.x, rear.z).along)).toBeLessThan(
      (v.spread || 0) / 2 + R.rearClearance + 0.1,
    );
    noTrouble(events);
    // and it stays there while S is held
    const z = sim.horse.z;
    drive(sim, BACK, { maxT: 2 });
    expect(sim.horse.z).toBe(z);
  });

  it('while backing the rear point keeps the rear clearance from the pole (tail does not clip)', () => {
    const v = makeElement('vertical', 0.6, { id: 'v' });
    const sim = makeSim([v]);
    sim.reset({ x: 0, z: -6, heading: Math.PI });
    const minAlong = (v.spread || 0) / 2 + R.rearClearance;
    drive(sim, BACK, {
      maxT: 30,
      onStep: (s) => {
        const rear = rearOf(s.horse);
        const p = toLocal(v, rear.x, rear.z);
        const inside = Math.abs(p.along) < minAlong - 1e-6 && Math.abs(p.across) < ext(v).across;
        expect(inside).toBe(false);
      },
    });
    expect(sim.horse.speed).toBe(0);
    const rear = rearOf(sim.horse);
    expect(Math.abs(toLocal(v, rear.x, rear.z).along)).toBeGreaterThanOrEqual(minAlong - 1e-6);
    // the clearance exceeds the front margin: the tail reaches further back than the front
    expect(R.rearClearance).toBeGreaterThan(TUNING.horse.frontMargin);
  });

  it('an obstacle behind a turning horse also holds the hindquarters back', () => {
    const v = makeElement('vertical', 0.6, { id: 'v' });
    const sim = makeSim([v]);
    sim.reset({ x: 0, z: -4, heading: Math.PI });
    const ext = blockExtents(v, TUNING);
    drive(
      sim,
      { throttle: -1, steer: 1 },
      {
        maxT: 30,
        onStep: (s) => {
          if (s.horse.speed >= 0) return;
          const rear = rearOf(s.horse);
          const p = toLocal(v, rear.x, rear.z);
          const inside =
            Math.abs(p.along) < ext.along - 1e-6 && Math.abs(p.across) < ext.across - 1e-6;
          expect(inside).toBe(false);
        },
      },
    );
  });

  it('right after a landing the hindquarters may still be over the obstacle: no backing through it', () => {
    const v = makeElement('vertical', 0.6, { id: 'v' });
    const sim = makeSim([v]);
    // facing +z, the reference point 1.5 m behind the obstacle: the rear point is inside it
    sim.reset({ x: 0, z: TUNING.horse.rearLength, heading: 0 });
    const { events } = drive(sim, BACK, { maxT: 2 });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.z).toBeCloseTo(TUNING.horse.rearLength, 6);
    noTrouble(events);
    // turned around, backing away from the obstacle works
    sim.reset({ x: 0, z: TUNING.horse.rearLength, heading: Math.PI });
    drive(sim, BACK, { maxT: 2 });
    expect(sim.horse.z).toBeGreaterThan(TUNING.horse.rearLength + 0.2);
  });

  it('reset into a negative speed gives the back gait', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0, speed: -0.3 });
    expect(sim.horse.gait).toBe('back');
  });

  it('never moves the horse into an obstacle while backing at random (stress)', () => {
    const els = [
      makeElement('cross', 0.45, { id: 'k', x: -3, z: -3 }),
      makeElement('oxer', 0.85, { id: 'o', x: 3, z: 3, rot: 0.6 }),
    ];
    const sim = makeSim(els);
    const rng = createRng(77);
    sim.reset({ x: 0, z: 0, heading: 0 });
    let input = BACK;
    drive(
      sim,
      (_s, t) => {
        if (Math.round(t * 60) % 40 === 0) input = { throttle: -1, steer: rng() * 2 - 1 };
        return input;
      },
      {
        maxT: 120,
        onStep: (s) => {
          for (const el of els) {
            expect(insideBlock(s, el)).toBe(false);
            // a standing horse turning on the spot may swing its rear past an obstacle
            if (s.horse.speed >= 0) continue;
            const rear = rearOf(s.horse);
            const ext = blockExtents(el, TUNING);
            const p = toLocal(el, rear.x, rear.z);
            const rearInside =
              Math.abs(p.along) < ext.along - 1e-6 && Math.abs(p.across) < ext.across - 1e-6;
            expect(rearInside).toBe(false);
          }
        },
      },
    );
  });
});

describe('Standing poles announced to the view (rule 23, SRT-018)', () => {
  /** The `poles` of horse.jump at every step of a jump: [{ along, top, rail }] per frame. */
  function polesDuring(el, rng) {
    const sim = makeSim([el], { rng });
    const z = zoneForElement(el, 5.8, TUNING);
    placeBefore(sim, el, z.reach - 0.05, { speed: 5.8, gallop: true });
    const frames = [];
    const events = [];
    let taken = false;
    drive(sim, () => ({ gallop: true, jump: !taken }), {
      maxT: 8,
      onStep: (s, ev) => {
        events.push(...ev);
        if (s.horse.jump) taken = true;
        if (s.horse.jump) frames.push({ poles: s.horse.poles });
      },
    });
    return { frames, events };
  }

  it('lists the upper poles with their position ahead of the horse and their top', () => {
    const el = makeElement('oxer', 0.7, { id: 'o', spread: 0.7 });
    const { frames } = polesDuring(el, () => 0.999);
    expect(frames.length).toBeGreaterThan(10);
    const first = frames[0].poles;
    expect(first).toHaveLength(2);
    for (const p of first) expect(p.top).toBeCloseTo(0.7, 5);
    // the rails are 0.7 m apart, the nearer one is closer ahead
    expect(first[1].along - first[0].along).toBeCloseTo(0.7, 5);
    expect(first[0].along).toBeGreaterThan(0.3);
    // while the horse moves on, the poles come closer and pass behind it
    const rail0 = (f) => f.poles.find((p) => p.rail === 0);
    expect(rail0(frames.findLast((f) => rail0(f))).along).toBeLessThan(-1);
    for (let i = 1; i < frames.length; i++) {
      if (rail0(frames[i]) && rail0(frames[i - 1]))
        expect(rail0(frames[i]).along).toBeLessThan(rail0(frames[i - 1]).along);
    }
  });

  it('the poles are listed in the approach too, before the jump starts', () => {
    const el = makeElement('cross', 0.45, { id: 'c' });
    const sim = makeSim([el], { rng: () => 0.999 });
    placeBefore(sim, el, 3, { speed: S.trotMax });
    sim.step(DT, {});
    expect(sim.horse.jump).toBeNull();
    expect(sim.horse.poles).toHaveLength(1);
    expect(sim.horse.poles[0].along).toBeGreaterThan(2.5);
    expect(sim.horse.poles[0].along).toBeLessThan(3.1);
  });

  it('a pole that has fallen is not listed any more, the others stay', () => {
    const el = makeElement('oxer', 0.7, { id: 'o', spread: 0.7 });
    const { frames, events } = polesDuring(el, () => 0);
    expect(ofType(events, 'railDown')).toHaveLength(1);
    const counts = new Set(frames.map((f) => f.poles.length));
    expect(counts.has(2)).toBe(true);
    expect(counts.has(1)).toBe(true);
    expect(Math.max(...counts)).toBe(2);
    expect(frames.some((f) => f.poles.some((p) => p.falls))).toBe(true);
  });
});

describe('Poles tell the view whether a nearby take-off stays clean (rule 23, SRT-018)', () => {
  const speed = 5.8;
  const el = makeElement('vertical', 0.7, { id: 'k' });
  const z = zoneForElement(el, speed, TUNING);

  /** Rides to the press at `distance`; returns the keepClear flag in the frame of the press. */
  function pressAtDistance(rng, distance) {
    const sim = makeSim([el], { rng });
    placeBefore(sim, el, distance + 1.5, { speed, gallop: true });
    let flag = null;
    const input = pressAt(CANTER, distance);
    const { events } = drive(
      sim,
      (s, t) => {
        const i = input(s, t);
        if (i.jump) flag = s.horse.poles[0].keepClear;
        return i;
      },
      { maxT: 4 },
    );
    return { flag, knocked: ofType(events, 'landed')[0].knocked };
  }

  it('is true in the whole approach for a roll that never knocks', () => {
    const sim = makeSim([el], { rng: () => 0.9999 });
    placeBefore(sim, el, z.far + 3, { speed, gallop: true });
    const flags = [];
    drive(sim, CANTER, {
      maxT: 1.2,
      onStep: (s) => {
        if (!s.horse.jump && s.horse.poles.length) flags.push(s.horse.poles[0].keepClear);
      },
    });
    expect(flags.length).toBeGreaterThan(10);
    expect(flags.every((f) => f === true)).toBe(true);
  });

  it('turns false before the last take-off point for a roll that knocks there, and stays true in the zone', () => {
    const sim = makeSim([el], { rng: () => 0 });
    placeBefore(sim, el, z.far + 3, { speed, gallop: true });
    const seen = [];
    drive(sim, CANTER, {
      maxT: 1.5,
      onStep: (s) => {
        const a = s.approach;
        if (!s.horse.jump && a && s.horse.poles.length) {
          seen.push({ d: a.distance, clean: s.horse.poles[0].keepClear });
        }
      },
    });
    // inside the zone the risk is 0: nothing to keep off
    expect(seen.filter((f) => f.d > z.near + 0.5 && f.d < z.far).every((f) => f.clean)).toBe(true);
    expect(seen.some((f) => f.d < z.near - 0.05 && !f.clean)).toBe(true);
  });

  it('is true while a jump runs', () => {
    const sim = makeSim([el], { rng: () => 0 });
    placeBefore(sim, el, z.reach - 0.05, { speed, gallop: true });
    const flags = [];
    drive(sim, (s) => ({ gallop: true, jump: !s.horse.jump }), {
      maxT: 2,
      onStep: (s) => {
        if (s.horse.jump) flags.push(...s.horse.poles.map((p) => p.keepClear));
      },
    });
    expect(flags.length).toBeGreaterThan(10);
    expect(flags.every((f) => f === true)).toBe(true);
  });

  it('matches the outcome: a take-off from where the flag is true is clean', () => {
    let clean = 0;
    let falseFlags = 0;
    let knockedAtFalse = 0;
    for (let seed = 1; seed <= 120; seed++) {
      for (const distance of [z.near - 0.35, z.near - 0.2, z.near - 0.05, z.center]) {
        const { flag, knocked } = pressAtDistance(createRng(seed), distance);
        if (flag) {
          expect(knocked).toBe(false);
          clean++;
        } else {
          // false only means "a take-off a little closer would knock"; the take-off itself may
          // still be clean (the roll between the two risks)
          falseFlags++;
          if (knocked) knockedAtFalse++;
        }
      }
    }
    expect(clean).toBeGreaterThan(100);
    expect(falseFlags).toBeGreaterThan(20);
    expect(knockedAtFalse).toBeGreaterThan(0);
  });
});

describe('Landing behind a pole that stays up (rule 23, SRT-018)', () => {
  /** Where (m behind the rear pole) the horse is when it lands after a jump at `rng`. */
  function landedBehindRear(el, rng, distance) {
    const sim = makeSim([el], { rng });
    const speed = 5.8;
    placeBefore(sim, el, distance + 1.5, { speed, gallop: true });
    let at = null;
    drive(sim, pressAt(CANTER, distance), {
      maxT: 6,
      onStep: (s, ev) => {
        if (ev.some((e) => e.type === 'landed')) {
          at = toLocal(el, s.horse.x, s.horse.z).along - (el.spread || 0) / 2;
        }
      },
    });
    return at;
  }

  it('a knocked oxer (front pole falls, rear pole stands) lands as far behind the rear pole as a clean jump', () => {
    const el = makeElement('oxer', 0.7, { spread: 0.7 });
    const z = zoneForElement(el, 5.8, TUNING);
    const clean = landedBehindRear(el, () => 0.9999, z.near - 0.1);
    const knocked = landedBehindRear(el, () => 0, z.near - 0.1);
    expect(clean).toBeGreaterThanOrEqual(TUNING.jump.flight.landMin - 0.15);
    expect(knocked).toBeGreaterThanOrEqual(clean - 0.05);
  });

  it('a knocked vertical lands at the short knocked distance (nothing stands behind the pole)', () => {
    const el = makeElement('vertical', 0.7);
    const z = zoneForElement(el, 5.8, TUNING);
    const clean = landedBehindRear(el, () => 0.9999, z.near - 0.1);
    const knocked = landedBehindRear(el, () => 0, z.near - 0.1);
    expect(knocked).toBeLessThan(clean - 0.5);
  });
});

describe('The knock number of an approach (rule 18, SRT-018)', () => {
  const el = makeElement('vertical', 0.7, { id: 'n' });
  const z = zoneForElement(el, 5.8, TUNING);

  it('turning away and coming back draws a new number', () => {
    const rng = countingRng(3);
    const sim = makeSim([el], { rng });
    placeBefore(sim, el, z.far + 3, { speed: 0 });
    drive(sim, {}, { maxT: 0.2 });
    expect(rng.calls).toBe(1);
    turnInPlace(sim, Math.PI);
    drive(sim, {}, { maxT: 0.2 });
    expect(rng.calls).toBe(1);
    turnInPlace(sim, 0);
    drive(sim, {}, { maxT: 0.2 });
    expect(rng.calls).toBe(2);
  });

  it('a refusal stop keeps the number while the horse still faces the obstacle', () => {
    const rng = countingRng(3);
    const sim = makeSim([el], { rng });
    // trot at a vertical: refused for the gait at the last take-off point
    placeBefore(sim, el, z.far + 3, { speed: 3 });
    const { events } = drive(sim, TROT, {
      maxT: 6,
      until: (s) => s.horse.refusal === null && s.horse.speed === 0 && s.horse.z !== 0,
    });
    expect(ofType(events, 'refusal')).toHaveLength(1);
    expect(rng.calls).toBe(1);
    // reining back to beyond the last point and facing it again keeps the same number
    drive(sim, { throttle: -1 }, { maxT: 2 });
    drive(sim, {}, { maxT: 1 });
    expect(rng.calls).toBe(1);
  });

  it('a horse that comes into the approach inside the last take-off point draws at the take-off', () => {
    const rng = countingRng(3);
    const sim = makeSim([el], { rng });
    placeBefore(sim, el, (z.near + z.lastPoint) / 2, { speed: 5.8, gallop: true });
    expect(rng.calls).toBe(0);
    const { events } = drive(sim, (s) => ({ gallop: true, jump: !s.horse.jump }), { maxT: 3 });
    expect(ofType(events, 'takeoff')).toHaveLength(1);
    expect(rng.calls).toBe(1); // the number, drawn at the take-off
  });

  it('reset clears the number: a new ride draws again', () => {
    const rng = countingRng(3);
    const sim = makeSim([el], { rng });
    placeBefore(sim, el, z.far + 3, { speed: 0 });
    drive(sim, {}, { maxT: 0.2 });
    expect(rng.calls).toBe(1);
    placeBefore(sim, el, z.far + 3, { speed: 0 });
    drive(sim, {}, { maxT: 0.2 });
    expect(rng.calls).toBe(2);
  });
});

describe('Concentrate feed in the ride (R47, rules 18, 21, 23)', () => {
  const boosted = tuningForBoost();
  const f = TUNING.boost.speedFactor;

  // One jump from the middle of the take-off zone at `share` of the target range of the tuning;
  // `u` is the fixed knock number. Returns the events, the highest point and the fallen pole.
  function jumpAt(tuning, u, { share = 0.5, kind = 'vertical', height = 0.8 } = {}) {
    const el = makeElement(kind, height, { id: 'e' });
    const band = speedBand(el, tuning);
    const speed = band.min + share * (band.max - band.min);
    const sim = makeSim([el], { rng: () => u, tuning });
    const zone = zoneForElement(el, speed, tuning);
    placeBefore(sim, el, zone.center, { speed, gallop: true });
    let maxY = 0;
    const { events } = drive(
      sim,
      { gallop: true, jump: true },
      {
        maxT: 4,
        onStep: (s) => {
          maxY = Math.max(maxY, s.horse.y);
        },
      },
    );
    return { events, maxY, el };
  }

  it('a clean jump flies higher by the extra height, from every height', () => {
    for (const height of [0.45, 0.8, 1.05]) {
      const plain = jumpAt(TUNING, 0.999, { height });
      const high = jumpAt(boosted, 0.999, { height });
      expect(ofType(plain.events, 'railDown')).toHaveLength(0);
      expect(ofType(high.events, 'railDown')).toHaveLength(0);
      expect(high.maxY - plain.maxY).toBeCloseTo(TUNING.boost.extraClearanceM, 2);
    }
  });

  it('a knocked jump touches the pole as before', () => {
    // faster than the target range: a risk above 0, so the knock number 0 knocks
    const plain = jumpAt(TUNING, 0, { share: 1.4 });
    const high = jumpAt(boosted, 0, { share: 1.4 });
    expect(ofType(plain.events, 'railDown')).toHaveLength(1);
    expect(ofType(high.events, 'railDown')).toHaveLength(1);
    expect(high.maxY).toBeCloseTo(plain.maxY, 2);
  });

  it('the same place in the target range gives the same result for the same knock number', () => {
    for (const share of [0, 0.5, 1]) {
      for (const u of [0, 0.3, 0.999]) {
        const plain = jumpAt(TUNING, u, { share });
        const high = jumpAt(boosted, u, { share });
        expect(ofType(high.events, 'railDown').length).toBe(
          ofType(plain.events, 'railDown').length,
        );
        expect(ofType(high.events, 'refusal').length).toBe(ofType(plain.events, 'refusal').length);
        expect(ofType(high.events, 'landed').length).toBe(ofType(plain.events, 'landed').length);
      }
    }
  });

  it('the hop is higher by the extra height', () => {
    const peak = (tuning) => {
      const sim = makeSim([], { tuning });
      sim.reset({ x: 0, z: 0, heading: 0, speed: S.trotMedium });
      sim.step(1 / 60, { jump: true });
      let maxY = 0;
      drive(
        sim,
        {},
        {
          maxT: 1,
          onStep: (s) => {
            maxY = Math.max(maxY, s.horse.y);
          },
        },
      );
      return maxY;
    };
    expect(peak(boosted) - peak(TUNING)).toBeCloseTo(TUNING.boost.extraClearanceM, 2);
  });

  it('a pony gets the same effect', () => {
    const pony = tuningForSize('pony');
    const high = tuningForBoost(pony);
    const a = jumpAt(pony, 0.999);
    const b = jumpAt(high, 0.999);
    expect(b.maxY - a.maxY).toBeCloseTo(TUNING.boost.extraClearanceM, 2);
    expect(f).toBeGreaterThan(1);
  });
});
