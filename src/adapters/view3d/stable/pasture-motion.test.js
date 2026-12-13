// The movement of the horses on the pasture (STA-033a, rule 45): they graze most of the time, look up,
// walk a few steps and drink; they never walk into each other, the trough or the shelter, and stay
// inside the fence. Many random seeds, one fixed tolerance.
import { beforeAll, describe, expect, it } from 'vitest';
import { TUNING } from '../../../domain/sim/tuning.js';
import { GRAZING, insideArea } from '../horse/grazing-logic.js';
import { createRng } from '../textures.js';
import { PASTURE, pastureDrinkSpots, pastureObstacles, pastureSpawns } from './layout.js';
import {
  bodyGap,
  bodyRectGap,
  createHerd,
  drinkCentre,
  drinkRoute,
  pastureArea,
} from './pasture-motion.js';

const P = TUNING.stable.pasture;
const SEEDS = 24;
const SECONDS = 400;
const DT = 0.1;
const SIZES = ['horse', 'pony', 'horse', 'horse', 'pony', 'horse', 'pony', 'horse'];

describe('the area', () => {
  it('is the grass of the pasture and keeps the horses out of the trough and the shelter', () => {
    const area = pastureArea();
    const g = PASTURE.area;
    expect(area.width).toBeCloseTo(g.x1 - g.x0, 9);
    expect(area.depth).toBeCloseTo(g.z1 - g.z0, 9);
    expect(area.rotation).toBe(0);
    // every point of a solid rectangle, grown by the body radius, lies in one of the circles
    for (const rect of pastureObstacles()) {
      for (let x = rect.x0 - GRAZING.bodyRadius; x <= rect.x1 + GRAZING.bodyRadius; x += 0.5) {
        for (let z = rect.z0 - GRAZING.bodyRadius; z <= rect.z1 + GRAZING.bodyRadius; z += 0.5) {
          const dx = Math.max(rect.x0 - x, 0, x - rect.x1);
          const dz = Math.max(rect.z0 - z, 0, z - rect.z1);
          if (Math.hypot(dx, dz) > GRAZING.bodyRadius - 0.05) continue;
          const covered = area.avoid.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);
          expect(covered, `${rect.name} ${x},${z}`).toBe(true);
        }
      }
    }
  });

  it('is the same object every time and is frozen', () => {
    expect(pastureArea()).toBe(pastureArea());
    expect(Object.isFrozen(pastureArea())).toBe(true);
  });
});

describe('the body of a horse', () => {
  const at = (x, z, heading = 0) => ({ x, z, heading });

  it('has a gap that grows with the distance, 0 when the capsules touch and below 0 inside each other', () => {
    expect(bodyGap(at(0, 0), at(0, 10))).toBeCloseTo(
      10 - 2 * P.bodyHalfLengthM - 2 * P.bodyRadiusM,
      9,
    );
    expect(bodyGap(at(0, 0), at(2 * P.bodyRadiusM, 0))).toBeCloseTo(0, 9);
    expect(bodyGap(at(0, 0), at(0, 0.5))).toBeLessThan(0);
    // crossed like an X
    expect(bodyGap(at(0, 0, 0), at(0, 0, Math.PI / 2))).toBeLessThan(0);
  });

  it('does not depend on the order of the two horses', () => {
    const a = at(1, 2, 0.4);
    const b = at(3.1, 1.2, -1.1);
    expect(bodyGap(a, b)).toBeCloseTo(bodyGap(b, a), 12);
  });

  it('measures the gap to a rectangle and finds a horse in it', () => {
    const rect = { x0: 0, x1: 4, z0: 0, z1: 1 };
    expect(bodyRectGap(at(2, 0.5, 0), rect)).toBeLessThan(0);
    // heading east: the axis lies along X, 3 m north of the rectangle
    expect(bodyRectGap(at(2, 4, Math.PI / 2), rect)).toBeCloseTo(3 - P.bodyRadiusM, 9);
    // heading north: the axis ends 1 m from the horse
    expect(bodyRectGap(at(2, 4, 0), rect)).toBeCloseTo(
      2 - P.bodyHalfLengthM - P.bodyRadiusM + 1,
      9,
    );
  });
});

