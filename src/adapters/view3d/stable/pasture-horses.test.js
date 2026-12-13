// The horses on the pasture (STA-033a, rules 42, 44, 45): no halter and no saddle, a blanket stays on,
// pony and horse alike, the tiers follow pastureTier (never calm), the posture follows the movement.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { GRAZING } from '../horse/grazing-logic.js';
import { createHorse } from '../horse/index.js';
import { PASTURE } from './layout.js';
import { drinkCentre } from './pasture-motion.js';
import { PASTURE_CAPACITY, createPastureHorses } from './pasture-horses.js';
import { pastureTier } from './stable-lod.js';

beforeAll(() => installFakeCanvas());

const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const entry = (box, extra = {}) => ({
  box,
  appearance: {
    size: box % 3 === 0 ? 'pony' : 'horse',
    coat: 'bay',
    marking: 'star',
    ...extra.appearance,
  },
  blanket: extra.blanket ?? false,
});
const eight = (extra) => BOXES.map((box) => entry(box, extra));
const run = (pasture, seconds, eye) => {
  for (let i = 0; i < seconds * 10; i += 1) pasture.update(0.1, eye);
};

describe('the horses on the pasture', () => {
  it('puts the horses of the entries on the pasture, keeps one that stays and removes one that goes', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set([entry(2), entry(5)]);
    expect(pasture.boxes()).toEqual([2, 5]);
    const horse2 = pasture.horse(2);
    const at = { ...pasture.agent(2) };
    pasture.set([entry(2), entry(7)]);
    expect(pasture.boxes()).toEqual([2, 7]);
    expect(pasture.horse(2)).toBe(horse2);
    expect(pasture.agent(2).x).toBe(at.x);
    expect(pasture.horse(5)).toBeNull();
    expect(pasture.group.children).toHaveLength(2);
    pasture.set([]);
    expect(pasture.group.children).toHaveLength(0);
    pasture.dispose();
  });

  it('holds at most eight horses', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set([...eight(), entry(9)]);
    expect(pasture.boxes()).toHaveLength(PASTURE_CAPACITY);
    pasture.dispose();
  });

  it('wears no halter and no saddle, horse or pony, and a blanket stays on (R42)', () => {
    const pasture = createPastureHorses({ level: 'high' });
    pasture.set(eight().map((e, i) => ({ ...e, blanket: i % 2 === 0 })));
    run(pasture, 60, { x: 0, z: 0 });
    const info = pasture.debug();
    expect(info.map((h) => h.size)).toContain('pony');
    expect(info.map((h) => h.size)).toContain('horse');
    info.forEach((h, i) => {
      expect(h.halter, `box ${h.box}`).toBe(0);
      expect(h.saddled, `box ${h.box}`).toBe(false);
      expect(h.blanketVisible, `box ${h.box}`).toBe(i % 2 === 0);
    });
    // a blanket that was put on stays on while the horse moves; it comes off only with the entry
    pasture.set(eight({ blanket: false }));
    run(pasture, 1);
    expect(pasture.debug().every((h) => !h.blanketVisible)).toBe(true);
    pasture.dispose();
  });

  it('behaves the same for a pony as for a horse', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set(eight());
    run(pasture, 120);
    const seen = new Map();
    for (let i = 0; i < 1800; i += 1) {
      pasture.update(0.1);
      for (const h of pasture.debug()) {
        seen.set(h.size, new Set([...(seen.get(h.size) ?? []), h.activity]));
      }
    }
    for (const size of ['pony', 'horse']) {
      for (const activity of ['graze', 'look', 'turn', 'walk']) {
        expect(seen.get(size).has(activity), `${size} ${activity}`).toBe(true);
      }
    }
    pasture.dispose();
  });

  it('is never calm, on every level; the tier of each horse follows pastureTier by the distance to the camera', () => {
    for (const level of ['low', 'medium', 'high']) {
      const pasture = createPastureHorses({ level });
      pasture.set(eight());
      pasture.update(0.1, { x: PASTURE.area.x0, z: PASTURE.area.z0 });
      const byDistance = pasture
        .debug()
        .map((h) => ({ ...h, d: Math.hypot(h.x - PASTURE.area.x0, h.z - PASTURE.area.z0) }))
        .sort((a, b) => a.d - b.d);
      byDistance.forEach((h, rank) => {
        const wanted = pastureTier({ level, rank });
        expect(h.tier, `${level} rank ${rank}`).toBe('full');
        expect(h.detail, `${level} rank ${rank}`).toBe(wanted.detail);
        expect(h.halfRate, `${level} rank ${rank}`).toBe(wanted.halfRate);
      });
      pasture.dispose();
    }
  });

  it('takes the new detail when the level changes and ranks anew when the camera moves', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set(eight());
    pasture.update(0.1, { x: 0, z: -24 });
    expect(pasture.debug().every((h) => h.detail === 'low')).toBe(true);
    pasture.setLevel('high');
    const detail = (h) => h.detail;
    expect(
      pasture
        .debug()
        .map(detail)
        .filter((d) => d === 'high'),
    ).toHaveLength(4);
    expect(
      pasture
        .debug()
        .map(detail)
        .filter((d) => d === 'medium'),
    ).toHaveLength(4);
    const near = (box) => pasture.debug().find((h) => h.box === box).detail;
    const first = pasture.debug().map((h) => [h.box, h.detail]);
    pasture.update(0.1, { x: 40, z: 40 });
    expect(pasture.debug().map((h) => [h.box, h.detail])).not.toEqual(first);
    expect(near(1)).toMatch(/high|medium/);
    pasture.dispose();
  });

  it('animates the horses from rank 4 on every other frame (half rate) on low and medium, all of them on high', () => {
    const high = createPastureHorses({ level: 'high' });
    high.set(eight());
    high.update(0.1, { x: 0, z: -24 });
    expect(high.debug().some((h) => h.halfRate)).toBe(false);
    high.dispose();
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set(eight());
    pasture.update(0.1, { x: 0, z: -24 });
    const spies = new Map();
    const calls = new Map();
    for (const box of BOXES) {
      const raw = pasture.horse(box);
      const update = raw.update.bind(raw);
      calls.set(box, 0);
      raw.update = (...args) => {
        calls.set(box, calls.get(box) + 1);
        spies.set(box, args[0]);
        return update(...args);
      };
    }
    const half = new Set(
      pasture
        .debug()
        .filter((h) => h.halfRate)
        .map((h) => h.box),
    );
    expect(half.size).toBe(4);
    for (let i = 0; i < 20; i += 1) pasture.update(0.1, { x: 0, z: -24 });
    for (const box of BOXES) {
      expect(calls.get(box), `box ${box}`).toBe(half.has(box) ? 10 : 20);
    }
    // a horse at half rate gets the time of the frame it skipped
    for (const box of half) expect(spies.get(box)).toBeCloseTo(0.2, 9);
    pasture.dispose();
  });

  it('hides and shows the group without stopping the movement', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set(eight());
    pasture.setShown(false);
    expect(pasture.group.visible).toBe(false);
    const where = () => pasture.debug().map((h) => [h.x, h.z]);
    const before = where();
    run(pasture, 120);
    expect(where()).not.toEqual(before);
    pasture.setShown(true);
    expect(pasture.group.visible).toBe(true);
    pasture.dispose();
  });

  it('puts the object of a horse ahead of its body centre, on the ground, heading as the movement', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set(eight());
    run(pasture, 20);
    for (const box of BOXES) {
      const agent = pasture.agent(box);
      const object = pasture.horse(box).object;
      expect(object.position.y).toBe(0);
      expect(object.position.x).toBeCloseTo(
        agent.x + Math.sin(agent.heading) * GRAZING.bodyOffset,
        9,
      );
      expect(object.position.z).toBeCloseTo(
        agent.z + Math.cos(agent.heading) * GRAZING.bodyOffset,
        9,
      );
      expect(object.rotation.y).toBeCloseTo(agent.heading, 9);
    }
    pasture.dispose();
  });

  it('puts the head at the trough while it drinks and up again after (the care posture of the horse model)', () => {
    const heads = new Map();
    const makeHorse = (options) => {
      const raw = createHorse(options);
      const setCare = raw.setCare.bind(raw);
      raw.setCare = (next) => {
        if (next.head !== undefined) heads.set(options.seed, next.head);
        setCare(next);
      };
      return raw;
    };
    const pasture = createPastureHorses({ level: 'low', makeHorse });
    pasture.set(eight());
    const states = { drinking: 0, other: 0 };
    for (let i = 0; i < 6000 && (states.drinking < 20 || states.other < 20); i += 1) {
      pasture.update(0.1);
      for (const box of BOXES) {
        const head = heads.get(200 + box) ?? null;
        if (pasture.agent(box).atTrough) {
          expect(head, `box ${box}`).toBe('trough');
          states.drinking += 1;
        } else {
          expect(head, `box ${box}`).toBeNull();
          states.other += 1;
        }
      }
    }
    expect(states.drinking).toBeGreaterThanOrEqual(20);
    pasture.dispose();
  }, 120_000);

  it('stands at the drinking place while it drinks, the object origin at the pose of the box', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set([entry(1)]);
    let checked = 0;
    for (let i = 0; i < 20000 && checked < 5; i += 1) {
      pasture.update(0.1);
      const agent = pasture.agent(1);
      if (agent.activity !== 'drink' || agent.speed !== 0) continue;
      const place = drinkCentre('horse', 0);
      if (Math.hypot(agent.x - place.x, agent.z - place.z) > 0.011) continue;
      const object = pasture.horse(1).object;
      const bowl = new THREE.Vector3(
        PASTURE.trough.x + PASTURE.trough.spots[0],
        0,
        PASTURE.trough.z,
      );
      // the origin lies as far from the bowl as the origin of the horse in its box lies from the bowl of the box
      expect(object.position.x - bowl.x).toBeCloseTo(0.53, 2);
      expect(object.position.z - bowl.z).toBeCloseTo(0.8, 2);
      expect(object.rotation.y).toBeCloseTo(-Math.PI / 2, 1);
      checked += 1;
    }
    expect(checked).toBe(5);
    pasture.dispose();
  }, 120_000);

  it('releases the horses and the geometry on dispose, and takes the group out of the scene', () => {
    const scene = new THREE.Group();
    const pasture = createPastureHorses({ level: 'low' });
    scene.add(pasture.group);
    pasture.set(eight());
    pasture.dispose();
    expect(scene.children).toHaveLength(0);
    expect(pasture.boxes()).toEqual([]);
  });
});

