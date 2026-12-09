// Riding simulation (contract: docs/specs/springreiten-trainer/architecture.md, "Reit-Simulation").
// Pure and deterministic: all random draws go through the injected rng.
import { clamp } from '../../shared/math.js';
import { TUNING } from './tuning.js';
import { createRng } from './rng.js';
import {
  approachInfo,
  axisOf,
  crossAxisOf,
  forwardOf,
  fromLocal,
  headingOf,
  toLocal,
  wrapAngle,
} from './geometry.js';
import {
  advance,
  applyFence,
  arenaBounds,
  gaitForSpeed,
  updateSpeed,
  updateSteering,
} from './movement.js';
import { updateReinBack } from './rein-back.js';
import {
  blockExtents,
  cleanAhead,
  contactGroup,
  contactMoment,
  gaitAllows,
  jumpPhase,
  landingDistance,
  nearbyPoles,
  railLayout,
  selfMinSpeed,
  takeoffRisk,
  zoneForElement,
} from './jump.js';

const ALWAYS_REFUSE = { canRefuse: () => true };

function sideOf(value) {
  return value >= 0 ? 1 : -1;
}

/** Intersection of a ray (start p, direction d) with an axis-aligned rectangle around 0. */
function rayHitsBox(a, c, da, dc, halfA, halfC) {
  let tMin = 0;
  let tMax = Infinity;
  for (const [p, d, h] of [
    [a, da, halfA],
    [c, dc, halfC],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < -h || p > h) return false;
      continue;
    }
    let t1 = (-h - p) / d;
    let t2 = (h - p) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }
  return true;
}