describe('the way to the trough', () => {
  const t = PASTURE.trough;
  const trough = {
    x0: t.x - t.length / 2,
    x1: t.x + t.length / 2,
    z0: t.z - t.depth / 2,
    z1: t.z + t.depth / 2,
  };

  it('ends at the body centre of the place, heading west, for a horse and a pony', () => {
    for (const size of ['horse', 'pony']) {
      for (const spot of [0]) {
        const route = drinkRoute({ x: 15, z: -8 }, spot, size);
        const place = drinkCentre(size, spot);
        expect(route.at(-1).x).toBe(place.x);
        expect(Math.abs(route.at(-1).z - place.z)).toBeLessThan(0.2);
        expect(place.heading).toBeCloseTo(-Math.PI / 2, 9);
      }
    }
  });

  it('has one place, at the west end of the trough, with the body of the horse beside it', () => {
    expect(pastureDrinkSpots('horse')).toHaveLength(1);
    for (const size of ['horse', 'pony']) {
      const place = drinkCentre(size, 0);
      expect(place.x).toBeLessThan(t.x);
      expect(bodyRectGap(place, trough)).toBeGreaterThan(0);
    }
  });

  it('never crosses the trough, from any place on the grass', () => {
    const g = PASTURE.area;
    for (const spot of [0]) {
      for (let x = g.x0 + 2; x < g.x1 - 2; x += 1.5) {
        for (let z = g.z0 + 2; z < g.z1 - 6; z += 1.5) {
          const from = { x, z };
          if (bodyRectGap({ ...from, heading: 0 }, trough) < 0) continue;
          const points = [from, ...drinkRoute(from, spot, 'horse')];
          for (let i = 1; i < points.length; i += 1) {
            const a = points[i - 1];
            const b = points[i];
            // a body that walks along the leg, with its axis along the leg
            const heading = Math.atan2(b.x - a.x, b.z - a.z);
            for (let u = 0; u <= 1; u += 0.05) {
              const body = { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, heading };
              if (u > 0.9 && i === points.length - 1) continue; // the last metres: the place itself
              expect(bodyRectGap(body, trough), `${x},${z} spot ${spot} leg ${i}`).toBeGreaterThan(
                0,
              );
            }
          }
        }
      }
    }
  });
});