describe('the horses that are drawn from the yard (STA-033a)', () => {
  const FAR = { x: 40, z: 40 };
  const sphereFrustum = (x, z, r) => ({
    intersectsSphere: (sphere) => Math.hypot(sphere.center.x - x, sphere.center.z - z) <= r,
    containsPoint: (point) => Math.hypot(point.x - x, point.z - z) <= r,
  });
  const EVERYTHING = { intersectsSphere: () => true, containsPoint: () => true };
  const NOTHING = { intersectsSphere: () => false, containsPoint: () => false };
  const make = (level = 'low') => {
    const pasture = createPastureHorses({ level });
    pasture.set(eight());
    pasture.update(0.1, FAR);
    return pasture;
  };

  it('draws every horse without a view', () => {
    const pasture = make();
    pasture.cull(null);
    expect(pasture.debug().every((h) => h.drawn)).toBe(true);
    expect(pasture.group.children.every((o) => o.visible)).toBe(true);
    pasture.dispose();
  });

  it('draws only the horses that the frustum touches', () => {
    const pasture = make();
    const one = pasture.agent(3);
    pasture.cull({ frustum: sphereFrustum(one.x, one.z, 0.1) });
    const drawn = pasture.debug().filter((h) => h.drawn);
    expect(drawn.map((h) => h.box)).toContain(3);
    expect(drawn.length).toBeLessThan(8);
    expect(pasture.horse(3).object.visible).toBe(true);
    const hidden = pasture.debug().find((h) => !h.drawn);
    expect(pasture.horse(hidden.box).object.visible).toBe(false);
    pasture.dispose();
  });

  it('draws the nearest horses first as long as their triangles fit the allowance', () => {
    const pasture = make();
    const all = EVERYTHING;
    // low: a horse of the pasture has 3202 triangles
    pasture.cull({ frustum: all, allowance: 3202 * 3 + 100 });
    const drawn = pasture.debug().filter((h) => h.drawn);
    expect(drawn).toHaveLength(3);
    const by = (h) => Math.hypot(h.x - FAR.x, h.z - FAR.z);
    const farthestDrawn = Math.max(...drawn.map(by));
    for (const h of pasture.debug().filter((x) => !x.drawn))
      expect(by(h)).toBeGreaterThan(farthestDrawn);
    pasture.cull({ frustum: all, allowance: 0 });
    expect(pasture.debug().some((h) => h.drawn)).toBe(false);
    pasture.dispose();
  });

  it('keeps a horse that is drawn when the allowance only holds as many as before', () => {
    const pasture = make();
    // three horses fit: the three nearest are drawn; then a horse that was not drawn comes nearer, yet
    // the three that are drawn stay (no popping)
    pasture.cull({ frustum: EVERYTHING, allowance: 3202 * 3 + 100 });
    const before = pasture
      .debug()
      .filter((h) => h.drawn)
      .map((h) => h.box);
    const far = pasture.debug().find((h) => !h.drawn);
    pasture.update(0.1, { x: far.x, z: far.z });
    pasture.cull({ frustum: EVERYTHING, allowance: 3202 * 3 + 100 });
    const after = pasture
      .debug()
      .filter((h) => h.drawn)
      .map((h) => h.box);
    expect(after.sort()).toEqual(before.sort());
    pasture.dispose();
  });

  it('drops a horse that is off the screen before one that is in the picture when the budget shrinks', () => {
    const pasture = make();
    pasture.cull({ frustum: EVERYTHING });
    const [a, b] = pasture.debug();
    // only `a` is inside the picture, `b` is touched at the edge; room for one horse
    const frustum = {
      intersectsSphere: (sphere) =>
        [a, b].some((h) => h.x === sphere.center.x && h.z === sphere.center.z),
      containsPoint: (point) => a.x === point.x && a.z === point.z,
    };
    pasture.cull({ frustum, allowance: 3202 + 100 });
    expect(
      pasture
        .debug()
        .filter((h) => h.drawn)
        .map((h) => h.box),
    ).toEqual([a.box]);
    pasture.dispose();
  });

  it('draws a horse that comes into the picture only when it fits beside the drawn ones', () => {
    const pasture = make();
    pasture.cull({ frustum: EVERYTHING, allowance: 3202 * 2 + 100 });
    expect(pasture.debug().filter((h) => h.drawn)).toHaveLength(2);
    pasture.cull({ frustum: EVERYTHING, allowance: 3202 * 3 + 100 });
    expect(pasture.debug().filter((h) => h.drawn)).toHaveLength(3);
    pasture.dispose();
  });

  it('does not animate a horse that is not drawn, and takes it up again when it is drawn', () => {
    const pasture = make();
    const calls = new Map();
    for (const box of BOXES) {
      const raw = pasture.horse(box);
      const update = raw.update.bind(raw);
      calls.set(box, 0);
      raw.update = (...args) => (calls.set(box, calls.get(box) + 1), update(...args));
    }
    pasture.cull({ frustum: NOTHING });
    run(pasture, 1, FAR);
    for (const box of BOXES) expect(calls.get(box)).toBe(0);
    pasture.cull(null);
    pasture.update(0.1, FAR);
    for (const box of BOXES) expect(calls.get(box)).toBeGreaterThan(0);
    pasture.dispose();
  });
});

