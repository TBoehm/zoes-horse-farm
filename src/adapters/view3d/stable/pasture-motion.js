// The movement of the horses on the pasture (STA-033a, rule 45; docs/specs/pferdestall/STA-033-koppel.md).
// Pure: no three.js, no DOM, no clock. The randomness is injected. It builds on horse/grazing-logic.js
// (graze, look up, walk a few steps to the next spot) and adds the drink at the trough and the rules
// of the herd: the horses keep away from each other, from the trough and from the shelter, and stay
// inside the fence.
//
//   pastureArea()                     the grass as a grazing-logic area, the trough and the shelter as keep-out circles
//   bodyGap(a, b)                     m between the bodies (capsules) of two horses { x, z, heading }; < 0 inside each other
//   bodyRectGap(horse, rect)          the same between a horse and a rectangle { x0, x1, z0, z1 }
//   drinkCentre(size, spot)           where the body centre of a horse stands at a drinking place, and its heading
//   drinkRoute(from, spot, size)      the way points to that place: from the east end of the trough, along it
//   createHerd({ count, rng, sizes, spawns })
//     .add(size) / .remove(agent)     a horse comes onto the pasture at a free place (null when none) / leaves it
//     .agents[i]                      { x, z, heading, speed, turnRate, graze (0..1), activity, spot, size }
//                                     (x, z: the BODY CENTRE, see grazing-logic.js; the object origin of the horse
//                                     is GRAZING.bodyOffset ahead of it); activity is 'graze' | 'look' | 'turn' |
//                                     'walk' | 'drink' ('drink': the head at the trough, the horse stands at its place)
//     .addAt(pose, size, walkTo)      a horse that comes through the paddock door (STA-033b): it stands at `pose` (body
//                                     centre { x, z, heading }) and walks on to `walkTo` { x, z } when given; always added
//     .call(agent, point)             the horse walks to `point` at TUNING.stable.pasture.callSpeedMps (STA-033b: it is
//                                     called to its door); it gives up a place at the trough; `.called(agent)` tells
//                                     when it has arrived (then it stands still until it is removed)
//     .jump(agent, point)             the horse is at `point` at once (the veil of a long way), standing
//     .step(dt)                       advances all horses (dt is cut to 0.1 s)
//
// A horse drinks at the place at the west end of the trough, one horse at a time, always facing west (the
// pose of the box: the trough lies on its right). It comes in from the east end and walks along the
// trough to its place. When it leaves, it walks on in a straight line to the west until its tail has
// cleared the trough (it cannot turn on the spot there: the tail would swing into the trough), then away.
import { TUNING } from '../../../domain/sim/tuning.js';
import {
  GRAZER_STATES,
  GRAZING,
  createGrazer,
  distanceToSegment,
  insideArea,
  stepGrazer,
} from '../horse/grazing-logic.js';
import { smoothTo } from '../horse/spring.js';
import { PASTURE, pastureDrinkSpots, pastureObstacles, pastureSpawns } from './layout.js';

const P = TUNING.stable.pasture;
const MAX_STEP_S = 0.1;
const TWO_PI = Math.PI * 2;
const wrap = (a) => a - TWO_PI * Math.round(a / TWO_PI);
const between = (rng, [a, b]) => a + (b - a) * rng();

/** The tuning of grazing-logic.js with the values of the pasture (the chance of a drink is decided here). */
const GRAZING_TUNED = Object.freeze({
  ...GRAZING,
  grazeTime: P.grazeS,
  lookTime: P.lookS,
  // of the looks that do not end at the trough, this share ends with a few steps
  lookThenMove: P.moveChance / (1 - P.drinkChance),
  stepDistance: P.stepM,
  walkSpeed: P.walkSpeedMps,
  arrive: P.arriveM,
});

/** The tuning of a horse that is called: the pace of the lead, every look and graze given up. */
const CALL_TUNED = Object.freeze({
  ...GRAZING_TUNED,
  walkSpeed: P.callSpeedMps,
  lookThenMove: 0,
});

// --- the area ---------------------------------------------------------------------------------------