describe('the herd', () => {
  function run(seed, { seconds = SECONDS, onStep } = {}) {
    const herd = createHerd({ count: 8, rng: createRng(seed), sizes: SIZES });
    const shelter = pastureObstacles().find((o) => o.name === 'shelter');
    const trough = pastureObstacles().find((o) => o.name === 'trough');
    const seen = { activities: new Set(), time: {}, drinkers: 0, spots: new Set() };
    for (let i = 0; i < seconds / DT; i += 1) {
      herd.step(DT);
      const drinking = herd.agents.filter((a) => a.activity === 'drink');
      seen.drinkers = Math.max(seen.drinkers, drinking.length);
      herd.agents.forEach((a, n) => {
        seen.activities.add(a.activity);
        seen.time[a.activity] = (seen.time[a.activity] ?? 0) + DT;
        if (a.spot !== null) seen.spots.add(a.spot);
        // inside the fence, with the whole body
        expect(
          insideArea(herd.area, a.x, a.z, GRAZING.bodyRadius - 0.01),
          `seed ${seed} horse ${n} fence`,
        ).toBe(true);
        // not through the shelter or the trough
        expect(bodyRectGap(a, shelter), `seed ${seed} horse ${n} shelter`).toBeGreaterThan(0);
        expect(bodyRectGap(a, trough), `seed ${seed} horse ${n} trough`).toBeGreaterThan(0);
        for (let m = n + 1; m < herd.agents.length; m += 1) {
          // the two horses of a groom touch each other (the bodies do not go into each other), no one else does
          const pair = a.groomMate === herd.agents[m] || herd.agents[m].groomMate === a;
          expect(
            bodyGap(a, herd.agents[m]),
            `seed ${seed} horses ${n} and ${m}`,
          ).toBeGreaterThanOrEqual(pair ? 0 : P.minGapM - 1e-6);
        }
      });
      onStep?.(herd, i);
    }
    return { herd, seen };
  }

  it('starts at the places of the layout, apart from each other', () => {
    const herd = createHerd({ count: 8, rng: createRng(1), sizes: SIZES });
    const spawns = pastureSpawns(8);
    herd.agents.forEach((a, i) => {
      expect(a.x).toBe(spawns[i].x);
      expect(a.z).toBe(spawns[i].z);
      expect(a.activity).toBe('graze');
    });
    for (let i = 0; i < 8; i += 1) {
      for (let j = i + 1; j < 8; j += 1)
        expect(bodyGap(herd.agents[i], herd.agents[j])).toBeGreaterThan(P.minGapM);
    }
    expect(createHerd({ count: 3, rng: createRng(1) }).agents).toHaveLength(3);
  });

  it('never walks into each other, through the trough or the shelter or out of the fence (many seeds)', () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) run(seed);
  }, 120_000);

  it('grazes at least half of the time on the mean, looks up, walks, turns and drinks', () => {
    const total = {};
    const all = new Set();
    let drinkers = 0;
    const spots = new Set();
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const { seen } = run(seed);
      for (const [k, v] of Object.entries(seen.time)) total[k] = (total[k] ?? 0) + v;
      seen.activities.forEach((x) => all.add(x));
      drinkers = Math.max(drinkers, seen.drinkers);
      seen.spots.forEach((x) => spots.add(x));
    }
    const sum = Object.values(total).reduce((a, b) => a + b, 0);
    expect(total.graze / sum).toBeGreaterThanOrEqual(P.grazeShareMin);
    // exactly the nine activities of the herd (a horse that turns is told apart from one that walks)
    expect([...all].sort()).toEqual(
      ['doze', 'drink', 'graze', 'groom', 'look', 'play', 'roll', 'turn', 'walk'].sort(),
    );
    // one place: one horse drinks at a time
    expect([...spots]).toEqual([0]);
    expect(drinkers).toBe(1);
    // drinking is rarer than looking up
    expect(total.drink).toBeLessThan(total.graze);
  }, 120_000);

  it('stands at the place of the trough while it drinks: the body centre and the heading of the place', () => {
    let checked = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      run(seed, {
        seconds: 300,
        onStep(herd) {
          for (const a of herd.agents) {
            if (a.activity !== 'drink') continue;
            const place = drinkCentre(a.size, a.spot ?? 0);
            if (a.spot === null) continue;
            // settling takes a second; once it stands, it stands exactly
            if (a.speed === 0 && Math.hypot(a.x - place.x, a.z - place.z) < 0.011) {
              expect(Math.abs(a.heading - place.heading)).toBeLessThan(0.021);
              checked += 1;
            }
          }
        },
      });
    }
    expect(checked).toBeGreaterThan(50);
  }, 120_000);

  it('does the same with the same seed and something else with another', () => {
    const pos = (seed) => {
      const { herd } = run(seed, { seconds: 60 });
      return JSON.stringify(herd.agents.map((a) => [a.x, a.z, a.heading]));
    };
    expect(pos(5)).toBe(pos(5));
    expect(pos(5)).not.toBe(pos(6));
  });

  it('has the sizes of the horses and lets a pony drink at about the place of a horse', () => {
    const herd = createHerd({ count: 2, rng: createRng(3), sizes: ['pony', 'horse'] });
    expect(herd.agents.map((a) => a.size)).toEqual(['pony', 'horse']);
    const a = drinkCentre('pony', 0);
    const b = drinkCentre('horse', 0);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.2);
  });

  it('adds a horse at a free place and removes it again, and gives back the place at the trough', () => {
    const herd = createHerd({ count: 3, rng: createRng(4), sizes: ['horse', 'pony', 'horse'] });
    const agent = herd.add('pony');
    expect(agent.size).toBe('pony');
    expect(herd.agents).toHaveLength(4);
    for (const other of herd.agents.slice(0, 3))
      expect(bodyGap(agent, other)).toBeGreaterThan(P.minGapM);
    herd.remove(agent);
    expect(herd.agents).toHaveLength(3);
    herd.remove(agent); // a horse that is not there: nothing happens
    expect(herd.agents).toHaveLength(3);
    // eight at the places of the layout, a ninth finds none
    const full = createHerd({ count: 8, rng: createRng(4) });
    expect(full.add('horse')).toBeNull();
  });

  it('ignores a step of 0 and cuts a long step to 0.1 s', () => {
    const one = createHerd({ count: 2, rng: createRng(9) });
    const two = createHerd({ count: 2, rng: createRng(9) });
    one.step(0);
    one.step(5);
    two.step(0.1);
    expect(one.agents.map((a) => [a.x, a.z, a.heading])).toEqual(
      two.agents.map((a) => [a.x, a.z, a.heading]),
    );
  });
});