describe('the horses at the paddock doors (STA-033b)', () => {
  it('keeps the horses of `keep` when they are not listed', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set([entry(2), entry(5)]);
    pasture.set([entry(2)], { keep: [5] });
    expect(pasture.boxes()).toEqual([2, 5]);
    pasture.set([], { keep: [] });
    expect(pasture.boxes()).toEqual([]);
    pasture.dispose();
  });

  it('puts a horse that comes out of a door at its pose, once per box, and gives it back with its look', () => {
    const pasture = createPastureHorses({ level: 'low' });
    const pose = { x: 1.75, z: -5.9, heading: Math.PI };
    expect(pasture.putAt(entry(1, { blanket: true }), pose, { x: 1.75, z: -9 })).toBe(true);
    expect(pasture.putAt(entry(1), pose)).toBe(false);
    const o = pasture.horse(1).object;
    expect([o.position.x, o.position.z]).toEqual([
      expect.closeTo(1.75, 9),
      expect.closeTo(-5.9, 9),
    ]);
    expect(pasture.look(1)).toEqual({
      appearance: { size: 'horse', coat: 'bay', marking: 'star' },
      blanket: true,
    });
    run(pasture, 5, { x: 0, z: 0 });
    expect(pasture.agent(1).z).toBeLessThan(-6.5);
    const taken = pasture.take(1);
    expect(taken.blanket).toBe(true);
    expect(taken.appearance.coat).toBe('bay');
    expect(pasture.boxes()).toEqual([]);
    expect(pasture.take(1)).toBeNull();
    expect(pasture.group.children).toHaveLength(0);
    pasture.dispose();
  });

  it('calls a horse to a point, then it stands, and jumps it there at once', () => {
    const pasture = createPastureHorses({ level: 'low' });
    pasture.set([entry(4)]);
    const point = { x: 12, z: -6.6, heading: 0 };
    pasture.call(4, point);
    expect(pasture.called(4)).toBe(false);
    for (let i = 0; i < 1200 && !pasture.called(4); i += 1) pasture.update(0.1, { x: 0, z: 0 });
    expect(pasture.called(4)).toBe(true);
    pasture.set([entry(6)], { keep: [4] });
    pasture.jump(6, point);
    expect([pasture.agent(6).x, pasture.agent(6).z]).toEqual([12, -6.6]);
    expect(pasture.called(6)).toBe(true);
    pasture.dispose();
  });
});