/** Circles { x, z, r } that cover a rectangle and the way a horse body keeps from it (grid of at most 2 m). */
function circlesOf(rect) {
  const nx = Math.max(2, Math.ceil((rect.x1 - rect.x0) / 2) + 1);
  const nz = Math.max(2, Math.ceil((rect.z1 - rect.z0) / 2) + 1);
  const sx = (rect.x1 - rect.x0) / (nx - 1);
  const sz = (rect.z1 - rect.z0) / (nz - 1);
  const r = GRAZING.bodyRadius + Math.hypot(sx, sz) / 2;
  const out = [];
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      out.push(Object.freeze({ x: rect.x0 + i * sx, z: rect.z0 + j * sz, r }));
    }
  }
  return out;
}

let areaCache = null;
/** The grass as an area of grazing-logic.js (not turned), with the trough and the shelter as keep-out circles. */
export function pastureArea() {
  if (!areaCache) {
    const a = PASTURE.area;
    areaCache = Object.freeze({
      x: (a.x0 + a.x1) / 2,
      z: (a.z0 + a.z1) / 2,
      width: a.x1 - a.x0,
      depth: a.z1 - a.z0,
      rotation: 0,
      avoid: Object.freeze(pastureObstacles().flatMap(circlesOf)),
    });
  }
  return areaCache;
}

// --- the body of a horse as a capsule ----------------------------------------------------------------

const cross = (ax, az, bx, bz) => ax * bz - az * bx;

