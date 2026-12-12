import { describe, expect, it } from 'vitest';
import { tuningForBoost } from './boost-tuning.js';
import { TUNING, ARENA } from './tuning.js';
import { forwardOf, wrapAngle } from './geometry.js';
import { gaitForSpeed, maxTurnRate } from './movement.js';
import { createRng } from './rng.js';
import { DEG, DT, drive, makeSim, ofType } from '../../../tests/support/sim-utils.js';

const S = TUNING.speeds;

/** Turn radius (m) at full steering lock. */
const turnRadius = (speed, tuning) => speed / maxTurnRate(speed, tuning);

describe('Gait from speed (rule 9)', () => {
  it('maps halt, walk and trot by speed, gallop is always canter', () => {
    expect(gaitForSpeed(0, false, S)).toBe('halt');
    expect(gaitForSpeed(0.1, false, S)).toBe('halt');
    expect(gaitForSpeed(1.0, false, S)).toBe('walk');
    expect(gaitForSpeed(S.walkMax, false, S)).toBe('walk');
    expect(gaitForSpeed(S.walkMax + 0.1, false, S)).toBe('trot');
    expect(gaitForSpeed(S.trotMax, false, S)).toBe('trot');
    expect(gaitForSpeed(0, true, S)).toBe('canter');
  });

  it('negative speed is the rein-back gait (rule 9)', () => {
    expect(gaitForSpeed(-0.01, false, S)).toBe('back');
    expect(gaitForSpeed(-TUNING.reinBack.maxSpeed, false, S)).toBe('back');
  });
});