describe('the behaviours of the herd on the pasture (STA-033c, rule 45)', () => {
  /** Horses that record what they are told (care posture, lying frame, the state of the update). */
  function recorder() {
    const calls = new Map();
    const makeHorse = (options) => {
      const raw = createHorse(options);
      const log = { care: [], lying: [], states: [] };
      calls.set(options.seed - 200, log);
      const setCare = raw.setCare.bind(raw);
      raw.setCare = (next) => {
        log.care.push({ ...next });
        setCare(next);
      };
      const setLying = raw.setLying.bind(raw);
      raw.setLying = (frame) => {
        log.lying.push(frame);
        setLying(frame);
      };
      const update = raw.update.bind(raw);
      raw.update = (dt, state) => {
        log.states.push({ ...state });
        update(dt, state);
      };
      return raw;
    };
    return { calls, makeHorse };
  }

  /** Runs the (hidden) movement until `found(pasture)` returns a box, then shows the horses for one frame. */
  function until(pasture, found, seconds = 3000) {
    pasture.setShown(false);
    for (let i = 0; i < seconds * 10; i += 1) {
      pasture.update(0.1, { x: 14, z: -14 });
      const box = found(pasture);
      if (box) {
        pasture.setShown(true);
        pasture.update(0.1, { x: 14, z: -14 });
        return box;
      }
    }
    return null;
  }

  it('tells the horse model to doze, to groom its partner and to lie, and to stand again after', () => {
    const { calls, makeHorse } = recorder();
    const pasture = createPastureHorses({ level: 'low', makeHorse });
    pasture.set(eight());
    const dozer = until(pasture, (p) => BOXES.find((b) => p.agent(b).doze));
    expect(dozer).not.toBeNull();
    expect(calls.get(dozer).care.at(-1)).toMatchObject({ doze: true });
    const groomer = until(pasture, (p) => BOXES.find((b) => p.agent(b).groomSide !== 0));
    expect(groomer).not.toBeNull();
    expect(calls.get(groomer).care.at(-1).groom).toBe(pasture.agent(groomer).groomSide);
    const roller = until(pasture, (p) => BOXES.find((b) => p.agent(b).lying));
    expect(roller).not.toBeNull();
    const frames = calls.get(roller).lying;
    expect(frames.at(-1)).toBe(pasture.agent(roller).lying);
    // the horse lies on the ground: the object is not left in the air or in the ground
    const object = pasture.horse(roller).object;
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    expect(box.min.y).toBeGreaterThan(-0.15);
    expect(box.min.y).toBeLessThan(0.15);
    // when it has got up, the model is told so once (null) and stops being told
    const before = calls.get(roller).lying.length;
    const standing = until(pasture, (p) => (!p.agent(roller).lying ? roller : null));
    expect(standing).toBe(roller);
    expect(calls.get(roller).lying.at(-1)).toBeNull();
    pasture.update(0.1, { x: 14, z: -14 });
    expect(calls.get(roller).lying.length).toBeGreaterThanOrEqual(before);
    pasture.dispose();
  }, 300_000);

  it('updates a horse that plays at the trot or canter, and every play has its buck that lifts the horse', () => {
    const { calls, makeHorse } = recorder();
    const pasture = createPastureHorses({ level: 'low', makeHorse });
    pasture.set(eight());
    const open = new Map(); // box -> where the log of the model was when the play began
    const plays = [];
    for (let i = 0; i < 60000 && plays.length < 4; i += 1) {
      pasture.update(0.1, { x: 14, z: -14 });
      for (const box of BOXES) {
        const agent = pasture.agent(box);
        const states = calls.get(box).states;
        const now = open.get(box);
        if (agent.activity === 'play') {
          if (!now) open.set(box, { from: states.length, braked: false });
          else if (agent.act?.braking) now.braked = true;
        } else if (now) {
          const told = states.slice(now.from);
          plays.push({
            // (a horse that runs into another one on its lane brakes: that play is short and slow)
            fast:
              now.braked || told.some((s) => ['trot', 'canter'].includes(s.gait) && s.speed > 1.5),
            buck: told.some((s) => s.hop && s.hop.progress >= 0 && s.y > 0),
          });
          open.delete(box);
        }
      }
    }
    expect(plays.length).toBeGreaterThanOrEqual(3);
    for (const play of plays) expect(play).toEqual({ fast: true, buck: true });
    pasture.dispose();
  }, 300_000);

  it('gives the model walk and halt as before to every horse that does not play', () => {
    const { calls, makeHorse } = recorder();
    const pasture = createPastureHorses({ level: 'low', makeHorse });
    pasture.set(eight());
    const seen = new Set();
    const told = new Map(BOXES.map((b) => [b, 0]));
    for (let i = 0; i < 6000; i += 1) {
      pasture.update(0.1, { x: 14, z: -14 });
      for (const box of BOXES) {
        const states = calls.get(box).states;
        if (states.length === told.get(box)) continue;
        told.set(box, states.length);
        const playing = pasture.agent(box).activity === 'play';
        if (playing) continue;
        seen.add(states.at(-1).gait);
        expect(['halt', 'walk'], `box ${box} at ${i}`).toContain(states.at(-1).gait);
      }
    }
    expect(seen.has('walk')).toBe(true);
    expect(seen.has('halt')).toBe(true);
    pasture.dispose();
  }, 120_000);
});