function segmentsCross(a, b) {
  const d1 = cross(b.x1 - b.x0, b.z1 - b.z0, a.x0 - b.x0, a.z0 - b.z0);
  const d2 = cross(b.x1 - b.x0, b.z1 - b.z0, a.x1 - b.x0, a.z1 - b.z0);
  const d3 = cross(a.x1 - a.x0, a.z1 - a.z0, b.x0 - a.x0, b.z0 - a.z0);
  const d4 = cross(a.x1 - a.x0, a.z1 - a.z0, b.x1 - a.x0, b.z1 - a.z0);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function segmentDistance(a, b) {
  if (segmentsCross(a, b)) return 0;
  return Math.min(
    distanceToSegment(a.x0, a.z0, b.x0, b.z0, b.x1, b.z1),
    distanceToSegment(a.x1, a.z1, b.x0, b.z0, b.x1, b.z1),
    distanceToSegment(b.x0, b.z0, a.x0, a.z0, a.x1, a.z1),
    distanceToSegment(b.x1, b.z1, a.x0, a.z0, a.x1, a.z1),
  );
}

/** The axis of the body: from the tail end to the front end of the capsule, through the body centre. */
function axisOf(h) {
  const sx = Math.sin(h.heading) * P.bodyHalfLengthM;
  const sz = Math.cos(h.heading) * P.bodyHalfLengthM;
  return { x0: h.x - sx, z0: h.z - sz, x1: h.x + sx, z1: h.z + sz };
}

/** The distance between the bodies of two horses (capsules round the body axis); below 0: they are inside each other. */
export function bodyGap(a, b) {
  return segmentDistance(axisOf(a), axisOf(b)) - 2 * P.bodyRadiusM;
}

/** The distance between the body of a horse and a rectangle { x0, x1, z0, z1 }; below 0: the horse is in it. */
export function bodyRectGap(horse, rect) {
  const axis = axisOf(horse);
  const inside = (x, z) => x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1;
  let d;
  if (inside(axis.x0, axis.z0) || inside(axis.x1, axis.z1)) d = 0;
  else {
    const edges = [
      { x0: rect.x0, z0: rect.z0, x1: rect.x1, z1: rect.z0 },
      { x0: rect.x1, z0: rect.z0, x1: rect.x1, z1: rect.z1 },
      { x0: rect.x1, z0: rect.z1, x1: rect.x0, z1: rect.z1 },
      { x0: rect.x0, z0: rect.z1, x1: rect.x0, z1: rect.z0 },
    ];
    d = Math.min(...edges.map((e) => segmentDistance(axis, e)));
  }
  return d - P.bodyRadiusM;
}

// --- the trough ----------------------------------------------------------------------------------------

/** Body centre and heading of a horse of `size` at drinking place `spot` (0: the first). */
export function drinkCentre(size, spot) {
  const { origin } = pastureDrinkSpots(size)[spot];
  return {
    x: origin.x - Math.sin(origin.heading) * GRAZING.bodyOffset,
    z: origin.z - Math.cos(origin.heading) * GRAZING.bodyOffset,
    heading: origin.heading,
  };
}

/**
 * The way points from `from` to the drinking place `spot`: round the north side of the trough when the
 * horse is there, then to the stage east of the trough end, then west along the trough to the place.
 */
export function drinkRoute(from, spot, size = 'horse') {
  const t = PASTURE.trough;
  const place = drinkCentre(size, spot);
  const stageX = t.x + t.length / 2 + P.drinkStageM;
  const north = t.z - t.depth / 2 - 2.5;
  const points = [];
  if (from.z <= place.z && from.x < stageX) {
    if (from.z > north) points.push({ x: from.x, z: north });
    points.push({ x: stageX, z: Math.min(from.z, north) });
  }
  // the last legs run a little south of the place (the settling moves the horse the rest): a horse that
  // drifts to the north of its line on the way must not touch the trough
  points.push({ x: stageX, z: place.z + 0.3 }, { x: place.x, z: place.z + 0.15 });
  return points;
}

/** The way points of a horse that leaves the place: straight on to the west, then away to the south-west. */
function leaveRoute(place, minX) {
  const x1 = place.x - P.drinkLeaveM;
  return [
    { x: x1, z: place.z },
    { x: Math.max(minX, x1 - 1.5), z: place.z + 3.2 },
  ];
}

// --- the herd ------------------------------------------------------------------------------------------

/** A horse of the herd; `g` is its grazer of grazing-logic.js, `task` the walk to the trough and away. */
function createAgent({ spawn, size, rng }) {
  const g = createGrazer({ x: spawn.x, z: spawn.z, heading: spawn.heading, rng });
  const agent = {
    size,
    g,
    task: null, // { phase: 'approach' | 'settle' | 'drink' | 'leave' | 'call' | 'called', spot, route, timer }
    stalledS: 0,
    get x() {
      return g.x;
    },
    get z() {
      return g.z;
    },
    get heading() {
      return g.heading;
    },
    get speed() {
      return g.speed;
    },
    get turnRate() {
      return g.turnRate;
    },
    get graze() {
      return g.graze;
    },
    get spot() {
      return agent.task && agent.task.phase !== 'approach' ? agent.task.spot : null;
    },
    get activity() {
      const phase = agent.task?.phase;
      if (phase === 'settle' || phase === 'drink') return 'drink';
      return g.state;
    },
  };
  return agent;
}

/**
 * The horses of the pasture: `count` of them (at most the places of `pastureSpawns`), of `sizes[i]`
 * ('horse' | 'pony'), starting at `spawns`.
 */
export function createHerd({ count = 8, rng, sizes = [], spawns = pastureSpawns(count) } = {}) {
  const area = pastureArea();
  const minX = PASTURE.area.x0 + GRAZING.margin + 0.1;
  const agents = spawns.map((spawn, i) =>
    createAgent({ spawn, size: sizes[i] === 'pony' ? 'pony' : 'horse', rng }),
  );
  const grazers = agents.map((a) => a.g);
  const owner = pastureDrinkSpots('horse').map(() => null); // the agent at each drinking place (from the start of its way until it has left)

  const aim = (a, point, walkOnly = false) => {
    const g = a.g;
    g.target = point;
    const err = Math.abs(wrap(Math.atan2(point.x - g.x, point.z - g.z) - g.heading));
    g.state = !walkOnly && err > 0.5 ? GRAZER_STATES.turn : GRAZER_STATES.walk;
  };

  const startGraze = (a) => {
    a.g.target = null;
    a.g.state = GRAZER_STATES.graze;
    a.g.timer = between(rng, P.grazeS);
  };

  const release = (a) => {
    for (let k = 0; k < owner.length; k += 1) if (owner[k] === a) owner[k] = null;
  };

  /** The first free drinking place, or -1. */
  const freeSpot = () => owner.indexOf(null);

  function startDrink(a) {
    const spot = freeSpot();
    if (spot < 0) return false;
    owner[spot] = a;
    a.task = { phase: 'approach', spot, route: drinkRoute(a.g, spot, a.size), timer: 0 };
    aim(a, a.task.route[0]);
    return true;
  }

  /** A way point is reached (the grazer has started to graze there): the next one, or the next phase. */
  function reached(a) {
    const task = a.task;
    task.route.shift();
    if (task.route.length > 0) {
      aim(a, task.route[0], task.phase === 'leave');
      return;
    }
    if (task.phase === 'approach') {
      task.phase = 'settle';
      a.g.target = null;
    } else {
      release(a);
      a.task = null; // the grazer grazes where it stands
    }
  }

  function settle(a, dt) {
    const g = a.g;
    const place = drinkCentre(a.size, a.task.spot);
    const k = 1 - Math.exp(-4 * dt);
    g.x += (place.x - g.x) * k;
    g.z += (place.z - g.z) * k;
    g.heading = wrap(g.heading + wrap(place.heading - g.heading) * k);
    g.speed = 0;
    g.turnRate = 0;
    smoothTo(g.headDown, 0, GRAZING.headOmega, dt);
    g.graze = 0;
    if (
      Math.hypot(place.x - g.x, place.z - g.z) < 0.01 &&
      Math.abs(wrap(place.heading - g.heading)) < 0.02
    ) {
      g.x = place.x;
      g.z = place.z;
      g.heading = place.heading;
      a.task.phase = 'drink';
      a.task.timer = between(rng, P.drinkS);
    }
  }

  function drinking(a, dt) {
    const g = a.g;
    smoothTo(g.headDown, 0, GRAZING.headOmega, dt);
    g.graze = 0;
    a.task.timer -= dt;
    if (a.task.timer > 0) return;
    const place = drinkCentre(a.size, a.task.spot);
    a.task.phase = 'leave';
    a.task.route = leaveRoute(place, minX);
    aim(a, a.task.route[0], true);
  }

  /** The place that the body would take, checked against the others and the fence; true: it may. */
  const allowed = (a, before) => {
    const g = a.g;
    if (!insideArea(area, g.x, g.z, GRAZING.bodyRadius)) return false;
    for (const other of agents) {
      if (other === a) continue;
      const gap = bodyGap(g, other.g);
      if (gap < P.minGapM && gap < bodyGap(before, other.g)) return false;
    }
    return true;
  };

  function move(a, dt) {
    const g = a.g;
    const task = a.task;
    const before = { x: g.x, z: g.z, heading: g.heading };
    const wasWalking = g.state === GRAZER_STATES.walk;
    // the look that ends now may end at the trough
    if (
      !task &&
      g.state === GRAZER_STATES.look &&
      g.timer - dt <= 0 &&
      rng() < P.drinkChance &&
      startDrink(a)
    ) {
      return;
    }
    stepGrazer(g, dt, area, grazers, rng, GRAZING_TUNED);
    if (!allowed(a, before)) {
      g.x = before.x;
      g.z = before.z;
      g.heading = before.heading;
      g.speed = 0;
      a.stalledS += dt;
      // a way to the trough that stays blocked is given up (the way away is waited for)
      if (task?.phase === 'approach' && a.stalledS > P.stallS) {
        release(a);
        a.task = null;
        startGraze(a);
        a.stalledS = 0;
      } else if (!task && a.stalledS > P.stallS && g.target) {
        startGraze(a);
        a.stalledS = 0;
      }
      return;
    }
    a.stalledS = 0;
    if (task && wasWalking && g.state === GRAZER_STATES.graze) reached(a);
  }

  /** A called horse walks to its point (the way is not checked against the fence), then stands. */
  function calling(a, dt) {
    const g = a.g;
    const task = a.task;
    if (task.phase === 'called') {
      g.speed = 0;
      g.turnRate = 0;
      g.graze = 0;
      smoothTo(g.headDown, 0, GRAZING.headOmega, dt);
      return;
    }
    const before = { x: g.x, z: g.z, heading: g.heading };
    const wasWalking = g.state === GRAZER_STATES.walk;
    stepGrazer(g, dt, area, grazers, rng, CALL_TUNED);
    if (!allowed(a, before)) {
      g.x = before.x;
      g.z = before.z;
      g.heading = before.heading;
      g.speed = 0;
      a.stalledS += dt;
      return;
    }
    a.stalledS = 0;
    if (wasWalking && g.state === GRAZER_STATES.graze) {
      task.phase = 'called';
      g.target = null;
    } else if (g.state === GRAZER_STATES.graze) {
      // a grazer that stopped for another reason is sent on again
      aim(a, task.route[0]);
    }
  }

  function advance(a, dt) {
    const phase = a.task?.phase;
    const spot = a.task?.spot;
    if (phase === 'call' || phase === 'called') calling(a, dt);
    else if (phase === 'settle') settle(a, dt);
    else if (phase === 'drink') drinking(a, dt);
    else move(a, dt);
    // the place at the trough is given back when the horse has gone a few metres
    if (phase === 'leave') {
      const place = drinkCentre(a.size, spot);
      if (Math.hypot(a.g.x - place.x, a.g.z - place.z) > 2.5) release(a);
    }
  }

  /** A place { x, z, heading } for a new horse: the one of the layout that is farthest from the horses, or null. */
  function freeSpawn() {
    let best = null;
    let bestGap = P.minGapM;
    for (const spawn of pastureSpawns(8)) {
      const gap = Math.min(...agents.map((a) => bodyGap(spawn, a.g)), Infinity);
      if (gap > bestGap) {
        best = spawn;
        bestGap = gap;
      }
    }
    return best;
  }

  return {
    agents,
    area,
    /** A horse of `size` comes onto the pasture at a free place; the new agent, or null when there is none. */
    add(size = 'horse') {
      const spawn = freeSpawn();
      if (!spawn) return null;
      const agent = createAgent({ spawn, size: size === 'pony' ? 'pony' : 'horse', rng });
      agents.push(agent);
      grazers.push(agent.g);
      return agent;
    },
    /** A horse comes through a paddock door: at `pose`, then on to `walkTo` (STA-033b). */
    addAt(pose, size = 'horse', walkTo = null) {
      const agent = createAgent({ spawn: pose, size: size === 'pony' ? 'pony' : 'horse', rng });
      agents.push(agent);
      grazers.push(agent.g);
      if (walkTo) aim(agent, walkTo, true);
      return agent;
    },
    /** The horse is called to `point` (a body centre); it walks there at the call pace. */
    call(agent, point) {
      release(agent);
      agent.task = { phase: 'call', spot: null, route: [{ x: point.x, z: point.z }], timer: 0 };
      agent.stalledS = 0;
      aim(agent, point);
    },
    /** Whether a called horse has arrived. */
    called: (agent) => agent.task?.phase === 'called',
    /** The horse is at `point` at once and stands (the veil of a long way). */
    jump(agent, point) {
      release(agent);
      const g = agent.g;
      g.x = point.x;
      g.z = point.z;
      g.heading = point.heading ?? g.heading;
      g.speed = 0;
      g.turnRate = 0;
      g.target = null;
      g.state = GRAZER_STATES.graze;
      agent.task = { phase: 'called', spot: null, route: [], timer: 0 };
    },
    /** A horse leaves the pasture (it gives back its place at the trough). */
    remove(agent) {
      const i = agents.indexOf(agent);
      if (i < 0) return;
      release(agent);
      agents.splice(i, 1);
      grazers.splice(i, 1);
    },
    step(dt) {
      const h = Math.min(Math.max(dt, 0), MAX_STEP_S);
      if (h === 0) return;
      for (const a of agents) advance(a, h);
    },
  };
}