describe('Speed (rules 8–10)', () => {
  it('W increases speed continuously through walk up to trot and never beyond trotMax', () => {
    const sim = makeSim([]);
    const gaits = new Set();
    drive(sim, { throttle: 1 }, { maxT: 6, onStep: (s) => gaits.add(s.horse.gait) });
    expect([...gaits]).toEqual(['halt', 'walk', 'trot']);
    expect(sim.horse.speed).toBeCloseTo(S.trotMax, 6);
  });

  it('S brakes to a halt (speed 0)', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0, speed: 3 });
    // S held on: it brakes to a halt first (the rein-back only follows after its pause)
    drive(sim, { throttle: -1 }, { maxT: 3, until: (s) => s.horse.speed === 0 });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
  });

  it('speed is kept without input', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -20, heading: 0, speed: 2.5 });
    drive(sim, {}, { maxT: 2 });
    expect(sim.horse.speed).toBeCloseTo(2.5, 9);
    expect(sim.horse.gait).toBe('trot');
  });

  it('rate is proportional to the deflection (joystick)', () => {
    const a = makeSim([]);
    const b = makeSim([]);
    drive(a, { throttle: 1 }, { maxT: 0.5 });
    drive(b, { throttle: 0.5 }, { maxT: 0.5 });
    expect(b.horse.speed / a.horse.speed).toBeCloseTo(0.5, 2);
  });

  it('gallop: gait is canter immediately, gentle acceleration to at least canterMin', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -30, heading: 0, speed: 2 });
    sim.step(1 / 60, { gallop: false });
    sim.step(1 / 60, { gallop: true });
    expect(sim.horse.gait).toBe('canter');
    expect(sim.horse.gallop).toBe(true);
    expect(sim.horse.speed).toBeLessThan(2.2);
    drive(sim, { gallop: true }, { maxT: 1.5 });
    expect(sim.horse.speed).toBeCloseTo(S.canterMin, 6);
  });

  it('W/S control the canter speed within [canterMin, canterMax]', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -34, heading: 0, speed: S.canterMin, gallop: true });
    drive(sim, { gallop: true, throttle: 1 }, { maxT: 2 });
    expect(sim.horse.speed).toBeCloseTo(S.canterMax, 6);
    drive(sim, { gallop: true, throttle: -1 }, { maxT: 3 });
    expect(sim.horse.speed).toBeCloseTo(S.canterMin, 6);
    expect(sim.horse.gait).toBe('canter');
  });

  it('gallop off: trot, speed drops gently to working trot', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -34, heading: 0, speed: 7, gallop: true });
    sim.step(1 / 60, { gallop: false });
    expect(sim.horse.gallop).toBe(false);
    expect(sim.horse.gait).toBe('trot');
    expect(sim.horse.speed).toBeGreaterThan(6.5);
    drive(sim, {}, { maxT: 3 });
    expect(sim.horse.speed).toBeCloseTo(S.trotMedium, 6);
    expect(sim.horse.gait).toBe('trot');
  });

  it('gallop ended during the strike-off (below trotMin): back to trot, not to a walk', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -30, heading: 0 });
    sim.step(DT, { gallop: false });
    drive(sim, { gallop: true }, { maxT: 0.3 });
    expect(sim.horse.gallop).toBe(true);
    expect(sim.horse.speed).toBeLessThan(S.trotMin);
    sim.step(DT, { gallop: false });
    expect(sim.horse.gallop).toBe(false);
    drive(sim, {}, { maxT: 1 });
    expect(sim.horse.gait).toBe('trot');
    expect(sim.horse.speed).toBeCloseTo(S.trotMin, 6);
  });

  it('eases up to trot at the tuning rate (no jump in speed)', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -30, heading: 0 });
    sim.step(DT, { gallop: false });
    drive(sim, { gallop: true }, { maxT: 0.2 });
    const v0 = sim.horse.speed;
    sim.step(DT, { gallop: false });
    expect(sim.horse.speed - v0).toBeLessThanOrEqual(TUNING.control.gallopEndTrotUp * DT + 1e-9);
    expect(sim.horse.speed).toBeGreaterThan(v0);
  });

  it('ending the gallop from a halt after a very short press still reaches trot', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -30, heading: 0 });
    sim.step(DT, { gallop: false });
    sim.step(DT, { gallop: true });
    sim.step(DT, { gallop: false });
    drive(sim, {}, { maxT: 2 });
    expect(sim.horse.gait).toBe('trot');
  });

  it('S after the strike-off gallop ends brakes to a halt instead of trotting on', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -30, heading: 0 });
    sim.step(DT, { gallop: false });
    drive(sim, { gallop: true }, { maxT: 0.3 });
    // S held on: it brakes to a halt first (the rein-back only follows after its pause)
    drive(sim, { throttle: -1 }, { maxT: 2, until: (s) => s.horse.speed === 0 });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
  });

  it('a walking horse without gallop stays at its pace (no automatic trot)', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: -30, heading: 0, speed: 1.0 });
    drive(sim, {}, { maxT: 2 });
    expect(sim.horse.speed).toBeCloseTo(1.0, 9);
    expect(sim.horse.gait).toBe('walk');
  });

  it('after reset the horse only gallops after a fresh key press', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0 });
    sim.step(1 / 60, { gallop: true });
    expect(sim.horse.gallop).toBe(false);
    sim.step(1 / 60, { gallop: false });
    sim.step(1 / 60, { gallop: true });
    expect(sim.horse.gallop).toBe(true);
  });
});