export function createRidingSim({
  obstacles = [],
  rules = ALWAYS_REFUSE,
  // Default is a fixed-seed generator: the domain never reads Math.random itself; the caller
  // (composition root / ride screen) injects the real random source.
  rng = createRng(1),
  tuning = TUNING,
} = {}) {
  const T = tuning;
  const canRefuse = (id, dir) => (rules && rules.canRefuse ? rules.canRefuse(id, dir) : true);

  let elements = [];
  const byId = new Map();
  const rails = new Map();

  const horse = {
    x: 0,
    z: 0,
    heading: 0,
    speed: 0,
    gait: 'halt',
    gallop: false,
    y: 0,
    jump: null,
    hop: null,
    refusal: null,
    turnRate: 0,
    poles: [],
  };

  let settling = false;
  // Speed controller state shared by rein-back and the normal speed update; `backHold` is the
  // pause before the horse starts to step back, `backBlocked` keeps it standing after fence or
  // obstacle stopped it until S is released.
  const control = { speed: 0, gallop: false, settling: false, backHold: 0, backBlocked: false };
  let gallopBlocked = false;
  let fenceStopNormal = null;
  let jump = null;
  let hop = null;
  let refusal = null;
  let maneuver = null;
  let approach = null;
  // seconds a Space press during landing stays valid for the next obstacle
  let spaceBuffer = 0;
  const locks = new Set();
  const armed = new Set();
  // The knock number of each approached element, drawn once when it comes into the approach
  // (rule 18): the take-off knocks when it is below the take-off risk. The same odds as a draw
  // at the take-off, but the view knows early whether a take-off nearby would be clean (rule 23).
  const rolls = new Map();

  function setObstacles(list) {
    elements = [];
    byId.clear();
    rails.clear();
    for (const obstacle of list || []) {
      for (const el of obstacle.elements) {
        elements.push(el);
        byId.set(el.id, el);
        rails.set(
          el.id,
          railLayout(el).map(() => true),
        );
      }
    }
    armed.clear();
    locks.clear();
    jump = null;
    approach = computeApproach();
    syncPoles();
  }

  function reset({ x = 0, z = 0, heading = 0, speed = 0, gallop = false } = {}) {
    Object.assign(horse, {
      x,
      z,
      heading: wrapAngle(heading),
      speed,
      gallop,
      gait: gaitForSpeed(speed, gallop, T.speeds),
      y: 0,
      jump: null,
      hop: null,
      refusal: null,
      turnRate: 0,
      poles: [],
    });
    settling = false;
    control.backHold = 0;
    control.backBlocked = false;
    // after a restart the horse only gallops after a fresh key press
    gallopBlocked = !gallop;
    fenceStopNormal = null;
    jump = null;
    hop = null;
    refusal = null;
    maneuver = null;
    spaceBuffer = 0;
    locks.clear();
    armed.clear();
    rolls.clear();
    approach = computeApproach();
    syncPoles();
  }

  function rebuild(elementId) {
    const r = rails.get(elementId);
    if (r) r.fill(true);
  }

  function rebuildAll() {
    for (const r of rails.values()) r.fill(true);
  }

  // ---- Approach -----------------------------------------------------------

  function approaches() {
    const list = [];
    // A horse that reins back is not approaching anything, whatever it faces
    if (horse.speed < 0) return list;
    for (const el of elements) {
      if (jump && jump.el === el) continue;
      const info = approachInfo(el, horse, T.approachDistance);
      if (info && info.approaching) list.push({ el, info });
    }
    return list;
  }

  function computeApproach() {
    let best = null;
    for (const a of approaches()) {
      if (!best || a.info.distance < best.info.distance) best = a;
    }
    if (!best) return null;
    return {
      elementId: best.el.id,
      dir: best.info.dir,
      distance: best.info.distance,
      angle: best.info.angle,
    };
  }

  // ---- Gallop ---------------------------------------------------------------

  function updateGallop(input) {
    if (!input.gallop) gallopBlocked = false;
    const want = input.gallop && !gallopBlocked && !refusal;
    if (want && !horse.gallop) settling = false;
    // Released during the strike-off (still below trotMin): fall back to trot, not to a walk.
    // Forced ends (fence, refusal) go through endGallop and stay halts.
    if (horse.gallop && !want && horse.speed < T.speeds.trotMin) settling = true;
    horse.gallop = want;
  }

  function endGallop(reason, events) {
    horse.gallop = false;
    gallopBlocked = true;
    events.push({ type: 'gallopEnded', reason });
  }

  // ---- Jumping ---------------------------------------------------------------

  // `buffered`: a press carried over from the landing; it only jumps when an obstacle is within
  // reach and never turns into a hop.
  function pressJump(events, { buffered = false } = {}) {
    // no jump, no hop and no buffered press while the horse reins back (rule 9)
    if (refusal || maneuver || horse.speed < 0) {
      spaceBuffer = 0;
      return;
    }
    if (jump) {
      // a press shortly before landing is kept for the next obstacle (combination part b)
      if (horse.jump?.phase === 'landing') spaceBuffer = T.jump.spaceBuffer;
      return;
    }
    let cand = null;
    for (const a of approaches()) {
      const zone = zoneForElement(a.el, horse.speed, T);
      if (a.info.distance > zone.reach) continue;
      if (!cand || a.info.distance < cand.info.distance) cand = { ...a, zone };
    }
    if (cand) {
      spaceBuffer = 0;
      // Obstacle within reach: jump or nothing (no hop), rules 19, 21
      const ok =
        gaitAllows(cand.el, horse.gait) &&
        cand.info.angle <= T.jump.maxAngle &&
        cand.info.distance >= cand.zone.lastPoint - 1e-6;
      if (ok) takeoff(cand.el, cand.info, false, events);
      return;
    }
    if (buffered) return;
    if ((horse.gait === 'trot' || horse.gait === 'canter') && !hop) {
      hop = { t: 0 };
      events.push({ type: 'hop' });
    }
  }

  function chooseRail(el, info, zone) {
    const up = rails.get(el.id);
    if (up.length === 1) return up[0] ? 0 : -1;
    const first = info.dir > 0 ? 0 : 1;
    const second = 1 - first;
    let pref;
    if (info.distance < zone.near) pref = first;
    else if (info.distance > zone.far) pref = second;
    else pref = rng() < T.jump.railChoice.firstProbability ? first : second;
    if (up[pref]) return pref;
    return up[1 - pref] ? 1 - pref : -1;
  }

  function takeoff(el, info, self, events) {
    const zone = zoneForElement(el, horse.speed, T);
    const risk = takeoffRisk(
      el,
      {
        gait: horse.gait,
        speed: horse.speed,
        distance: info.distance,
        angle: info.angle,
        self,
      },
      T,
    );
    // The knockdown is decided before the jump with the number rolled in the approach; in the safe
    // core (risk 0) it never knocks, whatever the number is
    const roll = rolls.has(el.id) ? rolls.get(el.id) : rng();
    rolls.delete(el.id);
    const fallRail = risk > 0 && roll < risk ? chooseRail(el, info, zone) : -1;
    // A knocked jump flies low enough for the hooves to reach the pole (rule 23); the pole falls
    // when the touching hooves (fore: ahead of the front point, hind: behind it, see
    // T.jump.contact) reach it.
    const contact = fallRail >= 0 ? contactGroup(info.distance, zone) : null;
    const u0 = toLocal(el, horse.x, horse.z).along * info.dir;
    // a pole that stays up behind the falling one (oxer): the landing clears it like a clean jump
    const standingBehind =
      fallRail >= 0 &&
      railLayout(el).some(
        (r) =>
          r.rail !== fallRail &&
          rails.get(el.id)[r.rail] &&
          r.along * info.dir > railLayout(el)[fallRail].along * info.dir,
      );
    const uEnd =
      (el.spread || 0) / 2 + landingDistance(el, info.distance, T, fallRail >= 0, standingBehind);
    const crossings = railLayout(el).map((r) => ({
      rail: r.rail,
      u: r.along * info.dir,
      falls: r.rail === fallRail,
      done: false,
    }));
    const falling = crossings.find((c) => c.falls);
    const v = Math.max(horse.speed, T.jump.flight.minSpeed);
    const path = (uEnd - u0) / Math.cos(info.angle);
    const moment = contact
      ? contactMoment(
          contact,
          { railU: falling.u, u0, uEnd, duration: path / v, angle: info.angle },
          T,
        )
      : null;
    jump = {
      el,
      dir: info.dir,
      traveled: 0,
      path,
      v,
      peak: el.height + (contact ? T.jump.flight.knockClearance : T.jump.flight.clearance),
      contact,
      cos: Math.cos(info.angle),
      // phase and progress at which the hooves reach the falling pole; the view centres its leg
      // pose on it, the pole falls at the same moment (crossRails)
      contactShare: moment ? moment.share : null,
      contactAt: moment ? jumpPhase(moment.share, T.jump.flight) : null,
      contactTop: contact ? el.height : null,
      // hoof offset along the jump from the reference point: fore hooves ahead, hind hooves behind
      contactOffset: moment ? moment.offset : null,
      crossings,
      falling,
      knocked: false,
    };
    hop = null;
    armed.delete(el.id);
    horse.turnRate = 0;
    events.push({ type: 'takeoff', elementId: el.id, dir: info.dir, self, risk });
    syncJumpView(0);
  }

  // The poles around the horse that still stand, for the view (rule 23): while a jump runs, the
  // pole that falls is marked (`falls`), because the touching hooves must reach it.
  function syncPoles() {
    const clear = new Map(); // keepClear once per element, not per pole
    horse.poles = nearbyPoles(elements, horse, (id, rail) => rails.get(id)?.[rail] === true, T).map(
      (p) => {
        if (!clear.has(p.elementId)) clear.set(p.elementId, keepClear(p.elementId));
        return {
          ...p,
          falls: !!jump && jump.el.id === p.elementId && jump.falling?.rail === p.rail,
          keepClear: clear.get(p.elementId),
        };
      },
    );
  }

  // Would a take-off a little closer than now still be clean? (rule 23: the view keeps the
  // forefeet off the pole only then). True while a jump runs or no number is rolled yet.
  function keepClear(id) {
    const el = byId.get(id);
    if (jump || !el || !rolls.has(id)) return true;
    const info = approachInfo(el, horse, T.approachDistance);
    if (!info || !info.approaching) return true;
    return cleanAhead(
      el,
      { gait: horse.gait, speed: horse.speed, distance: info.distance, angle: info.angle },
      rolls.get(id),
      T,
    );
  }

  // `u`: front point along the jump direction (for the offset of the hooves after the fall)
  function syncJumpView(s, u = null) {
    const { phase, progress } = jumpPhase(s, T.jump.flight);
    horse.jump = {
      phase,
      progress: clamp(progress, 0, 1),
      elementId: jump.el.id,
      contact: jump.contact,
      contactAt: jump.contactAt,
      contactTop: jump.contactTop,
      // the touching hooves stay at the pole while it falls (and while the view releases them)
      contactOffset:
        jump.falling?.done && u !== null ? (jump.falling.u - u) / jump.cos : jump.contactOffset,
      // the falling pole has been released (the view holds the touch until then)
      fallen: !!jump.falling?.done,
    };
    horse.y = jump.peak * Math.sin(Math.PI * s);
  }

  // `u`: front point (ground under chest/forelegs) along the jump direction, `s`: share of the
  // jump. A falling pole is released by the touching hooves only: the fore hooves are
  // contact.frontLead ahead of the front point, the hind hooves contact.hindLag behind it (the
  // same geometry as contactShare).
  function crossRails(u, s, events) {
    const up = rails.get(jump.el.id);
    const k = T.jump.contact;
    for (const c of jump.crossings) {
      let at = u;
      if (c.falls) {
        at = jump.contact === 'hind' ? u - k.hindLag * jump.cos : u + k.frontLead * jump.cos;
      }
      // the falling pole waits until the hooves have had time to get to it (contactMoment)
      if (c.done || at < c.u || (c.falls && s < jump.contactShare)) continue;
      c.done = true;
      if (c.falls && up[c.rail]) {
        up[c.rail] = false;
        jump.knocked = true;
        events.push({ type: 'railDown', elementId: jump.el.id, rail: c.rail, dir: jump.dir });
      }
    }
  }

  function advanceJump(dt, events) {
    advance(horse, jump.v, dt);
    jump.traveled += jump.v * dt;
    const s = Math.min(1, jump.traveled / jump.path);
    const u = toLocal(jump.el, horse.x, horse.z).along * jump.dir;
    crossRails(s >= 1 ? Infinity : u, s, events);
    if (s >= 1) {
      events.push({ type: 'landed', elementId: jump.el.id, dir: jump.dir, knocked: jump.knocked });
      jump = null;
      horse.jump = null;
      horse.y = 0;
      return;
    }
    syncJumpView(s, u);
  }

  // ---- Last takeoff point, refusal, evasion ------------------------

  function checkLastPoints(events) {
    let best = null;
    for (const el of elements) {
      const info = approachInfo(el, horse, T.approachDistance);
      if (!info || !info.approaching) {
        armed.delete(el.id);
        rolls.delete(el.id);
        continue;
      }
      const zone = zoneForElement(el, horse.speed, T);
      if (info.distance > zone.lastPoint) {
        if (!rolls.has(el.id)) rolls.set(el.id, rng());
        armed.add(el.id);
        continue;
      }
      if (armed.has(el.id) && (!best || info.distance < best.info.distance)) best = { el, info };
    }
    if (best) decide(best.el, best.info, events);
  }

  function decide(el, info, events) {
    armed.delete(el.id);
    if (locks.has(el.id) || !canRefuse(el.id, info.dir)) {
      // Locked or no-refusal obstacle: never self-jump, evade without a fault
      startManeuver(el, 'front', info.crossing);
      events.push({ type: 'swerve', elementId: el.id });
      return;
    }
    const gaitOk = gaitAllows(el, horse.gait);
    if (!gaitOk || horse.speed < selfMinSpeed(el, T)) {
      refuse(el, info, gaitOk ? 'speed' : 'gait', 'stop', events);
    } else if (info.angle > T.jump.maxAngle) {
      refuse(el, info, 'angle', 'runout', events);
    } else {
      takeoff(el, info, true, events);
    }
  }

  function refuse(el, info, reason, type, events) {
    events.push({ type: 'refusal', elementId: el.id, dir: info.dir, reason });
    endGallop('refusal', events);
    settling = false;
    locks.add(el.id);
    hop = null;
    if (type === 'stop') {
      const room = Math.max(T.refusal.minStopRoom, info.distance - T.refusal.stopMargin);
      refusal = {
        type,
        t: 0,
        elementId: el.id,
        decel: Math.max(T.refusal.stopDecelMin, (horse.speed * horse.speed) / (2 * room)),
      };
    } else {
      refusal = { type, t: 0, elementId: el.id };
      startManeuver(el, 'front', info.crossing);
    }
  }

  function startManeuver(el, face, offset) {
    const f = forwardOf(horse.heading);
    const n = axisOf(el);
    const t = crossAxisOf(el);
    const fa = f.x * n.x + f.z * n.z;
    const fc = f.x * t.x + f.z * t.z;
    let out;
    if (face === 'front') {
      const side = Math.abs(fc) > T.refusal.driftSide ? sideOf(fc) : sideOf(offset);
      out = headingOf(t.x * side, t.z * side);
    } else {
      const side = Math.abs(fa) > T.refusal.driftSide ? sideOf(fa) : sideOf(offset);
      out = headingOf(n.x * side, n.z * side);
    }
    maneuver = {
      el,
      phase: 'out',
      outHeading: out,
      origHeading: horse.heading,
      t: 0,
      aligned: false,
    };
  }

  function steerManeuver(dt) {
    const target = maneuver.phase === 'out' ? maneuver.outHeading : maneuver.origHeading;
    const diff = wrapAngle(target - horse.heading);
    const maxStep = T.refusal.maneuverTurnRate * dt;
    const turn = clamp(diff, -maxStep, maxStep);
    horse.heading = wrapAngle(horse.heading + turn);
    horse.turnRate = -turn / dt;
    maneuver.aligned = Math.abs(diff - turn) < 1e-9;
  }

  function maneuverClear() {
    const el = maneuver.el;
    const p = toLocal(el, horse.x, horse.z);
    const f = forwardOf(maneuver.origHeading);
    const n = axisOf(el);
    const t = crossAxisOf(el);
    const ext = blockExtents(el, T);
    const m = T.refusal.clearMargin;
    return !rayHitsBox(
      p.along,
      p.across,
      f.x * n.x + f.z * n.z,
      f.x * t.x + f.z * t.z,
      ext.along + m,
      ext.across + m,
    );
  }

  function updateManeuver(dt) {
    maneuver.t += dt;
    if (maneuver.phase === 'out') {
      if (maneuverClear()) maneuver.phase = 'back';
    } else if (maneuver.aligned) {
      endManeuver();
      return;
    }
    if (maneuver.t > T.refusal.maneuverTimeout) endManeuver();
  }

  function endManeuver() {
    maneuver = null;
    horse.turnRate = 0;
  }

  function updateRefusal(dt) {
    refusal.t += dt;
    if (refusal.type === 'stop') {
      if (refusal.t >= T.refusal.stopDuration) {
        horse.speed = 0;
        horse.gait = 'halt';
        refusal = null;
      }
    } else if (!maneuver && refusal.t >= T.refusal.runoutDuration) {
      refusal = null;
    }
  }

  // ---- Collision with obstacles and fence ----------------------------------------

  function constrainObstacles(prevX, prevZ, events) {
    for (const el of elements) {
      if (jump && jump.el === el) continue;
      const ext = blockExtents(el, T);
      const p = toLocal(el, horse.x, horse.z);
      if (Math.abs(p.along) >= ext.along || Math.abs(p.across) >= ext.across) continue;
      const q = toLocal(el, prevX, prevZ);
      let a = p.along;
      let c = p.across;
      let face;
      const eps = 1e-6;
      if (Math.abs(q.along) >= ext.along - eps) {
        a = sideOf(q.along) * ext.along;
        face = 'front';
      } else if (Math.abs(q.across) >= ext.across - eps) {
        c = sideOf(q.across) * ext.across;
        face = 'side';
      } else if (ext.along - Math.abs(p.along) <= ext.across - Math.abs(p.across)) {
        a = sideOf(p.along) * ext.along;
        face = 'front';
      } else {
        c = sideOf(p.across) * ext.across;
        face = 'side';
      }
      const w = fromLocal(el, a, c);
      horse.x = w.x;
      horse.z = w.z;
      // Horse hits a stand/obstacle without jumping: evade sideways (rule 22). Rule 22 has no
      // gait condition, so even a walking horse swerves instead of treading on the spot.
      if (!jump && !maneuver && !refusal && horse.speed >= T.speeds.haltBelow) {
        startManeuver(el, face, face === 'front' ? p.across : p.along);
        events.push({ type: 'swerve', elementId: el.id });
      }
    }
  }

  function rearInside(el, rx, rz) {
    // the tail reaches further back than the front margin: use the rear clearance along the poles
    const ext = blockExtents(el, T, T.reinBack.rearClearance);
    const p = toLocal(el, rx, rz);
    return Math.abs(p.along) < ext.along && Math.abs(p.across) < ext.across;
  }

  /**
   * The hindquarters must not pass through an obstacle while the horse reins back: a step that
   * would put the rear point into a blocked area is undone (position and heading, so turning
   * into the obstacle is held back too). It also holds when the rear point already is inside, e.g.
   * right after a landing: the horse cannot back through the obstacle. Turning on the spot
   * and riding forward are not touched (the rear may swing past an obstacle there).
   */
  function holdRearBack(prevX, prevZ, prevHeading) {
    if (jump || horse.speed >= 0) return;
    const f = forwardOf(horse.heading);
    const rx = horse.x - f.x * T.horse.rearLength;
    const rz = horse.z - f.z * T.horse.rearLength;
    for (const el of elements) {
      if (!rearInside(el, rx, rz)) continue;
      horse.x = prevX;
      horse.z = prevZ;
      horse.heading = prevHeading;
      horse.turnRate = 0;
      return;
    }
  }

  function stopBacking() {
    horse.speed = 0;
    horse.gait = 'halt';
    control.speed = 0;
    control.backBlocked = true;
  }

  function handleFence(dt, events) {
    const speedBefore = horse.speed;
    const res = applyFence(horse, T, { allowStop: !jump, dt });
    if (res && res.frontal) {
      const n = res.normal;
      const repeat = fenceStopNormal && fenceStopNormal.x === n.x && fenceStopNormal.z === n.z;
      horse.speed = 0;
      horse.gait = 'halt';
      horse.turnRate = 0;
      settling = false;
      maneuver = null;
      hop = null;
      if (refusal && refusal.type === 'runout') refusal = null;
      if (!repeat && speedBefore >= T.speeds.haltBelow) {
        events.push({ type: 'fenceStop' });
        endGallop('fence', events);
      } else if (horse.gallop) {
        endGallop('fence', events);
      }
      fenceStopNormal = n;
    } else if (fenceStopNormal) {
      const n = fenceStopNormal;
      const f = forwardOf(horse.heading);
      const { maxX, maxZ } = arenaBounds(T);
      const gap = n.x !== 0 ? maxX - n.x * horse.x : maxZ - n.z * horse.z;
      if (gap > T.fence.releaseGap || f.x * n.x + f.z * n.z < Math.cos(T.fence.frontalAngle)) {
        fenceStopNormal = null;
      }
    }
  }

  // ---- Step ---------------------------------------------------------------------

  function releaseLocks() {
    for (const id of locks) {
      const el = byId.get(id);
      // same measure as the approach: distance from the leading edge along the jump axis
      const along = el ? Math.abs(toLocal(el, horse.x, horse.z).along) - (el.spread || 0) / 2 : 0;
      if (!el || along > T.approachDistance) locks.delete(id);
    }
  }

  function syncView() {
    const hopCfg = T.jump.hop;
    if (hop) {
      const p = clamp(hop.t / hopCfg.duration, 0, 1);
      horse.hop = { progress: p };
      if (!jump) horse.y = hopCfg.height * Math.sin(Math.PI * p);
    } else {
      horse.hop = null;
      if (!jump) horse.y = 0;
    }
    if (refusal) {
      const dur = refusal.type === 'stop' ? T.refusal.stopDuration : T.refusal.runoutDuration;
      horse.refusal = {
        type: refusal.type,
        progress: clamp(refusal.t / dur, 0, 1),
        elementId: refusal.elementId,
      };
    } else {
      horse.refusal = null;
    }
  }

  function substep(dt, input, events) {
    const prevX = horse.x;
    const prevZ = horse.z;
    const prevHeading = horse.heading;
    // distance the rein-back intends to cover in this step (0 when not backing)
    let backDistance = 0;
    if (spaceBuffer > 0) {
      spaceBuffer = Math.max(0, spaceBuffer - dt);
      if (spaceBuffer > 0 && !jump) pressJump(events, { buffered: true });
    }
    if (jump) {
      advanceJump(dt, events);
    } else {
      if (refusal && refusal.type === 'stop') {
        horse.speed = Math.max(0, horse.speed - refusal.decel * dt);
        horse.turnRate = 0;
      } else {
        control.speed = horse.speed;
        control.gallop = horse.gallop;
        control.settling = settling;
        // rein-back only from a calm halt: never during a refusal or an evasion
        const backThrottle = refusal || maneuver ? 0 : input.throttle;
        if (!updateReinBack(control, backThrottle, dt, T)) {
          updateSpeed(control, refusal ? 0 : input.throttle, dt, T);
        }
        horse.speed = control.speed;
        settling = control.settling;
        if (maneuver) steerManeuver(dt);
        else updateSteering(horse, input.steer, dt, T);
      }
      horse.gait = gaitForSpeed(horse.speed, horse.gallop, T.speeds);
      if (horse.speed < 0) backDistance = -horse.speed * dt;
      advance(horse, horse.speed, dt);
    }
    constrainObstacles(prevX, prevZ, events);
    holdRearBack(prevX, prevZ, prevHeading);
    handleFence(dt, events);
    if (backDistance > 0 && horse.speed < 0) {
      // fence or obstacle held the hindquarters back: the horse stops stepping back
      const f = forwardOf(horse.heading);
      const moved = (prevX - horse.x) * f.x + (prevZ - horse.z) * f.z;
      if (moved < backDistance * T.reinBack.blockedShare) stopBacking();
    }
    if (maneuver) updateManeuver(dt);
    if (refusal) updateRefusal(dt);
    if (hop) {
      hop.t += dt;
      if (hop.t >= T.jump.hop.duration) hop = null;
    }
    if (!jump && !refusal && !maneuver && horse.speed >= 0) checkLastPoints(events);
    releaseLocks();
    syncView();
  }

  function step(dt, input = {}) {
    const events = [];
    const inp = {
      steer: Number.isFinite(input.steer) ? clamp(input.steer, -1, 1) : 0,
      throttle: Number.isFinite(input.throttle) ? clamp(input.throttle, -1, 1) : 0,
      gallop: !!input.gallop,
      jump: !!input.jump,
    };
    const total = Number.isFinite(dt) ? clamp(dt, 0, T.sim.maxDt) : 0;
    if (total > 0) {
      updateGallop(inp);
      if (inp.jump) pressJump(events);
      const n = Math.max(1, Math.ceil(total / T.sim.substep - 1e-9));
      for (let i = 0; i < n; i++) substep(total / n, inp, events);
    }
    approach = computeApproach();
    syncPoles();
    return events;
  }

  function zoneFor(elementId, _dir, speed = horse.speed) {
    const el = byId.get(elementId);
    if (!el) return null;
    const { far, near, lastPoint, reach } = zoneForElement(el, speed, T);
    return { far, near, lastPoint, reach };
  }

  setObstacles(obstacles);
  reset();

  return {
    horse,
    rails,
    step,
    reset,
    rebuild,
    rebuildAll,
    zoneFor,
    get approach() {
      return approach;
    },
  };
}