describe('the horses at the paddock doors (STA-033b, rules 42 and 43)', () => {
  const DOOR = { x: 1.75, z: -6.6, heading: 0 };

  it('puts a horse that comes through a door at its pose and lets it walk on', () => {
    const herd = createHerd({ count: 0, rng: createRng(5) });
    const agent = herd.addAt({ x: 1.75, z: -6.0, heading: Math.PI }, 'pony', { x: 1.75, z: -9 });
    expect(agent.size).toBe('pony');
    expect([agent.x, agent.z]).toEqual([1.75, -6.0]);
    for (let t = 0; t < 12; t += 0.1) herd.step(0.1);
    expect(agent.z).toBeLessThan(-8);
    expect(herd.agents).toHaveLength(1);
  });

  it('calls a horse to its door at the pace of the lead and keeps it standing there', () => {
    const herd = createHerd({ count: 1, rng: createRng(8) });
    const agent = herd.agents[0];
    herd.call(agent, DOOR);
    expect(herd.called(agent)).toBe(false);
    let fastest = 0;
    let t = 0;
    while (!herd.called(agent) && t < 120) {
      herd.step(0.1);
      fastest = Math.max(fastest, agent.speed);
      t += 0.1;
    }
    expect(herd.called(agent)).toBe(true);
    expect(fastest).toBeLessThanOrEqual(P.callSpeedMps + 1e-6);
    expect(Math.hypot(agent.x - DOOR.x, agent.z - DOOR.z)).toBeLessThan(P.arriveM + 0.05);
    const at = { x: agent.x, z: agent.z };
    for (let i = 0; i < 100; i += 1) herd.step(0.1);
    expect([agent.x, agent.z]).toEqual([at.x, at.z]);
    expect(agent.speed).toBe(0);
  });

  it('gives back the place at the trough when a horse is called', () => {
    const herd = createHerd({ count: 2, rng: createRng(3) });
    // a horse on its way to the trough is called: the other one may take the place
    for (let i = 0; i < 4000 && !herd.agents.some((a) => a.task); i += 1) herd.step(0.1);
    const drinker = herd.agents.find((a) => a.task);
    expect(drinker).toBeTruthy();
    herd.call(drinker, DOOR);
    expect(drinker.task.phase).toBe('call');
    expect(drinker.activity).not.toBe('drink');
  });

  it('puts a horse at a point at once and standing (the veil of a long way)', () => {
    const herd = createHerd({ count: 1, rng: createRng(8) });
    const agent = herd.agents[0];
    herd.jump(agent, DOOR);
    expect([agent.x, agent.z, agent.speed]).toEqual([DOOR.x, DOOR.z, 0]);
    expect(herd.called(agent)).toBe(true);
  });
});