describe('Steering (rules 8, 10, 22)', () => {
  it('turns on the spot at halt; right turns to the right', () => {
    const sim = makeSim([]);
    sim.reset({ x: 1, z: 2, heading: 0 });
    const right = { x: -1, z: 0 };
    drive(sim, { steer: 1 }, { maxT: 0.5 });
    expect(sim.horse.x).toBe(1);
    expect(sim.horse.z).toBe(2);
    expect(sim.horse.turnRate).toBeGreaterThan(0);
    const f = forwardOf(sim.horse.heading);
    expect(f.x * right.x + f.z * right.z).toBeGreaterThan(0.3);
    expect(sim.horse.gait).toBe('halt');
  });

  it('steering strength is proportional to |steer|', () => {
    const a = makeSim([]);
    const b = makeSim([]);
    drive(a, { steer: -1 }, { maxT: 1 });
    drive(b, { steer: -0.5 }, { maxT: 1 });
    expect(b.horse.turnRate / a.horse.turnRate).toBeCloseTo(0.5, 3);
    expect(a.horse.turnRate).toBeLessThan(0);
  });

  it('the turn radius grows with speed', () => {
    const radii = [1, 3, 5, 8].map((v) => turnRadius(v, TUNING));
    for (let i = 1; i < radii.length; i++) expect(radii[i]).toBeGreaterThan(radii[i - 1]);
    expect(maxTurnRate(0, TUNING)).toBe(TUNING.control.turnInPlace);
  });

  it('measured turn at trot is tighter than at canter', () => {
    const measure = (speed, gallop) => {
      const sim = makeSim([]);
      sim.reset({ x: 0, z: 0, heading: 0, speed, gallop });
      drive(sim, { steer: 1, gallop }, { maxT: 1 });
      return speed / Math.abs(sim.horse.turnRate);
    };
    expect(measure(3.2, false)).toBeLessThan(measure(6, true));
  });
});

describe('Turn agility (rule 10: direct steering, SRT-009 child feedback)', () => {
  // Real horses: 10 m volte (r = 5 m) at trot/walk, 20 m circle (r = 10 m) at canter, jump-off
  // turns at jumping canter about r = 6-8 m. The child asked for "about 50 % better" turning,
  // so the game is deliberately far more agile than reality: radius = 1/1.5 of the values
  // before SRT-009 (walk 1.0 m, trot 2.7 m, jumping canter 6.3 m, full gallop 10.4 m).
  const BEFORE = { turnInPlace: 1.8, turnSpeedRef: 6.0 };
  const radiusBefore = (v) => (v * (1 + v / BEFORE.turnSpeedRef)) / BEFORE.turnInPlace;

  it('walk: very tight turn, at most 0.8 m radius (turn on the haunches)', () => {
    expect(turnRadius(1.5, TUNING)).toBeLessThanOrEqual(0.8);
  });

  it('working trot: radius about 1.8 m (between 1.6 and 2.0 m)', () => {
    const r = turnRadius(S.trotMedium, TUNING);
    expect(r).toBeGreaterThanOrEqual(1.6);
    expect(r).toBeLessThanOrEqual(2.0);
  });

  it('jumping canter: jump-off turn radius about 4.2 m (between 3.8 and 4.6 m)', () => {
    const r = turnRadius(S.canterMedium, TUNING);
    expect(r).toBeGreaterThanOrEqual(3.8);
    expect(r).toBeLessThanOrEqual(4.6);
  });

  it('every gait turns about 1.5 times tighter than before SRT-009 (ratio 1.4 to 1.6)', () => {
    for (const v of [1.5, S.trotMedium, S.canterMedium, S.canterMax]) {
      const ratio = radiusBefore(v) / turnRadius(v, TUNING);
      expect(ratio).toBeGreaterThanOrEqual(1.4);
      expect(ratio).toBeLessThanOrEqual(1.6);
    }
  });

  it('on-the-spot turn rate allows a half turn in about 1.2 s (at least 2.4 rad/s)', () => {
    expect(maxTurnRate(0, TUNING)).toBeGreaterThanOrEqual(2.4);
  });

  // Game-feel bound, not a realism bound: reality is ~2.5 m/s² on a 20 m canter circle and
  // 6-8 m/s² in tight turns; the child-friendly arcade steering reaches up to ~9.3 m/s² at full
  // gallop (v * omega). It must stay below 1 g (9.81 m/s²) so the horse never feels like it snaps.
  it('game-feel bound: lateral acceleration v·ω stays below 1 g at every speed', () => {
    for (let v = 0.5; v <= S.canterMax; v += 0.5) {
      expect(v * maxTurnRate(v, TUNING)).toBeLessThan(9.81);
    }
  });

  it('the turn rate follows the stick quickly (90 % of the target within 0.13 s)', () => {
    const sim = makeSim([]);
    drive(sim, { steer: 1 }, { maxT: 0.13 });
    expect(Math.abs(sim.horse.turnRate)).toBeGreaterThanOrEqual(0.9 * maxTurnRate(0, TUNING));
  });

  it('releasing the stick stops the turn calmly: monotone decay, no overshoot, done in 0.3 s', () => {
    const sim = makeSim([]);
    drive(sim, { steer: 1 }, { maxT: 1 });
    let last = Math.abs(sim.horse.turnRate);
    for (let t = 0; t < 0.3; t += DT) {
      sim.step(DT, { steer: 0 });
      const now = sim.horse.turnRate;
      expect(now).toBeGreaterThanOrEqual(0);
      expect(now).toBeLessThanOrEqual(last + 1e-12);
      last = now;
    }
    expect(last).toBeLessThan(0.02 * maxTurnRate(0, TUNING));
  });

  it('full lock at canter really rides the small circle (measured radius about 4.2 m)', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: 0, heading: 0, speed: S.canterMedium, gallop: true });
    drive(sim, { steer: 1, gallop: true }, { maxT: 1 });
    const r = S.canterMedium / Math.abs(sim.horse.turnRate);
    expect(r).toBeGreaterThanOrEqual(3.8);
    expect(r).toBeLessThanOrEqual(4.6);
  });
});

