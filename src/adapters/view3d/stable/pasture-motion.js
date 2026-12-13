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
  followAfterRoll,
  nextActivity,
  planTurnOut,
  rollDue,
} from '../../../domain/stable/herd.js';
import {
  GRAZER_STATES,
  GRAZING,
  createGrazer,
  distanceToSegment,
  insideArea,
  pickSpot,
  stepGrazer,
} from '../horse/grazing-logic.js';
import { createLying, hurryLying, lyingSeconds, stepLying } from '../horse/lying-pose.js';
import { clamp } from '../horse/math.js';
import { smoothTo } from '../horse/spring.js';
import { PASTURE, pastureDrinkSpots, pastureObstacles, pastureSpawns } from './layout.js';

const P = TUNING.stable.pasture;
const H = TUNING.stable.herd;
const MAX_STEP_S = 0.1;
const WALKING_SPEED = 0.15;
const TWO_PI = Math.PI * 2;
const wrap = (a) => a - TWO_PI * Math.round(a / TWO_PI);
const between = (rng, [a, b]) => a + (b - a) * rng();

/** The tuning of grazing-logic.js with the values of the pasture (the chance of a drink is decided here). */
const GRAZING_TUNED = Object.freeze({
  ...GRAZING,
  grazeTime: P.grazeS,
  lookTime: P.lookS,
  // every look ends in the decision of the herd (herd.js), never in a few steps of its own
  lookThenMove: 0,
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

/** The gait of a horse at `speed` (m/s): the thresholds of the riding simulation (TUNING.speeds). */
function gaitOf(speed, running) {
  if (running && speed >= TUNING.speeds.canterMin - 0.5) return 'canter';
  if (running && speed >= TUNING.speeds.trotMin) return 'trot';
  return speed >= WALKING_SPEED ? 'walk' : 'halt';
}

/** A horse of the herd; `g` is its grazer of grazing-logic.js, `task` the walk to the trough and away. */
function createAgent({ spawn, size, rng, id, nowS = 0, turnOut = false, rollAtS = null }) {
  const g = createGrazer({ x: spawn.x, z: spawn.z, heading: spawn.heading, rng });
  const agent = {
    id,
    size,
    g,
    task: null, // { phase: 'approach' | 'settle' | 'drink' | 'leave' | 'call' | 'called', spot, route, timer }
    act: null, // the behaviour of the herd: { kind: 'doze' | 'roll' | 'groom' | 'play', phase, ... }
    stalledS: 0,
    cameS: nowS, // the stable time at which the horse came onto the pasture
    rollAtS: rollAtS ?? (turnOut ? planTurnOut(rng).rollAtS : null), // s after it came out; null: no roll planned
    rolled: false,
    lastRoll: null, // { atS, follow, origin }: when the horse started its last roll, and the place of the roll it followed (or null)
    blockedS: 0, // the time that the horse was held back by another one (all in all)
    rollRetryS: 0,
    rollWayFailS: null, // since when the way to the sand of a roll that is due fails
    episodeKind: null, // the behaviour that the horse has shown for episodeS seconds (the herd keeps its shares)
    episodeS: 0,
    y: 0, // m, the buck of a play
    hop: null, // { progress } while it bucks
    lyingFrame: null,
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
    get gait() {
      return gaitOf(g.speed, agent.act?.kind === 'play');
    },
    /** The horse dozes: the head low, the eyes half shut. */
    get doze() {
      return agent.act?.kind === 'doze' && agent.act.phase === 'do';
    },
    /** -1 | 0 | 1: the horse grooms its partner, who is on its left (1) or right (-1). */
    get groomSide() {
      return agent.act?.kind === 'groom' && agent.act.phase === 'do' ? agent.act.side : 0;
    },
    /** The horse that this one is grooming or going to groom (they touch each other), or null. */
    get groomMate() {
      return agent.act?.kind === 'groom' ? agent.act.mate : null;
    },
    /** The pose of the lying horse (lying-pose.js), or null. */
    get lying() {
      return agent.lyingFrame;
    },
    /** The head is at the trough (it settles at its place or drinks). */
    get atTrough() {
      const phase = agent.task?.phase;
      return phase === 'settle' || phase === 'drink';
    },
    /**
     * The behaviour that the horse shows, whole: the walk to its place, the wait, the walk away belong to the
     * behaviour of the herd that they are part of ('walk' and 'turn' are only the steps it takes by itself).
     */
    get activity() {
      if (agent.act) return agent.act.kind;
      const phase = agent.task?.phase;
      if (phase && phase !== 'call' && phase !== 'called') return 'drink';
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
  // the grass for the horses that graze: the sand of the roll is left free for the rolls (a horse that stands on it
  // may leave it again, it is not shut in)
  const sandArea = Object.freeze({
    ...area,
    avoid: Object.freeze([
      ...area.avoid,
      Object.freeze({
        x: PASTURE.roll.x,
        z: PASTURE.roll.z,
        r: PASTURE.roll.radius + H.sandKeepFreeM,
      }),
    ]),
  });
  const grazeArea = (g) =>
    Math.hypot(g.x - PASTURE.roll.x, g.z - PASTURE.roll.z) < PASTURE.roll.radius + H.sandKeepFreeM
      ? area
      : sandArea;
  const minX = PASTURE.area.x0 + GRAZING.margin + 0.1;
  let nextId = 0;
  let nowS = 0; // the time of the herd (s)
  let lastPlayEndS = -Infinity;
  const starts = {}; // how often each behaviour was chosen
  const endedFor = {}; // how often a behaviour was ended for a reason other than its time ('groomBoxedIn')
  const seconds = {}; // horse-seconds that each behaviour has been shown (the herd keeps its shares, herd.js)
  const rollers = new Set(); // the horses that roll (at most H.rollSpotsMax at once: the sand has room for two)
  const orders = []; // a horse that follows a roll: { id, spot, atS, untilS }
  const agents = spawns.map((spawn, i) =>
    createAgent({ spawn, size: sizes[i] === 'pony' ? 'pony' : 'horse', rng, id: nextId++ }),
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

  /** The horse stands at the drinking place `place` already, and no other horse is near it. */
  const atPlace = (a, place) =>
    nearPlace(a, place) && agents.every((o) => o === a || bodyGap(place, o.g) >= P.minGapM);
  /** The horse stands near the drinking place and faces about as the place does (it need not turn about). */
  const nearPlace = (a, place) =>
    Math.hypot(place.x - a.g.x, place.z - a.g.z) < 1.5 &&
    Math.abs(wrap(place.heading - a.g.heading)) < 0.5;

  /** The first free drinking place, or -1. */
  const freeSpot = () => owner.indexOf(null);

  /** Another horse stands so near the drinking place `spot` that a horse at it would be too near. */
  const placeCrowded = (a, spot) => {
    const place = drinkCentre(a.size, spot);
    // (a little more than the gap: the horse settles into the place from the side)
    return agents.some((o) => o !== a && bodyGap(place, o.g) < P.minGapM + 0.15);
  };

  function startDrink(a) {
    const spot = freeSpot();
    if (spot < 0 || placeCrowded(a, spot)) return false;
    owner[spot] = a;
    a.task = { phase: 'approach', spot, route: drinkRoute(a.g, spot, a.size), timer: 0 };
    const place = drinkCentre(a.size, spot);
    if (atPlace(a, place)) {
      // a horse that stands at the place already settles there (no turn about beside the trough)
      a.task.phase = 'settle';
      a.g.target = null;
      return true;
    }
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
    if (task.phase === 'approach' && placeCrowded(a, task.spot)) {
      // another horse stands near the place now: no drink this time
      release(a);
      a.task = null;
    } else if (task.phase === 'approach') {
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
    const before = { x: g.x, z: g.z, heading: g.heading };
    const k = 1 - Math.exp(-4 * dt);
    g.x += (place.x - g.x) * k;
    g.z += (place.z - g.z) * k;
    g.heading = wrap(g.heading + wrap(place.heading - g.heading) * k);
    g.speed = 0;
    g.turnRate = 0;
    smoothTo(g.headDown, 0, GRAZING.headOmega, dt);
    g.graze = 0;
    if (!allowed(a, before)) {
      // a horse stands too near the place now: it does not settle into it (no drink this time)
      g.x = before.x;
      g.z = before.z;
      g.heading = before.heading;
      a.stalledS += dt;
      if (a.stalledS > P.stallS) {
        release(a);
        a.task = null;
        startGraze(a);
        a.stalledS = 0;
      }
      return;
    }
    a.stalledS = 0;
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
  const allowed = (a, before, mate = null) => {
    const g = a.g;
    if (!insideArea(area, g.x, g.z, GRAZING.bodyRadius)) return false;
    for (const other of agents) {
      if (other === a || other === mate) continue;
      // a horse that lies takes more room than one that stands
      const lying =
        other.act?.kind === 'roll' && (other.act.phase === 'lie' || other.act.phase === 'settle');
      // a pair that grooms has room around it (it must be able to part again)
      const pair =
        other.act?.kind === 'groom' &&
        (other.act.phase === 'settle' || other.act.phase === 'do' || other.act.phase === 'away');
      const need = P.minGapM + (lying ? H.lyingGapExtraM : 0) + (pair ? H.groomRoomM : 0);
      const gap = bodyGap(g, other.g);
      if (gap < need && gap < bodyGap(before, other.g)) return false;
    }
    return true;
  };

  // --- the behaviours of the herd (R45, STA-033c): doze, roll, groom, play ---------------------------------

  /** What the horse shows for the shares of the time: its activity, the turn counting as walk. */
  const shownKind = (a) => (a.activity === 'turn' ? 'walk' : a.activity);
  const byId = (id) => agents.find((o) => o.id === id) ?? null;
  const isFree = (a) =>
    !a.act && !a.task && (a.g.state === GRAZER_STATES.graze || a.g.state === GRAZER_STATES.look);
  const kindOf = (a) => {
    if (a.act) return a.act.kind;
    if (a.task) return 'drink';
    return a.g.state === GRAZER_STATES.turn ? 'walk' : a.g.state;
  };
  const othersOf = (a) =>
    agents.filter((o) => o !== a).map((o) => ({ id: o.id, kind: kindOf(o), free: isFree(o) }));
  const forward = (heading) => ({ x: Math.sin(heading), z: Math.cos(heading) });

  /** The body centre `point` is on the grass (`inset` m from the fence) and `extra` m clear of the keep-out circles. */
  function pointFree(point, extra = 0, inset = GRAZING.bodyRadius) {
    if (!insideArea(area, point.x, point.z, inset)) return false;
    return area.avoid.every((c) => Math.hypot(point.x - c.x, point.z - c.z) >= c.r + extra);
  }

  /** The straight way from `from` to `to` keeps clear of the keep-out circles (the trough and the shelter). */
  function segmentClear(from, to, atEnds = false) {
    const len = Math.hypot(to.x - from.x, to.z - from.z);
    // a way that passes every circle at a distance (with the room beside it) needs no look at its points
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const nearCircle = area.avoid.some((c) => {
      const t =
        len === 0 ? 0 : clamp(((c.x - from.x) * dx + (c.z - from.z) * dz) / (len * len), 0, 1);
      return Math.hypot(from.x + dx * t - c.x, from.z + dz * t - c.z) < c.r + H.routeRoomM + 0.01;
    });
    if (!nearCircle) return true;
    const steps = Math.max(1, Math.ceil(len / 0.4));
    for (let i = 1; i <= steps; i += 1) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const z = from.z + ((to.z - from.z) * i) / steps;
      // a little room beside the circles: a walking horse does not keep to the line to the centimetre; a way that
      // starts or ends at the circle (`atEnds`: a horse that stands there, a place at its edge) may keep less of it
      const ends =
        atEnds && (len * i) / steps > H.routeEndsM && (len * (steps - i)) / steps > H.routeEndsM;
      const room = atEnds && !ends ? 0 : H.routeRoomM;
      if (area.avoid.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + room)) return false;
    }
    return true;
  }

  /** Is the straight way keeping clear of the other horses as they stand now? (the first metre is not looked at) */
  function segmentClearOfHorses(from, to, self, goal = null) {
    const len = Math.hypot(to.x - from.x, to.z - from.z);
    const heading = Math.atan2(to.x - from.x, to.z - from.z);
    // only the horses beside the way count (two bodies that are farther apart than this are not near)
    const reach = 2 * (P.bodyHalfLengthM + P.bodyRadiusM) + P.minGapM + H.routeRoomM;
    const near = agents.filter(
      (o) =>
        o !== self &&
        o.g.x > Math.min(from.x, to.x) - reach &&
        o.g.x < Math.max(from.x, to.x) + reach &&
        o.g.z > Math.min(from.z, to.z) - reach &&
        o.g.z < Math.max(from.z, to.z) + reach,
    );
    if (near.length === 0) return true;
    const steps = Math.max(1, Math.ceil(len / 0.4));
    for (let i = 1; i <= steps; i += 1) {
      const d = (len * i) / steps;
      if (d < H.routeStartFreeM) continue;
      // (the last metres to the place of a horse that follows: the horse before it may still be there, it waits)
      if (
        goal &&
        Math.hypot(
          from.x + ((to.x - from.x) * i) / steps - goal.x,
          from.z + ((to.z - from.z) * i) / steps - goal.z,
        ) < H.rollFollowApproachM
      )
        continue;
      const p = {
        x: from.x + ((to.x - from.x) * i) / steps,
        z: from.z + ((to.z - from.z) * i) / steps,
        heading,
      };
      if (near.some((o) => bodyGap(p, o.g) < P.minGapM + H.routeRoomM)) return false;
    }
    return true;
  }

  // The grid of points for the ways round the horses (the same for every search): its points, and which of the legs
  // between them are clear of the trough and the shelter (found once, when the herd is made).
  const GRID = [];
  for (let x = PASTURE.area.x0 + 2; x < PASTURE.area.x1; x += 2) {
    for (let z = PASTURE.area.z0 + 2; z < PASTURE.area.z1; z += 2) {
      if (pointFree({ x, z }, 0.3)) GRID.push({ x, z });
    }
  }
  // for every point of the grid: the points that it reaches along a leg that keeps clear of the trough and the shelter
  const GRID_LEGS = GRID.map((from, u) => {
    const legs = [];
    GRID.forEach((to, k) => {
      const d = Math.hypot(to.x - from.x, to.z - from.z);
      if (k !== u && d <= H.routeLegMaxM && segmentClear(from, to, true))
        legs.push({ k: k + 2, d });
    });
    return legs;
  });

  /** The way points of the shortest way from `from` to `to` over a grid of points that keeps clear of the horses; or null. */
  function routeAroundHorses(from, to, self, goal = null) {
    const nodes = [from, to, ...GRID]; // 0: start, 1: goal, 2 and on: the grid
    const dist = nodes.map(() => Infinity);
    const prev = nodes.map(() => -1);
    const done = nodes.map(() => false);
    dist[0] = 0;
    const relax = (u, k, d) => {
      if (done[k] || dist[u] + d >= dist[k]) return;
      if (segmentClearOfHorses(nodes[u], nodes[k], self, goal)) {
        dist[k] = dist[u] + d;
        prev[k] = u;
      }
    };
    for (;;) {
      let u = -1;
      // (the next point is the one with the shortest way so far plus the straight line to the goal)
      let bestCost = Infinity;
      for (let k = 0; k < nodes.length; k += 1) {
        if (done[k] || dist[k] === Infinity) continue;
        const cost = dist[k] + Math.hypot(to.x - nodes[k].x, to.z - nodes[k].z);
        if (cost < bestCost) {
          bestCost = cost;
          u = k;
        }
      }
      if (u < 0 || u === 1) break;
      done[u] = true;
      if (u >= 2) {
        for (const { k, d } of GRID_LEGS[u - 2]) relax(u, k, d);
      } else {
        // the start: to every point of the grid within a leg (the legs from the start are not found in advance)
        for (let k = 2; k < nodes.length; k += 1) {
          const d = Math.hypot(nodes[k].x - from.x, nodes[k].z - from.z);
          if (d <= H.routeLegMaxM && segmentClear(from, nodes[k], true)) relax(0, k, d);
        }
      }
      // the goal, when it is within a leg
      const dGoal = Math.hypot(to.x - nodes[u].x, to.z - nodes[u].z);
      if (u !== 1 && dGoal <= H.routeLegMaxM && segmentClear(nodes[u], to, true)) {
        relax(u, 1, dGoal);
      }
    }
    if (prev[1] < 0) return null;
    const chain = [];
    for (let k = 1; k >= 0; k = prev[k]) chain.unshift(nodes[k]);
    // a way point is dropped when the way straight on to a later one is as clear (every way point is a stop)
    const route = [];
    for (let i = 0; i < chain.length - 1;) {
      let j = chain.length - 1;
      while (
        j > i + 1 &&
        !(
          segmentClear(chain[i], chain[j], true) &&
          segmentClearOfHorses(chain[i], chain[j], self, goal)
        )
      ) {
        j -= 1;
      }
      route.push({ x: chain[j].x, z: chain[j].z });
      i = j;
    }
    return route;
  }

  /**
   * The way points from `from` to `to` (without `from`): straight, or round the trough and the shelter; null when
   * none. With `self` the way also keeps clear of the horses that stand there now (when such a way exists).
   */
  function routeTo(from, to, self = null, strictOnly = false, goal = null) {
    if (
      segmentClear(from, to, Boolean(self)) &&
      (!self || segmentClearOfHorses(from, to, self, goal))
    ) {
      return [{ x: to.x, z: to.z }];
    }
    if (self) {
      const round = routeAroundHorses(from, to, self, goal);
      if (round || strictOnly) return round;
    }
    if (segmentClear(from, to)) return [{ x: to.x, z: to.z }];
    // the points of the grid by the length of the way over them: the first with a clear way both ways is the best
    const vias = GRID.map((via) => ({
      via,
      length: Math.hypot(via.x - from.x, via.z - from.z) + Math.hypot(to.x - via.x, to.z - via.z),
    })).sort((p, q) => p.length - q.length);
    const best =
      vias.find(({ via }) => segmentClear(from, via) && segmentClear(via, to))?.via ?? null;
    return best
      ? [
          { x: best.x, z: best.z },
          { x: to.x, z: to.z },
        ]
      : null;
  }

  /** The walk of the behaviour of `a` along `route` (the first way point is aimed at). */
  function setRoute(a, route) {
    a.act.route = route;
    a.stalledS = 0;
    aim(a, route[0]);
  }

  const standStill = (a, dt) => {
    const g = a.g;
    g.speed = 0;
    g.turnRate = 0;
    g.graze = 0;
    g.target = null;
    smoothTo(g.headDown, 0, GRAZING.headOmega, dt);
  };

  /** A horse that cannot turn beside another one steps back from it (a little), so that it can turn then. */
  function stepBack(a) {
    const g = a.g;
    let near = null;
    for (const o of agents) {
      if (o !== a && (!near || bodyGap(g, o.g) < bodyGap(g, near.g))) near = o;
    }
    if (!near || bodyGap(g, near.g) > P.minGapM + 0.3) return false;
    const dx = g.x - near.g.x;
    const dz = g.z - near.g.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return false;
    const before = { x: g.x, z: g.z, heading: g.heading };
    g.x += (dx / len) * H.backoffM;
    g.z += (dz / len) * H.backoffM;
    if (!allowed(a, before) || !pointFree(g)) {
      g.x = before.x;
      g.z = before.z;
      return false;
    }
    a.stalledS = 0;
    return true;
  }

  /**
   * A small step (`backoffM`) away from `other` in the free direction that grows the gap to it most, without coming
   * nearer to any other horse; false when there is none. (A horse that is boxed in cannot turn: it steps.)
   */
  function stepApart(a, other) {
    const g = a.g;
    const before = { x: g.x, z: g.z, heading: g.heading };
    const was = bodyGap(before, other.g);
    let best = null;
    let bestGap = was;
    for (let k = 0; k < 16; k += 1) {
      const dir = (k / 16) * TWO_PI;
      g.x = before.x + Math.sin(dir) * H.backoffM;
      g.z = before.z + Math.cos(dir) * H.backoffM;
      const gap = bodyGap(g, other.g);
      if (gap > bestGap && allowed(a, before) && pointFree(g)) {
        best = { x: g.x, z: g.z };
        bestGap = gap;
      }
    }
    g.x = before.x;
    g.z = before.z;
    if (!best) return false;
    // the step is made over `groomStepEaseS` (not in one frame)
    a.act.ease = { x: best.x, z: best.z, leftS: H.groomStepEaseS };
    a.stalledS = 0;
    return true;
  }

  /** The step of `stepApart` that is under way: a part of it in this frame (it stops where a horse is in the way). */
  function easeStep(a, dt) {
    const e = a.act.ease;
    const g = a.g;
    const before = { x: g.x, z: g.z, heading: g.heading };
    const k = Math.min(1, dt / e.leftS);
    g.x += (e.x - g.x) * k;
    g.z += (e.z - g.z) * k;
    e.leftS -= dt;
    if (!allowed(a, before)) {
      g.x = before.x;
      g.z = before.z;
      a.act.ease = null;
    } else if (e.leftS <= 1e-6) a.act.ease = null;
  }

  /**
   * A walk that is blocked by a horse goes another way: a way point (round about the horse) that the horse can
   * start towards, i.e. the first turn and step towards it keep the gap to every horse.
   */
  function sidestep(a) {
    const g = a.g;
    const route = a.act?.route;
    if (!route?.length) return;
    const goal = Math.atan2(route[0].x - g.x, route[0].z - g.z);
    let best = null;
    let bestScore = -Infinity;
    for (const turn of H.sidestepTurns) {
      const dir = goal + turn;
      const wp = { x: g.x + Math.sin(dir) * H.sidestepM, z: g.z + Math.cos(dir) * H.sidestepM };
      if (!pointFree(wp) || !segmentClear(g, wp)) continue;
      // the first turn towards the point must not close up on a horse
      const turned = wrap(
        g.heading +
          Math.sign(wrap(dir - g.heading)) * Math.min(0.2, Math.abs(wrap(dir - g.heading))),
      );
      const probe = { x: g.x, z: g.z, heading: turned };
      let score = Infinity;
      for (const o of agents) {
        if (o === a) continue;
        const before = bodyGap(g, o.g);
        const after = bodyGap(probe, o.g);
        if (after < P.minGapM && after < before) {
          score = -Infinity;
          break;
        }
        score = Math.min(score, after);
      }
      if (score > bestScore) {
        best = wp;
        bestScore = score;
      }
    }
    if (best) {
      route.unshift(best);
      aim(a, best);
    }
  }

  /** One step of a walk along `act.route`: 'walking' | 'arrived' | 'failed' (a way that stays blocked is given up). */
  function walkPhase(a, dt, tuned = GRAZING_TUNED, mate = null, assist = false) {
    const g = a.g;
    const before = { x: g.x, z: g.z, heading: g.heading };
    const wasWalking = g.state === GRAZER_STATES.walk;
    // a long way of a roll goes on at its way points without the stop and the turn on the spot at each of them
    const way = a.act.route;
    if (
      assist &&
      wasWalking &&
      way.length > 1 &&
      // (a way point close by that is far off the heading is passed too: the horse cannot turn to it, it would circle)
      (Math.hypot(way[0].x - g.x, way[0].z - g.z) < H.routeCutM ||
        (Math.hypot(way[0].x - g.x, way[0].z - g.z) < 3 * H.routeCutM &&
          Math.abs(wrap(Math.atan2(way[0].x - g.x, way[0].z - g.z) - g.heading)) > 0.9)) &&
      // (only when the way on to the next point is clear of the trough and the shelter)
      segmentClear(g, way[1], true)
    ) {
      way.shift();
      aim(a, way[0], true);
    }
    stepGrazer(g, dt, area, grazers, rng, tuned);
    if (!allowed(a, before, mate)) {
      g.x = before.x;
      g.z = before.z;
      g.heading = before.heading;
      g.speed = 0;
      a.stalledS += dt;
      a.blockedS += dt;
      if (assist && a.stalledS > H.backoffAfterS && !stepBack(a)) {
        if (a.stalledS - dt <= 1 && a.stalledS > 1) sidestep(a);
      }
      return a.stalledS > P.stallS ? 'failed' : 'walking';
    }
    a.stalledS = 0;
    const route = a.act.route;
    // a place for a roll is close enough at `rollArriveM`: the horse cannot turn to the last centimetres (it would
    // circle the place); the settling brings it the rest of the way
    if (
      assist &&
      g.state === GRAZER_STATES.walk &&
      route.length === 1 &&
      Math.hypot(route[0].x - g.x, route[0].z - g.z) < H.rollArriveM
    ) {
      route.length = 0;
      g.target = null;
      g.state = GRAZER_STATES.graze;
      g.speed = 0;
      return 'arrived';
    }
    if (wasWalking && g.state === GRAZER_STATES.graze) {
      route.shift();
      if (route.length === 0) {
        g.target = null;
        return 'arrived';
      }
      aim(a, route[0]);
      return 'walking';
    }
    // a grazer that stopped for another reason is sent on again
    if (g.state === GRAZER_STATES.graze || g.state === GRAZER_STATES.look) aim(a, route[0]);
    return 'walking';
  }

  /** Ends the behaviour of `a` (and what hangs on it); the horse stands where it is. */
  function dropAct(a) {
    const act = a.act;
    if (!act) return;
    a.act = null;
    a.lyingFrame = null;
    a.hop = null;
    a.y = 0;
    a.stalledS = 0;
    rollers.delete(a);
    if (act.kind === 'play') lastPlayEndS = nowS;
    if (act.kind === 'groom' && act.mate?.act?.mate === a) {
      const mate = act.mate;
      dropAct(mate);
      startGraze(mate);
    }
  }
  function endAct(a) {
    dropAct(a);
    startGraze(a);
  }

  // doze: a few steps to the sunny side of the shelter (or where it stands), then a rest with the head low
  function startDoze(a, durationS) {
    let route = null;
    // a horse that stands at the sand dozes at the shelter: it must not stand where the horses lie down
    const atSand =
      Math.hypot(a.g.x - PASTURE.roll.x, a.g.z - PASTURE.roll.z) <
      PASTURE.roll.radius + H.sandKeepFreeM;
    if (atSand || rng() < H.dozeAtShelterChance) {
      const sh = PASTURE.shelter;
      const p = { x: between(rng, [sh.x0 + 1.2, sh.x1 - 1.2]), z: sh.z1 + H.dozeShelterGapM };
      if (pointFree(p)) route = routeTo(a.g, p);
    }
    a.act = { kind: 'doze', phase: route ? 'walk' : 'do', route, timer: durationS };
    if (route) setRoute(a, route);
    else a.g.target = null;
  }

  function stepDoze(a, dt) {
    const act = a.act;
    if (act.phase === 'walk') {
      const r = walkPhase(a, dt);
      if (r !== 'walking') act.phase = 'do';
      return;
    }
    standStill(a, dt);
    act.timer -= dt;
    if (act.timer <= 0) endAct(a);
  }

  // roll: to the sand, lie down, roll, get up, shake
  function rollSpotFree(spot, a) {
    return (
      pointFree(spot, H.rollSpotClearM) &&
      agents.every((o) => o === a || bodyGap(spot, o.g) >= P.minGapM + H.lyingGapExtraM + 0.0)
    );
  }

  function pickRollSpot(a) {
    const R = PASTURE.roll;
    for (let i = 0; i < 48; i += 1) {
      const angle = rng() * TWO_PI;
      const d = Math.sqrt(rng()) * R.radius * 1.0;
      const spot = {
        x: R.x + Math.sin(angle) * d,
        z: R.z + Math.cos(angle) * d,
        heading: wrap(rng() * TWO_PI),
      };
      if (rollSpotFree(spot, a)) return spot;
    }
    return null;
  }

  /**
   * A horse may follow a roll when it is free and past its first minute out (then it only rolls when it planned
   * to: the chance of a roll in the first minute is the one of the tuning) or has a roll planned anyway.
   */
  const canFollow = (o) =>
    isFree(o) && (nowS - o.cameS >= H.rollWindowS || (o.rollAtS !== null && !o.rolled));

  /** The rolls that are due after the turn out and the follow orders: they have the sand before a roll of the herd. */
  const reservedRolls = (a) =>
    orders.length +
    agents.filter(
      (o) =>
        o !== a &&
        !o.act &&
        rollDue({ sinceTurnOutS: nowS - o.cameS, rollAtS: o.rollAtS, rolled: o.rolled }),
    ).length;

  /** The time of a roll: two rounds over the back from `rollTwoRoundsS` on, the rest of `durationS` is rest on the breast. */
  function rollMovement(durationS, side) {
    const rounds = durationS >= H.rollTwoRoundsS ? 2 : 1;
    const base = lyingSeconds(createLying({ side, rounds, restS: 0 }));
    return createLying({ side, rounds, restS: Math.max(0, durationS - base) });
  }

  /** The horses that roll on the sand (the rolls on the grass are not counted: they need no room of the sand). */
  const sandRollers = () => [...rollers].filter((o) => !o.act?.local).length;

  /** A free place near the horse (on the grass) for a planned roll that did not get to the sand; or null. */
  function pickLocalRollSpot(a) {
    // where the horse stands, when there is room (no way to walk in a crowd)
    const here = { x: a.g.x, z: a.g.z, heading: a.g.heading };
    if (rollSpotFree(here, a)) return here;
    for (let i = 0; i < 16; i += 1) {
      const angle = rng() * TWO_PI;
      const d = between(rng, H.rollLocalM);
      const spot = {
        x: a.g.x + Math.sin(angle) * d,
        z: a.g.z + Math.cos(angle) * d,
        heading: wrap(rng() * TWO_PI),
      };
      if (rollSpotFree(spot, a)) return spot;
    }
    return null;
  }

  const wayLength = (from, route) => {
    let length = 0;
    let at = from;
    for (const p of route) {
      length += Math.hypot(p.x - at.x, p.z - at.z);
      at = p;
    }
    return length;
  };

  let rollFail = null; // why the last `startRoll` failed: 'busy' (the sand or its place is taken) or 'way' (no way)

  function startRoll(
    a,
    fixed = null,
    durationS = between(rng, H.durationS.roll),
    planned = true,
    local = false,
  ) {
    rollFail = 'busy';
    if (!local && !rollers.has(a) && sandRollers() >= H.rollSpotsMax) return false;
    // a roll that the herd chose leaves the sand to the rolls that are due and to the horses that follow
    if (!planned && sandRollers() + reservedRolls(a) >= H.rollSpotsMax) return false;
    // a horse that follows lies at the place of the roll before it, exactly (it waits there until the first one is away)
    const spot = fixed
      ? { x: fixed.x, z: fixed.z, heading: wrap(rng() * TWO_PI) }
      : local
        ? pickLocalRollSpot(a)
        : pickRollSpot(a);
    if (!spot || (fixed && !pointFree(spot))) return false;
    // a horse that is jammed between others steps out of it first (else it cannot turn)
    for (let i = 0; i < H.backoffTries; i += 1) if (!stepBack(a)) break;
    const route = routeTo(a.g, spot, a, true, fixed ? spot : null);
    if (!route) {
      rollFail = 'way';
      return false;
    }
    if (a.task) {
      // a way to the trough is given up for the roll
      release(a);
      a.task = null;
    }
    rollers.add(a);
    a.rolled = true;
    a.lastRoll = {
      atS: nowS,
      follow: Boolean(fixed),
      origin: fixed ? { x: fixed.x, z: fixed.z } : null,
    };
    const side = rng() < 0.5 ? 1 : -1;
    a.act = {
      kind: 'roll',
      phase: 'walk',
      spot,
      route,
      side,
      durationS,
      lying: null,
      planned,
      local,
      follow: Boolean(fixed),
      // the time that the way to the place may take: the walk at the pace of a call, a little more, and some seconds
      walkMaxS: (wayLength(a.g, route) / P.callSpeedMps) * H.rollWalkFactor + H.rollWalkBaseS,
    };
    setRoute(a, route);
    return true;
  }

  /**
   * Is a roll that is due done on the grass where the horse stands, not on the sand? Only when the first minute out
   * is about to run out, or when the way to the sand has failed for `rollWayGraceS` (a jam of horses is waited for).
   */
  function rollGrass(a, wayFailed) {
    const sinceS = nowS - a.cameS;
    if (sinceS >= H.rollWindowS - H.rollGrassLateS && sinceS < H.rollWindowS) return true;
    if (!wayFailed) return false;
    a.rollWayFailS ??= nowS;
    return nowS - a.rollWayFailS >= H.rollWayGraceS;
  }

  /** Where a horse that has got up goes to leave the place to the next one: straight on, else to the side; or null. */
  function rollAway(g) {
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, Math.PI]) {
      const dir = g.heading + turn;
      const p = { x: g.x + Math.sin(dir) * H.rollAwayM, z: g.z + Math.cos(dir) * H.rollAwayM };
      if (pointFree(p) && segmentClear(g, p)) return p;
    }
    return null;
  }

  /**
   * A roll that did not take place: a planned roll is due again; the order of a horse that follows stays valid
   * until its end (the horse asks again), and the roll that the horse had planned stays as it was.
   */
  function giveUpRoll(a, act, retryS) {
    a.rollRetryS = retryS;
    if (!act.follow) {
      a.rolled = false;
      return;
    }
    a.rolled = act.prevRolled;
    if (nowS < act.orderUntilS) {
      orders.push({ id: a.id, spot: act.orderSpot, atS: nowS + retryS, untilS: act.orderUntilS });
    }
  }

  function stepRoll(a, dt) {
    const act = a.act;
    const g = a.g;
    if (act.phase === 'walk') {
      let r = walkPhase(a, dt, CALL_TUNED, null, true);
      act.walkS = (act.walkS ?? 0) + dt;
      // a horse that follows and is held back close to the place by the horse before it waits for it to go
      if (
        r === 'failed' &&
        act.follow &&
        Math.hypot(act.spot.x - g.x, act.spot.z - g.z) < H.rollFollowApproachM + 1 &&
        (act.waitS ?? 0) + dt <= H.rollFollowWaitS
      ) {
        act.waitS = (act.waitS ?? 0) + dt;
        act.walkS -= dt;
        r = 'walking';
      }
      // a walk that does not get on (two horses that turn about each other) is given up
      act.mark ??= { x: g.x, z: g.z, atS: act.walkS, blockedS: a.blockedS };
      let stuck = false;
      if (act.walkS - act.mark.atS >= H.rollNoProgressS) {
        // (a horse that turns on the spot or creeps is not stuck: it is held back by another one for a time)
        stuck =
          Math.hypot(g.x - act.mark.x, g.z - act.mark.z) < H.rollNoProgressM &&
          a.blockedS - act.mark.blockedS >= H.rollNoProgressS / 2;
        // first a step back from the horse that is too near to turn beside
        if (stuck && (act.backed ?? 0) < H.backoffTries && stepBack(a)) {
          act.backed = (act.backed ?? 0) + 1;
          stuck = false;
        }
        act.mark = { x: g.x, z: g.z, atS: act.walkS, blockedS: a.blockedS };
      }
      if (r === 'arrived') act.phase = 'settle';
      else if (r === 'failed' || stuck || act.walkS > act.walkMaxS) {
        // a planned roll that does not get to the sand is done on the grass where the horse is
        // (a horse that follows does not roll beside the sand: it is no follower there; its order is tried again)
        const again = act.planned && !act.local && !act.follow && rollGrass(a, true);
        dropAct(a);
        if (again && startRoll(a, null, act.durationS, true, true)) return;
        giveUpRoll(a, act, between(rng, H.rollBlockedRetryS));
        startGraze(a);
      }
    } else if (act.phase === 'settle') {
      // the sand may be taken meanwhile: then the roll is given up (and tried again later)
      if (act.first !== false && !rollSpotFree(act.spot, a)) {
        // a horse that follows waits for the one before it to be away from the place
        act.waitS = (act.waitS ?? 0) + dt;
        if (act.follow && act.waitS <= H.rollFollowWaitS) {
          standStill(a, dt);
          return;
        }
        giveUpRoll(a, act, 2);
        endAct(a);
        return;
      }
      act.first = false;
      const before = { x: g.x, z: g.z, heading: g.heading };
      const k = 1 - Math.exp(-4 * dt);
      g.x += (act.spot.x - g.x) * k;
      g.z += (act.spot.z - g.z) * k;
      g.heading = wrap(g.heading + wrap(act.spot.heading - g.heading) * k);
      standStill(a, dt);
      if (!allowed(a, before)) {
        g.x = before.x;
        g.z = before.z;
        g.heading = before.heading;
        a.stalledS += dt;
        if (a.stalledS > P.stallS) {
          giveUpRoll(a, act, 2);
          endAct(a);
        }
        return;
      }
      if (
        Math.hypot(act.spot.x - g.x, act.spot.z - g.z) < 0.01 &&
        Math.abs(wrap(act.spot.heading - g.heading)) < 0.02
      ) {
        g.x = act.spot.x;
        g.z = act.spot.z;
        g.heading = act.spot.heading;
        a.rollWayFailS = null;
        act.lying = rollMovement(act.durationS, act.side);
        act.phase = 'lie';
      }
    } else if (act.phase === 'lie') {
      standStill(a, dt);
      a.lyingFrame = stepLying(act.lying, dt);
      if (a.lyingFrame) return;
      if (act.callTo) {
        // called while it lay: it has got up, now it goes
        dropAct(a);
        aim(a, a.task.route[0]);
        return;
      }
      // the horses that can follow, the nearest first; only as many ways are searched as it takes to find one that can
      // get to the place (the nearest one, in most cases)
      const spot = act.orderSpot ?? act.spot;
      let found = false;
      const candidates = agents
        .filter((o) => o !== a && canFollow(o))
        .map((o) => ({ o, distanceM: Math.hypot(o.g.x - spot.x, o.g.z - spot.z) }))
        .sort((p, q) => p.distanceM - q.distanceM)
        .map(({ o, distanceM }) => {
          const reachable = !found && Boolean(routeTo(o.g, spot, o, true, spot));
          found ||= reachable;
          return { id: o.id, free: true, distanceM, reachable };
        });
      const follow = followAfterRoll({ others: candidates }, rng);
      const away = rollAway(g);
      if (follow) {
        orders.push({
          id: follow.id,
          spot: act.orderSpot ?? act.spot,
          atS: nowS + follow.delayS,
          untilS: nowS + follow.delayS + H.rollFollowValidS,
        });
      }
      if (away) {
        act.phase = 'away';
        setRoute(a, [away]);
        rollers.delete(a);
      } else endAct(a);
    } else {
      // away: leave the place to the horse that follows
      const r = walkPhase(a, dt);
      if (r !== 'walking') endAct(a);
    }
  }

  // groom: two horses side by side, head to tail, each nibbling the other
  function startGroom(a, b, durationS) {
    if (!b || !isFree(b) || !isFree(a)) return false;
    const hB = b.g.heading;
    const fB = forward(hB);
    const lB = { x: Math.cos(hB), z: -Math.sin(hB) }; // the left of b
    const hA = wrap(hB + Math.PI);
    const sides = rng() < 0.5 ? [1, -1] : [-1, 1];
    for (const side of sides) {
      const ob = { x: b.g.x + fB.x * GRAZING.bodyOffset, z: b.g.z + fB.z * GRAZING.bodyOffset };
      const oa = {
        x: ob.x + fB.x * H.groomAlongM + side * lB.x * H.groomLateralM,
        z: ob.z + fB.z * H.groomAlongM + side * lB.z * H.groomLateralM,
      };
      const final = {
        x: oa.x - Math.sin(hA) * GRAZING.bodyOffset,
        z: oa.z - Math.cos(hA) * GRAZING.bodyOffset,
        heading: hA,
      };
      const stage = { x: final.x + fB.x * H.groomStageM, z: final.z + fB.z * H.groomStageM };
      if (!pointFree(final) || !pointFree(stage) || !segmentClear(stage, final)) continue;
      // the lead must be able to walk away again afterwards (the partner stands)
      if (!awayFrom(final, hA, [a, b])) continue;
      const route = routeTo(a.g, stage);
      if (!route) continue;
      if (agents.some((o) => o !== a && o !== b && bodyGap(final, o.g) < P.minGapM + 0.3)) continue;
      b.g.target = null;
      b.act = { kind: 'groom', role: 'partner', phase: 'wait', mate: a, side, route: null };
      a.act = {
        kind: 'groom',
        role: 'lead',
        phase: 'walk',
        mate: b,
        side,
        final,
        route: null,
        timer: durationS,
      };
      setRoute(a, route);
      return true;
    }
    return false;
  }

  /**
   * The point 6.4 m ahead of a horse at `from` heading `heading`, or one a little nearer (not below 5.2 m: then the
   * bodies of the groom pair are 0.5 m apart, the partner standing), or null.
   */
  function awayFrom(from, heading, pair) {
    const f = forward(heading);
    const others = agents.filter((o) => !pair.includes(o));
    for (const d of H.groomAwayM) {
      const p = { x: from.x + f.x * d, z: from.z + f.z * d };
      if (!pointFree(p) || !segmentClear(from, p)) continue;
      // no other horse stands on the way
      let free = true;
      // (the first 2 m are the pair's own place: a horse next to it is passed at the gap)
      for (let u = 2; u <= d && free; u += 0.5) {
        free = others.every(
          (o) =>
            bodyGap({ x: from.x + f.x * u, z: from.z + f.z * u, heading }, o.g) >=
            H.groomLaneClearM,
        );
      }
      if (free) return p;
    }
    return null;
  }

  /**
   * A point straight ahead for a pair whose long lane is blocked: the first of `groomAwayShortM` (m) at which the
   * body is clear of the other one of the pair and of the others along the way; or null. (The horses of a pair stand
   * side by side: turning on the spot would put the bodies into each other, so the way is always straight on.)
   */
  function anyWayAway(from, pair) {
    const f = forward(from.heading);
    const others = agents.filter((o) => !pair.includes(o));
    const mate = pair.find((o) => o.g !== from);
    for (const d of H.groomAwayShortM) {
      const p = { x: from.x + f.x * d, z: from.z + f.z * d };
      if (!pointFree(p) || !segmentClear(from, p)) continue;
      if (bodyGap({ ...p, heading: from.heading }, mate.g) < P.minGapM) continue;
      let free = true;
      for (let u = 2; u <= d && free; u += 0.5) {
        free = others.every(
          (o) =>
            bodyGap({ x: from.x + f.x * u, z: from.z + f.z * u, heading: from.heading }, o.g) >=
            P.minGapM + 0.1,
        );
      }
      if (free) return p;
    }
    return null;
  }

  /**
   * One of the two walks away from the other (the other stands): the lead on its lane, or when that is blocked the
   * partner on its own; then the pair is over. A way that stays blocked is waited for.
   */
  function stepAway(a, dt, mate) {
    const act = a.act;
    if (act.ease) {
      standStill(a, dt);
      easeStep(a, dt);
      return;
    }
    if (!act.route?.length) {
      standStill(a, dt);
      if (mate.act.route?.length) return; // the other one walks away
      act.waitS = (act.waitS ?? 0) + dt;
      const point = act.stepsOnly ? null : awayFrom(a.g, a.g.heading, [a, mate]);
      if (point) setRoute(a, [point]);
      else if (act.waitS >= H.groomAwayWaitS) {
        // the lane stays blocked: leave along any free direction, else a step back at a time, until the bodies
        // are the gap apart that horses keep (the pair is not over before)
        if (bodyGap(a.g, mate.g) >= P.minGapM) {
          endAct(a);
          return;
        }
        const other = act.stepsOnly ? null : anyWayAway(a.g, [a, mate]);
        if (other) setRoute(a, [other]);
        else if (act.waitS - (act.stepAtS ?? -Infinity) >= H.backoffAfterS) {
          act.stepAtS = act.waitS;
          if (stepApart(a, mate)) act.stepFails = 0;
          else {
            // boxed in by the horses around it: after `groomStepFailsMax` tries in vain the pair is over
            act.stepFails = (act.stepFails ?? 0) + 1;
            if (act.stepFails >= H.groomStepFailsMax) {
              endedFor.groomBoxedIn = (endedFor.groomBoxedIn ?? 0) + 1;
              endAct(a);
            }
          }
        }
      }
      return;
    }
    const r = walkPhase(a, dt, GRAZING_TUNED, mate);
    if (r === 'walking') return;
    if (r === 'failed') {
      act.waitS = (act.waitS ?? 0) + P.stallS;
      a.stalledS = 0;
      if (act.waitS < H.groomAwayWaitS) return;
    }
    // the pair is over when the bodies are the gap apart that horses keep; else the way is tried again
    if (bodyGap(a.g, mate.g) >= P.minGapM) endAct(a);
    else {
      // a way that fails (the horse cannot turn beside the other one): a step back at a time instead
      act.route = [];
      act.stepsOnly = true;
    }
  }

  function stepGroom(a, dt) {
    const act = a.act;
    const mate = act.mate;
    const g = a.g;
    if (!mate.act || mate.act.mate !== a) {
      endAct(a);
      return;
    }
    if (act.role === 'partner') {
      if (act.phase === 'away') stepAway(a, dt, mate);
      else standStill(a, dt);
      return;
    }
    if (act.phase === 'walk') {
      const r = walkPhase(a, dt, CALL_TUNED);
      if (r === 'arrived') {
        // from the stage straight to the place beside the partner: the lane is kept to the centimetre
        // (the bodies come within 0.1 m of each other, they must not overlap)
        const f = forward(act.final.heading);
        const stage = {
          x: act.final.x - f.x * H.groomStageM,
          z: act.final.z - f.z * H.groomStageM,
        };
        act.phase = 'approach';
        act.s = 0;
        act.error = { x: g.x - stage.x, z: g.z - stage.z };
        act.stage = stage;
        act.route = null;
      } else if (r === 'failed') endAct(a);
    } else if (act.phase === 'approach') {
      const f = forward(act.final.heading);
      const before = { x: g.x, z: g.z, heading: g.heading };
      const s = Math.min(act.s + H.groomWalkMps * dt, H.groomStageM);
      const w = Math.max(0, 1 - s / 1.5); // the error of the stage fades out on the first 1.5 m
      g.x = act.stage.x + f.x * s + act.error.x * w;
      g.z = act.stage.z + f.z * s + act.error.z * w;
      const k = 1 - Math.exp(-4 * dt);
      g.heading = wrap(g.heading + wrap(act.final.heading - g.heading) * k);
      g.speed = H.groomWalkMps;
      g.turnRate = 0;
      g.graze = 0;
      smoothTo(g.headDown, 0, GRAZING.headOmega, dt);
      if (!allowed(a, before, mate)) {
        g.x = before.x;
        g.z = before.z;
        g.heading = before.heading;
        g.speed = 0;
        a.stalledS += dt;
        if (a.stalledS > 2 * P.stallS) {
          act.phase = 'retreat'; // something keeps the way: back out along the lane
          a.stalledS = 0;
        }
        return;
      }
      a.stalledS = 0;
      act.s = s;
      if (s >= H.groomStageM) act.phase = 'settle';
    } else if (act.phase === 'retreat') {
      const f = forward(act.final.heading);
      const before = { x: g.x, z: g.z, heading: g.heading };
      const s = Math.max(act.s - H.groomWalkMps * dt, 0);
      const w = Math.max(0, 1 - s / 1.5);
      g.x = act.stage.x + f.x * s + act.error.x * w;
      g.z = act.stage.z + f.z * s + act.error.z * w;
      g.speed = H.groomWalkMps;
      if (!allowed(a, before, mate)) {
        g.x = before.x;
        g.z = before.z;
        g.speed = 0;
        // the way back is blocked too: the pair parts as after a groom (a way away, or a step at a time)
        a.stalledS += dt;
        if (a.stalledS > P.stallS) {
          a.stalledS = 0;
          act.phase = 'away';
          mate.act.phase = 'away';
          act.route = null;
          mate.act.route = null;
        }
        return;
      }
      a.stalledS = 0;
      act.s = s;
      if (s <= 0) endAct(a);
    } else if (act.phase === 'settle') {
      const k = 1 - Math.exp(-4 * dt);
      g.x += (act.final.x - g.x) * k;
      g.z += (act.final.z - g.z) * k;
      g.heading = wrap(g.heading + wrap(act.final.heading - g.heading) * k);
      standStill(a, dt);
      if (
        Math.hypot(act.final.x - g.x, act.final.z - g.z) < 0.01 &&
        Math.abs(wrap(act.final.heading - g.heading)) < 0.02
      ) {
        g.x = act.final.x;
        g.z = act.final.z;
        g.heading = act.final.heading;
        act.phase = 'do';
        mate.act.phase = 'do';
      }
    } else if (act.phase === 'do') {
      standStill(a, dt);
      act.timer -= dt;
      if (act.timer > 0) return;
      act.phase = 'away';
      mate.act.phase = 'away';
      act.route = null;
      mate.act.route = null;
    } else {
      stepAway(a, dt, mate);
    }
  }

  // play: a short run at the trot or canter, with up to two others, one buck each
  const playDistance = (durationS, peak) => peak * (durationS - peak / H.runAccelMps2);

  /**
   * m a horse can run from `from` along `dir` before the fence, a keep-out circle or another horse is in the way.
   * A horse that stands next to the start is passed at the gap of the bodies (the run must not close the gap
   * further, as `allowed` would stop it at once); the others are kept `playLaneClearM` away from the third
   * metre on.
   */
  function laneLength(from, dir, others, mates = []) {
    const f = forward(dir);
    const gaps = others.map((o) => bodyGap({ x: from.x, z: from.z, heading: dir }, o.g));
    const mateGaps = mates.map((o) => bodyGap({ x: from.x, z: from.z, heading: dir }, o.g));
    for (let d = 1; d <= 40; d += 1) {
      // the horses that run too are away from the start soon: only the first metres keep the gap to them
      if (d <= H.playMateClearM) {
        for (const [i, o] of mates.entries()) {
          const gap = bodyGap({ x: from.x + f.x * d, z: from.z + f.z * d, heading: dir }, o.g);
          if (gap < P.minGapM + 0.2 && gap < mateGaps[i] - 1e-6) return 0;
          mateGaps[i] = Math.min(mateGaps[i], gap);
        }
      }
      const p = { x: from.x + f.x * d, z: from.z + f.z * d };
      // (a horse that stands near the fence starts away from it: the first metre is not checked)
      if (d > 1 && !pointFree(p, 1.5, H.playInsetM)) return d - 1;
      for (const [i, o] of others.entries()) {
        const centres = Math.hypot(p.x - o.g.x, p.z - o.g.z);
        if (d > 3 && centres < H.playLaneClearM) return d - 1;
        // (a horse farther away than two bodies and their gap is not near: its gap is not looked at)
        if (centres > 2 * (P.bodyHalfLengthM + P.bodyRadiusM) + P.minGapM + 0.2) continue;
        const gap = bodyGap({ x: p.x, z: p.z, heading: dir }, o.g);
        // before: it may only get no nearer than the gap that the horses keep
        if (gap < P.minGapM + 0.2 && gap < gaps[i] - 1e-6) return d - 1;
        gaps[i] = Math.min(gaps[i], gap);
      }
    }
    return 40;
  }

  /** The lane (direction, plan of the run) of `horse` for a run of up to `durationS` at up to `peakMax`, or null. */
  function planLane(horse, others, durationS, peakMax, mates = []) {
    // the direction (not far from where the horse looks) with the longest free run
    let best = null;
    const wanted = playDistance(durationS, peakMax) + 1;
    for (let i = 0; i < 32; i += 1) {
      const dir = wrap(
        horse.g.heading + (i / 32) * TWO_PI * (i % 2 === 0 ? 1 : -1) * 0.5 + rng() * 0.2,
      );
      const len = laneLength(horse.g, dir, others, mates);
      // the lane that is long enough and needs the least turning, else the longest
      const better =
        !best ||
        (len >= wanted && best.len < wanted) ||
        (len >= wanted &&
          best.len >= wanted &&
          Math.abs(wrap(dir - horse.g.heading)) < Math.abs(wrap(best.dir - horse.g.heading))) ||
        (len < wanted && best.len < wanted && len > best.len);
      if (better) best = { dir, len };
      // (the lanes are tried from the one that needs the least turning on: the first that is long enough is taken)
      if (best.len >= wanted) break;
    }
    for (let d = durationS; d >= 5; d -= 0.5) {
      for (let v = peakMax; v >= H.playMinPeakMps; v -= 0.4) {
        if (v > (H.runAccelMps2 * d) / 2) continue;
        if (playDistance(d, v) <= best.len - 1) return { dir: best.dir, durationS: d, peak: v };
      }
    }
    return null;
  }

  function startPlay(a, partnerIds, durationS) {
    const partners = partnerIds.map(byId).filter((o) => o && isFree(o));
    const runners = [a, ...partners];
    const others = agents.filter((o) => !runners.includes(o));
    const peakMax = rng() < H.canterChance ? H.canterMps : H.trotMps;
    const lead = planLane(a, others, durationS, peakMax, partners);
    if (!lead) return false;
    // the others run too, each on its own lane, as long as the lead (a horse that has no lane stays out)
    const going = [{ horse: a, plan: lead }];
    for (const horse of partners) {
      const plan = planLane(
        horse,
        others,
        lead.durationS,
        lead.peak,
        runners.filter((o) => o !== horse),
      );
      if (plan) going.push({ horse, plan });
    }
    // a horse that would run into another one (or the fence) at once stays out; when it is the lead, there is no play
    for (let blocked = runsBlocked(going, a); blocked.size > 0; blocked = runsBlocked(going, a)) {
      if (blocked.has(a)) return false;
      going.splice(
        going.findIndex(({ horse }) => blocked.has(horse)),
        1,
      );
    }
    const acc = H.runAccelMps2;
    for (const { horse, plan } of going) {
      const cruiseFrom = plan.peak / acc;
      const cruiseTo = plan.durationS - plan.peak / acc;
      // every horse bucks once: in the cruise when there is room, else as soon as it is up to speed
      const first = Math.min(cruiseFrom + 0.2, plan.durationS - H.buckS - 0.3);
      const last = Math.max(first, cruiseTo - H.buckS - 0.2);
      horse.g.target = null;
      horse.act = {
        kind: 'play',
        dir: plan.dir,
        durationS: plan.durationS, // the run: speeding up, the cruise, slowing down
        peak: plan.peak,
        t: 0,
        buckAt: first + rng() * (last - first),
      };
    }
    return true;
  }

  /** One step of the run `act` on the body `g`: speeding up, turning towards the lane, moving on. */
  function advanceRun(g, act, dt) {
    act.t += dt;
    const acc = H.runAccelMps2;
    const v = Math.max(0, Math.min(act.peak, acc * act.t, acc * (act.durationS - act.t)));
    const cap =
      v < 2
        ? 1.4
        : H.runTurnRadS[0] +
          (H.runTurnRadS[1] - H.runTurnRadS[0]) *
            clamp((v - H.trotMps) / (H.canterMps - H.trotMps), 0, 1);
    const turn = clamp(wrap(act.dir - g.heading) * 3, -cap, cap);
    g.heading = wrap(g.heading + turn * dt);
    g.turnRate = -turn;
    g.speed = v;
    g.x += Math.sin(g.heading) * v * dt;
    g.z += Math.cos(g.heading) * v * dt;
    return v;
  }

  /**
   * The horses of `going` that cannot speed up along their runs without a stop in the first seconds (the fence and
   * the other horses are checked on copies of the moving bodies): a play that would brake before it is fast is not
   * started for them.
   */
  function runsBlocked(going, starter) {
    // (the horses step in the order of the herd)
    going = [...going].sort((x, y) => agents.indexOf(x.horse) - agents.indexOf(y.horse));
    const real = going.map(({ horse }) => horse.g);
    const bodies = going.map(({ horse }) => ({ ...horse.g }));
    const acts = going.map(({ plan }) => ({
      dir: plan.dir,
      durationS: plan.durationS,
      peak: plan.peak,
      t: 0,
    }));
    going.forEach(({ horse }, i) => {
      horse.g = bodies[i];
    });
    const blocked = new Set();
    const until = H.playMinPeakMps / H.runAccelMps2 + 0.3;
    const startedAt = agents.indexOf(starter);
    for (let t = 0; t < until; t += 0.1) {
      going.forEach(({ horse }, i) => {
        // (a horse that comes before the starter in the herd has already had its step of this tick)
        if (t === 0 && agents.indexOf(horse) < startedAt) return;
        const g = bodies[i];
        const before = { x: g.x, z: g.z, heading: g.heading };
        advanceRun(g, acts[i], 0.1);
        if (!allowed(horse, before)) blocked.add(horse);
        // a horse beside the lane may step into it: it must not come closer than a safe gap
        for (const other of agents) {
          if (going.some((r) => r.horse === other)) continue;
          const gap = bodyGap(g, other.g);
          if (gap < P.minGapM + H.playMateClearM / 4 && gap < bodyGap(before, other.g)) {
            blocked.add(horse);
          }
        }
      });
    }
    going.forEach(({ horse }, i) => {
      horse.g = real[i];
    });
    return blocked;
  }

  function stepPlay(a, dt) {
    const act = a.act;
    const g = a.g;
    const before = { x: g.x, z: g.z, heading: g.heading };
    const acc = H.runAccelMps2;
    const v = advanceRun(g, act, dt);
    g.graze = 0;
    smoothTo(g.headDown, 0, GRAZING.headOmega, dt);
    const p = (act.t - act.buckAt) / H.buckS;
    if (p >= 0 && p <= 1) {
      a.hop = { progress: p };
      a.y = H.playBuckM * Math.sin(Math.PI * p);
    } else {
      a.hop = null;
      a.y = 0;
    }
    if (!allowed(a, before)) {
      g.x = before.x;
      g.z = before.z;
      g.heading = before.heading;
      // something is in the way: the horse brakes from the speed it has (a second time: it stops); the buck that
      // is still to come is made at once
      if (act.braking) {
        g.speed = 0;
        act.durationS = act.t;
      } else {
        act.braking = true;
        act.durationS = act.t + v / acc;
      }
      if (act.t < act.buckAt) act.buckAt = act.t;
      if (act.t >= act.durationS && act.t >= act.buckAt + H.buckS) endAct(a);
      return;
    }
    // the play is over when the run is and the buck is made
    if (act.t >= act.durationS && act.t >= act.buckAt + H.buckS) endAct(a);
  }

  function stepAct(a, dt) {
    const kind = a.act.kind;
    if (kind === 'doze') stepDoze(a, dt);
    else if (kind === 'roll') stepRoll(a, dt);
    else if (kind === 'groom') stepGroom(a, dt);
    else stepPlay(a, dt);
  }

  /** The behaviour `next` of the herd is started (the horse grazes when it cannot start). */
  function begin(a, next) {
    const g = a.g;
    if (next.kind === 'look') {
      g.state = GRAZER_STATES.look;
      g.target = null;
      g.timer = between(rng, P.lookS);
      return;
    }
    if (next.kind === 'walk') {
      const target = pickSpot(rng, grazeArea(g), g, grazers, GRAZING_TUNED);
      if (target) {
        g.target = target;
        g.state = GRAZER_STATES.turn;
        return;
      }
    } else if (next.kind === 'drink') {
      if (startDrink(a)) return;
    } else if (next.kind === 'doze') {
      startDoze(a, next.durationS);
    } else if (next.kind === 'roll') {
      startRoll(a, null, next.durationS, false);
    } else if (next.kind === 'groom') {
      // the horse that was drawn, or another free one when the place beside it is not free
      const wanted = byId(next.partners[0]);
      const spare = agents.filter((o) => o !== a && o !== wanted && isFree(o));
      for (const b of [wanted, ...spare]) if (!a.act && startGroom(a, b, next.durationS)) break;
    } else if (next.kind === 'play') {
      startPlay(a, next.partners, next.durationS);
    }
    if (!a.act && !a.task) startGraze(a);
  }

  /** What a free horse does next: a due roll, or the choice of the herd (R45) when a graze, look or walk ends. */
  function decide(a) {
    const horse = { id: a.id, sinceTurnOutS: nowS - a.cameS, rollAtS: a.rollAtS, rolled: a.rolled };
    const running = agents
      .filter((o) => o !== a)
      .map((o) => ({ kind: shownKind(o), elapsedS: o.episodeS }));
    const next = nextActivity(
      { horse, others: othersOf(a), recent: { nowS, lastPlayEndS, seconds, starts, running } },
      rng,
    );
    begin(a, next);
    // only a behaviour that did start counts (what a choice costs is what a started one takes)
    if (shownKind(a) === next.kind) starts[next.kind] = (starts[next.kind] ?? 0) + 1;
  }

  /** A roll that is due interrupts what the horse does (graze, look, walk) as soon as the sand is free. */
  function rollIsDue(a) {
    const horse = { sinceTurnOutS: nowS - a.cameS, rollAtS: a.rollAtS, rolled: a.rolled };
    if (!rollDue(horse) || a.rollRetryS > 0) return false;
    // the sand is taken: wait for it, and only when the first minute is about to run out (or when there is no way to
    // the sand) the roll is done on the grass where the horse is
    let done = startRoll(a);
    if (!done) {
      if (rollGrass(a, rollFail === 'way')) done = startRoll(a, null, undefined, true, true);
    }
    if (done) {
      starts.roll = (starts.roll ?? 0) + 1;
      return true;
    }
    a.rollRetryS = H.rollRetryS;
    return false;
  }

  function runOrders() {
    for (let i = orders.length - 1; i >= 0; i -= 1) {
      const order = orders[i];
      const b = byId(order.id);
      if (!b || nowS > order.untilS) {
        orders.splice(i, 1);
      } else if (
        nowS >= order.atS &&
        isFree(b) &&
        b.rollRetryS <= 0 &&
        sandRollers() < H.rollSpotsMax
      ) {
        const prevRolled = b.rolled;
        if (startRoll(b, order.spot)) {
          b.act.prevRolled = prevRolled;
          b.act.orderUntilS = order.untilS;
          b.act.orderSpot = order.spot;
          starts.roll = (starts.roll ?? 0) + 1;
          orders.splice(i, 1);
        } else b.rollRetryS = H.rollRetryS;
      }
    }
  }

  function move(a, dt) {
    const g = a.g;
    const task = a.task;
    const before = { x: g.x, z: g.z, heading: g.heading };
    const wasWalking = g.state === GRAZER_STATES.walk;
    if (!task || task.phase === 'approach') {
      if (rollIsDue(a)) return;
    }
    if (!task) {
      const atEnd =
        (g.state === GRAZER_STATES.graze || g.state === GRAZER_STATES.look) && g.timer - dt <= 0;
      if (atEnd) {
        decide(a);
        return;
      }
    }
    stepGrazer(g, dt, grazeArea(g), grazers, rng, GRAZING_TUNED);
    if (!allowed(a, before)) {
      g.x = before.x;
      g.z = before.z;
      g.heading = before.heading;
      g.speed = 0;
      a.stalledS += dt;
      // a way to the trough that stays blocked is given up (the way away is waited for)
      if (task?.phase === 'approach' && a.stalledS > P.stallS) {
        // standing at the place already (the last way point): it drinks from there, or when another horse is
        // near it leaves along the trough as after a drink (it must not turn about beside the trough)
        const place = drinkCentre(a.size, task.spot);
        if (nearPlace(a, place)) {
          a.stalledS = 0;
          if (atPlace(a, place)) {
            task.phase = 'settle';
            g.target = null;
          } else {
            task.phase = 'leave';
            task.route = leaveRoute(place, minX);
            aim(a, task.route[0], true);
          }
          return;
        }
        release(a);
        a.task = null;
        startGraze(a);
        a.stalledS = 0;
      } else if (task?.phase === 'leave' && a.stalledS > P.stallS) {
        // the way away from the trough stays blocked (a horse grazes on it): it stays where it stands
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
    // a walk of the herd is over: the next behaviour
    else if (!task && wasWalking && g.state === GRAZER_STATES.graze) decide(a);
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
      // a horse that is jammed beside another one steps out of it (else it cannot turn)
      if (a.stalledS > H.backoffAfterS) stepBack(a);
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
    if (a.rollRetryS > 0) a.rollRetryS -= dt;
    // a roll that is due wakes a horse that dozes and ends a groom that has not begun (the other behaviours are short)
    if (
      (a.act?.kind === 'doze' ||
        (a.act?.kind === 'groom' && a.act.phase !== 'do' && a.act.phase !== 'settle')) &&
      a.rollRetryS <= 0 &&
      rollDue({ sinceTurnOutS: nowS - a.cameS, rollAtS: a.rollAtS, rolled: a.rolled })
    ) {
      endAct(a);
    }
    if (a.act) {
      stepAct(a, dt);
      return;
    }
    const phase = a.task?.phase;
    const spot = a.task?.spot;
    if (phase === 'call' || phase === 'called') calling(a, dt);
    else if (phase === 'settle') settle(a, dt);
    else if (phase === 'drink') drinking(a, dt);
    else move(a, dt);
    // the place at the trough is given back when the horse has gone a few metres
    if (phase === 'leave') {
      const place = drinkCentre(a.size, spot);
      // far enough that the next horse at the place keeps the gap between the bodies
      if (bodyGap(place, a.g) >= P.minGapM + 0.1) release(a);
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
    /**
     * A horse of `size` comes onto the pasture at a free place; the new agent, or null when there is none.
     * `rollAtS` (seconds, optional) plans its roll at that time (the test page uses it); without it the horse
     * does not plan one.
     */
    add(size = 'horse', { rollAtS = null } = {}) {
      const spawn = freeSpawn();
      if (!spawn) return null;
      const agent = createAgent({
        spawn,
        size: size === 'pony' ? 'pony' : 'horse',
        rng,
        id: nextId++,
        nowS,
        rollAtS,
      });
      agents.push(agent);
      grazers.push(agent.g);
      return agent;
    },
    /** A horse comes through a paddock door: at `pose`, then on to `walkTo` (STA-033b). */
    addAt(pose, size = 'horse', walkTo = null) {
      const agent = createAgent({
        spawn: pose,
        size: size === 'pony' ? 'pony' : 'horse',
        rng,
        id: nextId++,
        nowS,
        turnOut: true,
      });
      agents.push(agent);
      grazers.push(agent.g);
      if (walkTo) aim(agent, walkTo, true);
      return agent;
    },
    /** The horse is called to `point` (a body centre); it walks there at the call pace. */
    call(agent, point) {
      // a horse that lies gets up first (at a hurried pace), then it walks
      const lying = agent.act?.kind === 'roll' && agent.act.lying && agent.lyingFrame;
      if (lying) {
        hurryLying(agent.act.lying);
        agent.act.callTo = true;
      } else dropAct(agent);
      release(agent);
      agent.task = { phase: 'call', spot: null, route: [{ x: point.x, z: point.z }], timer: 0 };
      agent.stalledS = 0;
      if (!lying) aim(agent, point);
    },
    /** Whether a called horse has arrived. */
    called: (agent) => agent.task?.phase === 'called',
    /** The horse is at `point` at once and stands (the veil of a long way). */
    jump(agent, point) {
      dropAct(agent);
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
      dropAct(agent);
      release(agent);
      agents.splice(i, 1);
      grazers.splice(i, 1);
    },
    step(dt) {
      const h = Math.min(Math.max(dt, 0), MAX_STEP_S);
      if (h === 0) return;
      nowS += h;
      runOrders();
      for (const a of [...agents]) advance(a, h);
      for (const a of agents) {
        const kind = shownKind(a);
        seconds[kind] = (seconds[kind] ?? 0) + h;
        // how long the horse has been in the same behaviour (the step it takes by itself is `walk`)
        if (a.episodeKind !== kind) {
          a.episodeKind = kind;
          a.episodeS = 0;
        }
        a.episodeS += h;
      }
    },
    /** The horse-seconds that each behaviour has been shown since the start (`walk` includes `turn`). */
    shown: () => ({ ...seconds }),
    /** How often each behaviour was started since the start. */
    chosen: () => ({ ...starts }),
    /** How often a behaviour was ended for a reason other than its time (`groomBoxedIn`: no way to step apart). */
    endedFor: () => ({ ...endedFor }),
  };
}
