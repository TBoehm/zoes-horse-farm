// The movement of the horses on the pasture (STA-033a, rule 45): they graze most of the time, look up,
// walk a few steps and drink; they never walk into each other, the trough or the shelter, and stay
// inside the fence. Many random seeds, one fixed tolerance.
import { describe, expect, it } from 'vitest';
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
          expect(
            bodyGap(a, herd.agents[m]),
            `seed ${seed} horses ${n} and ${m}`,
          ).toBeGreaterThanOrEqual(P.minGapM - 1e-6);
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
    expect([...all].sort()).toEqual(['drink', 'graze', 'look', 'turn', 'walk']);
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