describe('Fencing (rule 24)', () => {
  it('frontal: stop, halt, gallop off with events', () => {
    const sim = makeSim([]);
    sim.reset({ x: 10, z: 0, heading: 90 * DEG, speed: 6, gallop: true });
    const { events } = drive(sim, { gallop: true }, { maxT: 3 });
    expect(ofType(events, 'fenceStop')).toHaveLength(1);
    expect(ofType(events, 'gallopEnded')).toEqual([{ type: 'gallopEnded', reason: 'fence' }]);
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
    expect(sim.horse.gallop).toBe(false);
    expect(sim.horse.x).toBeLessThanOrEqual(ARENA.width / 2 - TUNING.horse.radius + 1e-9);
  });

  it('a fence stop during the strike-off stays a halt (no trot fall-back)', () => {
    const sim = makeSim([]);
    sim.reset({ x: 0, z: ARENA.length / 2 - TUNING.horse.radius - 0.1, heading: 0 });
    sim.step(DT, { gallop: false });
    drive(sim, { gallop: true }, { maxT: 0.5 });
    expect(sim.horse.speed).toBe(0);
    drive(sim, {}, { maxT: 1 });
    expect(sim.horse.speed).toBe(0);
    expect(sim.horse.gait).toBe('halt');
  });

  it('after a fence stop it only gallops after a fresh key press', () => {
    const sim = makeSim([]);
    sim.reset({ x: 15, z: 0, heading: 90 * DEG, speed: 5, gallop: true });
    drive(sim, { gallop: true }, { maxT: 2 });
    expect(sim.horse.gallop).toBe(false);
    // Shift stays held while turning on the spot: no gallop
    drive(sim, { gallop: true, steer: 1 }, { maxT: 2 });
    expect(sim.horse.gallop).toBe(false);
    sim.step(1 / 60, { gallop: false });
    sim.step(1 / 60, { gallop: true });
    expect(sim.horse.gallop).toBe(true);
  });

  it('frontal with 30° deviation still counts as frontal', () => {
    const sim = makeSim([]);
    sim.reset({ x: 15, z: 0, heading: 60 * DEG, speed: 3 });
    const { events } = drive(sim, {}, { maxT: 3 });
    expect(ofType(events, 'fenceStop')).toHaveLength(1);
  });

  it('continuing to push against the fence creates no event flood', () => {
    const sim = makeSim([]);
    sim.reset({ x: 15, z: 0, heading: 90 * DEG, speed: 3 });
    const { events } = drive(sim, { throttle: 1 }, { maxT: 4 });
    expect(ofType(events, 'fenceStop')).toHaveLength(1);
    expect(sim.horse.x).toBeLessThanOrEqual(ARENA.width / 2 - TUNING.horse.radius + 1e-9);
  });

  it('oblique: slides along the wall in parallel with unchanged speed', () => {
    const sim = makeSim([]);
    sim.reset({ x: 15, z: 0, heading: 40 * DEG, speed: 5, gallop: true });
    const { events } = drive(sim, { gallop: true }, { maxT: 2 });
    expect(ofType(events, 'fenceStop')).toHaveLength(0);
    expect(ofType(events, 'gallopEnded')).toHaveLength(0);
    expect(sim.horse.speed).toBeCloseTo(5, 9);
    expect(sim.horse.gallop).toBe(true);
    expect(wrapAngle(sim.horse.heading)).toBeCloseTo(0, 9);
    expect(sim.horse.x).toBeCloseTo(ARENA.width / 2 - TUNING.horse.radius, 9);
  });

  it('oblique: the heading eases parallel to the wall instead of snapping', () => {
    const sim = makeSim([]);
    sim.reset({ x: 18, z: 0, heading: 40 * DEG, speed: 5, gallop: true });
    const headings = [];
    drive(sim, { gallop: true }, { maxT: 2, onStep: (s) => headings.push(s.horse.heading) });
    // never turns more than the slide turn rate allows within one step
    let previous = 40 * DEG;
    for (const h of headings) {
      expect(Math.abs(wrapAngle(h - previous))).toBeLessThanOrEqual(
        TUNING.fence.slideTurnRate * DT + 1e-9,
      );
      previous = h;
    }
    // it really took several steps (a snap would jump from 40° to 0° at once)
    expect(headings.filter((h) => h > 1 * DEG && h < 39 * DEG).length).toBeGreaterThan(3);
    expect(wrapAngle(sim.horse.heading)).toBeCloseTo(0, 9);
  });

  it('the hindquarters stay inside the arena when the horse turns around at the wall', () => {
    const sim = makeSim([]);
    // halt at the east wall facing it, then turn on the spot until it faces away
    sim.reset({ x: 15, z: 0, heading: 90 * DEG, speed: 5, gallop: true });
    drive(sim, { gallop: true }, { maxT: 2 });
    sim.step(DT, { gallop: false });
    const limit = ARENA.width / 2 - TUNING.horse.rearMargin + 1e-9;
    drive(
      sim,
      { steer: 1 },
      {
        maxT: 10,
        // stop as soon as it faces away (independent of the turn rate tuning)
        until: (s) => Math.abs(wrapAngle(s.horse.heading - 270 * DEG)) < 0.1,
        onStep: (s) => {
          const rear = s.horse.x - Math.sin(s.horse.heading) * TUNING.horse.rearLength;
          expect(rear).toBeLessThanOrEqual(limit);
        },
      },
    );
    expect(Math.abs(wrapAngle(sim.horse.heading - 270 * DEG))).toBeLessThan(0.5);
  });

  it('the hindquarters stay inside in all four corners, whatever the heading', () => {
    const limitX = ARENA.width / 2 - TUNING.horse.rearMargin + 1e-9;
    const limitZ = ARENA.length / 2 - TUNING.horse.rearMargin + 1e-9;
    const sim = makeSim([]);
    for (const [cx, cz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      sim.reset({ x: cx * 19, z: cz * 34, heading: 0 });
      drive(
        sim,
        { steer: 1 },
        {
          maxT: 8,
          onStep: (s) => {
            const f = { x: Math.sin(s.horse.heading), z: Math.cos(s.horse.heading) };
            expect(Math.abs(s.horse.x - f.x * TUNING.horse.rearLength)).toBeLessThanOrEqual(limitX);
            expect(Math.abs(s.horse.z - f.z * TUNING.horse.rearLength)).toBeLessThanOrEqual(limitZ);
          },
        },
      );
    }
  });

  it('the horse never leaves the arena (random riding)', () => {
    const sim = makeSim([]);
    const rng = createRng(3);
    let steer = 0;
    let throttle = 1;
    const maxX = ARENA.width / 2 - TUNING.horse.radius + 1e-9;
    const maxZ = ARENA.length / 2 - TUNING.horse.radius + 1e-9;
    const rearMaxX = ARENA.width / 2 - TUNING.horse.rearMargin + 1e-9;
    const rearMaxZ = ARENA.length / 2 - TUNING.horse.rearMargin + 1e-9;
    drive(
      sim,
      (_s, t) => {
        if (Math.round(t * 60) % 60 === 0) {
          steer = rng() * 2 - 1;
          throttle = rng() * 2 - 0.6;
        }
        return { steer, throttle, gallop: rng() < 0.98 };
      },
      {
        maxT: 120,
        onStep: (s) => {
          expect(Math.abs(s.horse.x)).toBeLessThanOrEqual(maxX);
          expect(Math.abs(s.horse.z)).toBeLessThanOrEqual(maxZ);
          const f = forwardOf(s.horse.heading);
          const rear = TUNING.horse.rearLength;
          expect(Math.abs(s.horse.x - f.x * rear)).toBeLessThanOrEqual(rearMaxX);
          expect(Math.abs(s.horse.z - f.z * rear)).toBeLessThanOrEqual(rearMaxZ);
        },
      },
    );
  });
});

describe('Movement with concentrate feed (R47)', () => {
  const boosted = tuningForBoost();
  const f = TUNING.boost.speedFactor;

  it('the trot reaches the raised maximum, the canter the raised maximum, never beyond', () => {
    const trot = makeSim([], { tuning: boosted });
    drive(trot, { throttle: 1 }, { maxT: 8 });
    expect(trot.horse.speed).toBeCloseTo(S.trotMax * f, 6);
    const canter = makeSim([], { tuning: boosted });
    canter.reset({ x: 0, z: -34, heading: 0, speed: S.canterMin, gallop: true });
    drive(canter, { gallop: true, throttle: 1 }, { maxT: 3 });
    expect(canter.horse.speed).toBeCloseTo(S.canterMax * f, 6);
  });

  it('speeds up faster, by the acceleration factor', () => {
    const time = (tuning) => {
      const sim = makeSim([], { tuning });
      return drive(sim, { throttle: 1 }, { maxT: 3, until: (s) => s.horse.speed >= 3 }).t;
    };
    expect(time(boosted)).toBeLessThan(time(TUNING));
    expect(time(TUNING) / time(boosted)).toBeCloseTo(TUNING.boost.accelFactor, 1);
  });

  it('keeps the gait limits, the agility, the rein-back and the stop at the fence', () => {
    for (const v of [S.walkMax, S.walkMax + 0.1, S.trotMax, 0]) {
      expect(gaitForSpeed(v, false, boosted.speeds)).toBe(gaitForSpeed(v, false, S));
    }
    for (const v of [1.5, S.trotMedium, S.canterMedium, S.canterMax]) {
      expect(maxTurnRate(v, boosted)).toBe(maxTurnRate(v, TUNING));
    }
    expect(boosted.reinBack).toBe(TUNING.reinBack);
    expect(boosted.horse).toBe(TUNING.horse);
    const ahead = (tuning) => {
      const sim = makeSim([], { tuning });
      sim.reset({ x: 0, z: 30, heading: 0, speed: S.trotMedium });
      drive(sim, { throttle: 0 }, { maxT: 4 });
      return sim.horse.z;
    };
    // stopped at the same place before the fence (the fence stop reads only horse.radius)
    expect(ahead(boosted)).toBeCloseTo(ahead(TUNING), 6);
  });
});