describe('the behaviours of the herd (STA-033c, rule 45)', () => {
  const H = TUNING.stable.herd;
  const HERD_SEEDS = 12;
  // the way to the partner and the way away, with the wait for a free lane, besides the 10 to 30 s of the groom (s)
  const GROOM_WAYS_S = 45;
  const HERD_SECONDS = 900;
  const trough = pastureObstacles().find((o) => o.name === 'trough');
  const shelter = pastureObstacles().find((o) => o.name === 'shelter');
  const stat = {
    kinds: new Set(),
    time: {},
    violations: [],
    plays: [], // { startS, endS, longestS }
    groomTimes: [],
    groomActivityS: [], // how long a horse shows `groom` in one go (the way there and away included)
    lyingFrames: 0,
    bucks: 0,
    gaits: new Set(),
    dozeAtShelter: 0,
    dozePhases: 0,
  };

  /** Runs the herd and calls `onStep(herd, nowS)` after every step. */
  function simulate(seed, { count = 8, sizes = SIZES, seconds = HERD_SECONDS, onStep } = {}) {
    const herd = createHerd({ count, rng: createRng(seed), sizes });
    for (let i = 0; i < seconds / DT; i += 1) {
      herd.step(DT);
      onStep?.(herd, (i + 1) * DT);
    }
    return herd;
  }

  beforeAll(() => {
    for (let seed = 1; seed <= HERD_SEEDS; seed += 1) {
      let play = null;
      const groomSince = new Map();
      const groomActive = new Map();
      simulate(seed, {
        onStep(herd, nowS) {
          herd.agents.forEach((a, n) => {
            stat.kinds.add(a.activity);
            stat.time[a.activity] = (stat.time[a.activity] ?? 0) + DT;
            stat.gaits.add(a.gait);
            if (a.lying) stat.lyingFrames += 1;
            if (a.hop) stat.bucks += 1;
            if (a.doze) {
              stat.dozePhases += 1;
              if (a.z > PASTURE.shelter.z1 && Math.abs(a.x - 24.6) < 4) stat.dozeAtShelter += 1;
            }
            const where = `seed ${seed} t ${nowS.toFixed(1)} horse ${n} ${a.activity}`;
            if (!insideArea(herd.area, a.x, a.z, GRAZING.bodyRadius - 0.01)) {
              stat.violations.push(`${where} fence`);
            }
            if (bodyRectGap(a, shelter) <= 0) stat.violations.push(`${where} shelter`);
            if (bodyRectGap(a, trough) <= 0) stat.violations.push(`${where} trough`);
            for (let m = n + 1; m < herd.agents.length; m += 1) {
              const b = herd.agents[m];
              // the two horses of a groom touch each other (the bodies do not go into each other), no one else does
              const pair = a.groomMate === b || b.groomMate === a;
              if (bodyGap(a, b) < (pair ? 0 : P.minGapM - 1e-6)) {
                stat.violations.push(`${where} and ${m}`);
              }
            }
            // the whole of a groom, the way to the partner and the way away included
            if (a.activity === 'groom') groomActive.set(a, (groomActive.get(a) ?? 0) + DT);
            else if (groomActive.has(a)) {
              stat.groomActivityS.push(groomActive.get(a));
              groomActive.delete(a);
            }
            // a groom is 10 to 30 s
            if (a.groomSide !== 0 && !groomSince.has(a)) groomSince.set(a, nowS);
            if (a.groomSide === 0 && groomSince.has(a)) {
              stat.groomTimes.push(nowS - groomSince.get(a));
              groomSince.delete(a);
            }
          });
          const playing = herd.agents.some((a) => a.activity === 'play');
          if (playing && !play) play = { seed, startS: nowS, endS: nowS };
          if (playing) play.endS = nowS;
          if (!playing && play) {
            stat.plays.push(play);
            play = null;
          }
        },
      });
    }
  }, 300_000);

  it('shows every behaviour, and grazing stays the most (rule 45: at least half of the time)', () => {
    for (const kind of ['graze', 'look', 'walk', 'doze', 'roll', 'groom']) {
      expect(stat.kinds.has(kind), kind).toBe(true);
    }
    const sum = Object.values(stat.time).reduce((a, b) => a + b, 0);
    expect(stat.time.graze / sum).toBeGreaterThanOrEqual(P.grazeShareMin);
  });

  it('keeps every horse inside the fence and away from the trough, the shelter and the others (no touching but the groom)', () => {
    expect(stat.violations.slice(0, 5)).toEqual([]);
  });

  it('grooms for 10 to 30 s, and the groomed pair is the only pair that touches', () => {
    expect(stat.groomTimes.length).toBeGreaterThan(0);
    for (const s of stat.groomTimes) {
      expect(s).toBeGreaterThanOrEqual(H.durationS.groom[0] - 0.5);
      expect(s).toBeLessThanOrEqual(H.durationS.groom[1] + 0.5);
    }
  });

  it('never stands in a groom for long without grooming: the whole of it is the groom and short ways', () => {
    expect(stat.groomActivityS.length).toBeGreaterThan(0);
    const longest = Math.max(...stat.groomActivityS);
    expect(longest).toBeLessThanOrEqual(H.durationS.groom[1] + GROOM_WAYS_S);
  });

  it('ends a groom of a pair that is boxed in by the horses around it, through the fail count of the step apart', () => {
    // two horses groom; once they stand pressed together, eight horses stand in a ring round them (they do not
    // move): no lane, no way away, no step that keeps the gaps, so `stepApart` fails `groomStepFailsMax` times
    const RING_M = 2.4;
    // (what is left of the groom itself, then the wait for a lane, then the failed steps)
    const maxS =
      H.durationS.groom[1] + H.groomAwayWaitS + H.groomStepFailsMax * H.backoffAfterS + 5;
    let ringedSeeds = 0;
    for (const seed of [4, 5, 6, 9, 12]) {
      const herd = createHerd({ count: 2, rng: createRng(seed), sizes: ['horse', 'horse'] });
      const [a, b] = herd.agents;
      let ringedS = null;
      let endedS = null;
      for (let i = 0; i < 900 / DT && endedS === null; i += 1) {
        herd.step(DT);
        const nowS = (i + 1) * DT;
        const standing =
          a.groomSide !== 0 &&
          b.groomSide !== 0 &&
          a.groomMate &&
          Math.hypot(a.x - b.x, a.z - b.z) < 3;
        if (ringedS === null && standing) {
          ringedS = nowS;
          const cx = (a.x + b.x) / 2;
          const cz = (a.z + b.z) / 2;
          for (let k = 0; k < 8; k += 1) {
            const angle = (k / 8) * 2 * Math.PI;
            const horse = herd.add('horse');
            herd.jump(horse, {
              x: cx + Math.sin(angle) * RING_M,
              z: cz + Math.cos(angle) * RING_M,
              heading: angle,
            });
          }
        } else if (ringedS !== null && a.activity !== 'groom' && b.activity !== 'groom')
          endedS = nowS;
      }
      if (ringedS === null) continue;
      ringedSeeds += 1;
      expect(endedS, `seed ${seed}: the groom ends`).not.toBeNull();
      // the pair is over soon after the ring closed (it has no way to end otherwise)
      expect(endedS - ringedS).toBeLessThanOrEqual(maxS);
      expect(herd.endedFor().groomBoxedIn, `seed ${seed}: ended by the fail count`).toBeGreaterThan(
        0,
      );
    }
    expect(ringedSeeds).toBeGreaterThan(0);
  }, 120_000);

  it('plays for at most 10 s, with at least 2 minutes between two plays on the whole pasture, bucking once', () => {
    expect(stat.plays.length).toBeGreaterThanOrEqual(2);
    expect(stat.bucks).toBeGreaterThan(0);
    expect(stat.gaits.has('trot') || stat.gaits.has('canter')).toBe(true);
    for (const play of stat.plays) {
      expect(play.endS - play.startS).toBeLessThanOrEqual(H.playMaxS + DT);
    }
    for (let i = 1; i < stat.plays.length; i += 1) {
      const prev = stat.plays[i - 1];
      const next = stat.plays[i];
      if (next.seed !== prev.seed) continue;
      // (`endS` is the time of the last frame of the play: the play ends one step later)
      expect(next.startS - (prev.endS + DT)).toBeGreaterThanOrEqual(H.playGapS);
    }
  });

  it('lies, dozes and trots or canters with the state that the horse model needs', () => {
    expect(stat.lyingFrames).toBeGreaterThan(0);
    expect(stat.dozePhases).toBeGreaterThan(0);
    for (const gait of stat.gaits) expect(['halt', 'walk', 'trot', 'canter']).toContain(gait);
  });

  it('never has more horses lying on the sand than the sand has room for (rollSpotsMax)', () => {
    let most = 0;
    for (let seed = 1; seed <= 3; seed += 1) {
      simulate(seed, {
        seconds: 600,
        onStep: (herd) => {
          // a roll on the grass beside the sand takes no room of it
          const onSand = herd.agents.filter((a) => a.lying && a.act?.local !== true).length;
          most = Math.max(most, onSand);
          expect(onSand).toBeLessThanOrEqual(TUNING.stable.herd.rollSpotsMax);
        },
      });
    }
    expect(most).toBeGreaterThan(0);
  }, 60_000);

  it('lets a horse lie only at a place that keeps rollSpotClearM from the trough and the shelter', () => {
    // (a horse that follows must be able to walk up to the place: at least a metre, see the mini-spec)
    expect(TUNING.stable.herd.rollSpotClearM).toBeGreaterThanOrEqual(1);
    let lying = 0;
    for (let seed = 1; seed <= 3; seed += 1) {
      simulate(seed, {
        seconds: 600,
        onStep: (herd) => {
          for (const a of herd.agents) {
            if (!a.lying) continue;
            lying += 1;
            for (const c of herd.area.avoid) {
              // (the horse settles onto its place over a short time: a little less than the clearance counts)
              expect(Math.hypot(a.x - c.x, a.z - c.z) - c.r).toBeGreaterThanOrEqual(
                TUNING.stable.herd.rollSpotClearM - 0.05,
              );
            }
          }
        },
      });
    }
    expect(lying).toBeGreaterThan(0);
  }, 60_000);

  it('rolls within the first minute with a plan, mostly on the sand, and lies down there', () => {
    let planned = 0;
    let rolledInTime = 0;
    let onSand = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const herd = createHerd({ count: 0, rng: createRng(seed) });
      const door = { x: 1.75, z: -6.0, heading: Math.PI };
      const a = herd.addAt(door, 'horse', { x: 1.75, z: -9 });
      if (a.rollAtS === null) continue;
      planned += 1;
      let lay = null;
      for (let i = 0; i < 600 && lay === null; i += 1) {
        herd.step(DT);
        if (a.lying) lay = { x: a.x, z: a.z, t: (i + 1) * DT };
      }
      expect(lay, `seed ${seed}`).not.toBe(null);
      if (lay.t <= 60) rolledInTime += 1;
      // a way to the sand that does not get on is given up: the horse rolls on the grass where it is (rare)
      if (Math.hypot(lay.x - PASTURE.roll.x, lay.z - PASTURE.roll.z) <= PASTURE.roll.radius + 0.1)
        onSand += 1;
    }
    expect(planned).toBeGreaterThan(8);
    expect(rolledInTime / planned).toBeGreaterThanOrEqual(0.9);
    expect(onSand / planned).toBeGreaterThanOrEqual(0.8);
  }, 60_000);

  it('keeps the time that a horse lies (down, rolls, up and shake) within the roll time of the tuning', () => {
    const times = [];
    for (let seed = 1; seed <= 40; seed += 1) {
      const herd = createHerd({ count: 0, rng: createRng(seed) });
      const a = herd.add('horse', { rollAtS: 1 });
      let from = null;
      for (let i = 0; i < 1800; i += 1) {
        herd.step(DT);
        if (a.lying && from === null) from = i * DT;
        if (!a.lying && from !== null) {
          times.push(i * DT - from);
          break;
        }
      }
    }
    expect(times.length).toBeGreaterThan(30);
    for (const t of times) {
      expect(t).toBeLessThanOrEqual(H.durationS.roll[1] + 0.2);
      // (the first frames and the last one of the movement are not told to the model)
      expect(t).toBeGreaterThanOrEqual(H.durationS.roll[0] - 1);
    }
    // both ways of a roll (one round and two) are among them
    expect(Math.max(...times) - Math.min(...times)).toBeGreaterThan(3);
  }, 120_000);

  it('does everything but the groom with one horse alone, a pony too', () => {
    const kinds = new Set();
    const violations = [];
    for (let seed = 1; seed <= 12; seed += 1) {
      for (const size of ['horse', 'pony']) {
        simulate(seed, {
          count: 1,
          sizes: [size],
          seconds: 1500,
          onStep(herd) {
            const [a] = herd.agents;
            kinds.add(a.activity);
            if (!insideArea(herd.area, a.x, a.z, GRAZING.bodyRadius - 0.01))
              violations.push('fence');
            if (bodyRectGap(a, trough) <= 0 || bodyRectGap(a, shelter) <= 0)
              violations.push('prop');
          },
        });
      }
    }
    expect(violations).toEqual([]);
    expect(kinds.has('groom')).toBe(false);
    for (const kind of ['graze', 'look', 'walk', 'doze', 'roll', 'play']) {
      expect(kinds.has(kind), kind).toBe(true);
    }
  }, 120_000);

  it('lets go of what a behaviour holds when the horse is jumped or removed', () => {
    let found = false;
    for (let seed = 1; seed <= 30 && !found; seed += 1) {
      const herd = createHerd({ count: 4, rng: createRng(seed), sizes: SIZES });
      for (let i = 0; i < 6000; i += 1) {
        herd.step(DT);
        const groomer = herd.agents.find((a) => a.groomSide !== 0);
        if (groomer) {
          const mate = groomer.groomMate;
          herd.remove(groomer);
          expect(mate.groomSide).toBe(0);
          expect(mate.groomMate).toBe(null);
          found = true;
          break;
        }
      }
    }
    expect(found).toBe(true);
    // a horse that lies and is jumped (taken to the ride) lets go of the roll at once
    const herd = createHerd({ count: 1, rng: createRng(1), sizes: ['horse'] });
    const [a] = herd.agents;
    let lay = false;
    for (let i = 0; i < 12000 && !lay; i += 1) {
      herd.step(DT);
      lay = Boolean(a.lying);
    }
    expect(lay).toBe(true);
    herd.jump(a, { x: 5, z: -6 });
    expect(a.lying).toBe(null);
    expect(a.activity).not.toBe('roll');
  }, 120_000);

  it('lets a horse that lies and is called get up first (no snap upright), then it walks', () => {
    let tested = 0;
    for (let seed = 1; seed <= 30 && tested < 3; seed += 1) {
      const herd = createHerd({ count: 4, rng: createRng(seed), sizes: SIZES });
      let roller = null;
      for (let i = 0; i < 6000 && !roller; i += 1) {
        herd.step(DT);
        // in the middle of the roll, on its side
        const a = herd.agents.find((o) => o.lying && Math.abs(o.lying.roll) > 0.5);
        if (a) roller = a;
      }
      if (!roller) continue;
      const start = { x: roller.x, z: roller.z };
      herd.call(roller, { x: start.x + 6, z: start.z });
      // it does not stand upright in one step: it is still down at the next one
      herd.step(DT);
      expect(roller.lying, `seed ${seed}`).not.toBe(null);
      let last = roller.lying.roll;
      let maxStep = 0;
      let seconds = 0;
      while (roller.lying && seconds < 15) {
        herd.step(DT);
        seconds += DT;
        if (roller.lying) {
          maxStep = Math.max(maxStep, Math.abs(roller.lying.roll - last));
          last = roller.lying.roll;
        }
      }
      // the body turns back at the speed of a hurried get up, not at one step (the roll of the body: radians)
      expect(maxStep).toBeLessThan(0.6);
      expect(roller.lying).toBe(null);
      expect(seconds, 'gets up in a few seconds').toBeLessThan(8);
      for (let i = 0; i < 200; i += 1) herd.step(DT);
      expect(Math.hypot(roller.x - start.x, roller.z - start.z)).toBeGreaterThan(1);
      tested += 1;
    }
    expect(tested).toBeGreaterThan(0);
  }, 120_000);

  it('does not change anything that a horse needs (the herd has no access to the game state)', () => {
    const herd = simulate(1, { seconds: 30 });
    expect(Object.keys(herd).sort()).toEqual(
      [
        'add',
        'addAt',
        'agents',
        'area',
        'call',
        'called',
        'chosen',
        'endedFor',
        'jump',
        'remove',
        'shown',
        'step',
      ].sort(),
    );
  });
});
