// The sequences of the stable (STA-013a saddling, STA-013b dryWalk, wash and moveIn): the timelines and
// the runner that drives them (no three.js calls, no DOM, no clock; the scene calls update(dt)). The
// way of the horse comes from walk-path.js, the camera from stable-camera.js (followShot); everything
// the sequences change goes through ports, so the scene and the tests decide what they do.
//
//   createSequences({ horse, ...ports })
//     horse(box)                    the stable horse of the box (setTack, setLook) or null
//     ports (all optional)          lead(box, walk | null)   the horse walks / is put back at its place
//                                   door(box, open, { animate }), front(box, shown, { animate })
//                                   burst(kind, point, strength, { from }), clearWater()
//                                   veil(cover 0..1), camera: { current(), after() → { pose, cutBox }, set(pose | null) }
//                                   admit(box, appearance) → the horse that enters (moveIn)
//                                   leader({ x, z, heading } | null)   the leader of a wash or a move-in
//                                     (STA-028; the run takes exactly the time of the plan: her entry and
//                                     exit are part of it, see lead-run.js)
//                                   halter(box, t 0..1)               the halter of the horse of the box
//                                   rope(on)                          the lead rope between her hand and the halter
//                                   portion(kind | null)              the feed in the trough of the feeding place (STA-032b)
//                                   eat(box, on, seconds)             the led horse eats (head to the trough, chewing)
//                                   outdoors(on)                      the horse is outside the aisle
//                                   doorSeconds                       the time the door takes to close
//     .play(kind, box, opts)        'saddleUp' (opts.bridle false: saddle only, STA-030) | 'halterOn' |
//                                   'dryWalk' | 'wash' | 'moveIn' (opts.appearance) |
//                                   'rideLead' (STA-030: to the gate; the halter is on; she and the horse stay
//                                   there, the run lasts until cancel, settle or the next run) |
//                                   'feedWalk' (STA-032b: to the feeding place, stops there until choose(kind),
//                                   then eats, then back into the box) |
//                                   'leadYard' (the test route outdoors, test page only)
//                                   → { done: Promise<{ cancelled }>, cancel(), onJet(fn) (wash),
//                                       onArrive(fn), choose(kind), onEaten(fn) (feedWalk),
//                                       skip() (rideLead: arrives at once; done: { cancelled, arrived }) }
//     .update(dt)                   advances the running sequence and dries the wet horses
//     .playing / .state             a sequence runs / { kind, box, s, seconds, jet, veil } or null
//     .endTail()                    ends the leader's walk out after a run at once
//     .settle()                     ends a running sequence at once (a walk: cancelled)
//     .abortFor(box)                cancels a saddling of that box (its horse leaves); a walk goes on
//     .wetness(box)                 the wetness 0..1 that the sequences gave the horse of the box
import { clamp } from '../../../shared/math.js';
import { TACK_FADE } from '../horse/care-look.js';
import { COATS, MARKINGS, SIZES } from '../../../domain/horse/appearance.js';
import { STABLE_LAYOUT, checkBox } from './layout.js';
import { PORTIONS } from './outdoor-plan.js';
import { JET_EMIT_S, JET_TRAVEL_S } from './particles.js';
import { leaderTrack } from './lead-figure.js';
import { leadRun } from './lead-run.js';
import {
  clampToCorridor,
  createOutdoorFollow,
  entranceBlend,
  followShot,
  outdoorShot,
  pairCentre,
} from './stable-camera.js';
import {
  VEIL_S,
  bodyCentre,
  dryWalkPlan,
  feedWalkPlan,
  moveInPlan,
  outdoorTestPlan,
  rideLeadPlan,
  sampleWalk,
  washPlan,
} from './walk-path.js';

/** Seconds that saddle and bridle take to appear (a presentation value). */
export const SADDLE_UP_S = 1.2;
const MIN_TACK = 1e-3;

/**
 * How much of saddle and bridle is there `s` seconds after the start: a linear ramp from the start
 * of the gear fade (TACK_FADE[0], so the gear starts to appear in the first frame and the pony is
 * not bare after the blanket is gone) to 1 at the end. A linear ramp keeps the dither at most
 * 1/20 of the gear pixels per frame (horse/care-look.js).
 */
export function saddleTack(s) {
  const u = clamp(s / SADDLE_UP_S, 0, 1);
  return clamp(TACK_FADE[0] + (1 - TACK_FADE[0]) * u, MIN_TACK, 1);
}

/** Seconds that a wet horse needs to dry completely (a presentation value). */
export const DRY_S = 25;
/** Seconds that the camera takes from its pose to the follow shot at the start and to its goal at the end. */
export const CAMERA_BLEND_S = 1.0;
/**
 * A start farther from the follow shot than this (m; the move-in starts at the entrance while the
 * camera shows box 8) does not fly there but cuts under a veil: a flight would be long and fast.
 */
export const FAR_START_M = 10;
/** The horse is outside when its body centre is this far out of the entrance wall (x, m). */
export const OUTDOORS_X = -0.5;
/** Seconds in which the halter fades in or out (a presentation value). */
export const HALTER_FADE_S = 0.5;
/** Strength of the water bursts and the fraction of the veil that is fully closed. */
const JET_STRENGTH = 0.8;
const VEIL_PLATEAU = 0.8;
/** The jet wanders on the right flank: seconds for one way, metres behind the front hooves (horse scale). */
const JET_SWEEP_S = 1.2;
const JET_BACK_M = Object.freeze([0.3, 1.5]);
const JET_HEIGHT_M = 1.1;
const JET_SIDE_M = 0.3;
// 'leadYard' is the test route outdoors (the round and the way to the gate) of the test page (STA-028)
const WALKS = Object.freeze(['dryWalk', 'wash', 'moveIn', 'leadYard', 'rideLead', 'feedWalk']);
/** The runs that only show a piece of gear (no way): the horse stays where it is. */
const TACK_KINDS = Object.freeze(['saddleUp', 'halterOn']);
const YARD_TAIL_S = 0.6; // the halter comes off after the last step of the route

const smooth = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
const mix = (a, b, w) => ({
  x: a.x + (b.x - a.x) * w,
  y: a.y + (b.y - a.y) * w,
  z: a.z + (b.z - a.z) * w,
});
/** The veil that hides the cut at the start of a far start (same shape as the cuts of a plan). */
const ENTRY_CUT = Object.freeze({ cuts: Object.freeze([Object.freeze({ at: VEIL_S / 2 })]) });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const mixPose = (a, b, w) => ({
  position: clampToCorridor(mix(a.position, b.position, w)),
  target: mix(a.target, b.target, w),
});
const isOutside = (pose) => pose.position.x < 0;

/** The pair has been taken this far (m) between two frames: a veil. */
const JUMP_M = 1;

/** How much the veil covers the view (0..1) at plan time `s`: closed for a moment at the middle of a cut. */
export function veilCover(plan, s) {
  for (const cut of plan.cuts) {
    const d = Math.abs(s - cut.at);
    if (d < VEIL_S / 2) return smooth((1 - d / (VEIL_S / 2)) / VEIL_PLATEAU);
  }
  return 0;
}

/** Where the jet hits the right flank (the side of the aisle wall) at plan time `s`, in the world. */
export function jetPoint(sample, size, s) {
  const k = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
  const phase = (s / JET_SWEEP_S) % 2;
  const u = phase <= 1 ? phase : 2 - phase; // there and back
  const back = (JET_BACK_M[0] + (JET_BACK_M[1] - JET_BACK_M[0]) * smooth(u)) * k;
  const fx = Math.sin(sample.heading);
  const fz = Math.cos(sample.heading);
  // the right side of the horse: local -x
  const rx = -Math.cos(sample.heading);
  const rz = Math.sin(sample.heading);
  return {
    x: sample.x - fx * back + rx * JET_SIDE_M * k,
    y: JET_HEIGHT_M * k,
    z: sample.z - fz * back + rz * JET_SIDE_M * k,
  };
}

const validAppearance = (a) =>
  Boolean(a) && SIZES.includes(a.size) && COATS.includes(a.coat) && MARKINGS.includes(a.marking);

const noop = () => {};
const NO_CAMERA = Object.freeze({ current: () => null, after: () => null, set: noop });

export function createSequences({
  horse,
  lead = noop,
  door = noop,
  front = noop,
  burst = noop,
  clearWater = noop,
  veil = noop,
  admit = null,
  leader = null,
  halter = noop,
  rope = noop,
  portion = noop,
  eat = noop,
  outdoors = noop,
  camera = NO_CAMERA,
  doorSeconds = 0.8,
  reducedMotion = () => false,
}) {
  let run = null; // { kind, box, s, resolve, ... }
  // The leader still walks out of the picture after a led run has ended (she cannot leave the box
  // before the horse has passed her, and the run keeps the time of its plan): { led, s } or null.
  // It changes nothing in the stable, and the next run, settle() or a cancel ends it at once.
  let tail = null;
  function dropTail() {
    if (!tail) return;
    tail = null;
    leader(null);
  }
  function stepTail(dt) {
    if (!tail) return;
    tail.s += dt;
    const end = tail.plan.duration + tail.led.tailS;
    if (tail.s >= end) dropTail();
    else leader(tail.led.at(tail.s));
  }
  const wet = new Map(); // box → wetness given to the horse

  const putWet = (box, value) => {
    const stable = horse(box);
    if (!stable) {
      wet.delete(box);
      return;
    }
    if (value <= 0) wet.delete(box);
    else wet.set(box, value);
    stable.setLook({ wet: Math.max(0, value) });
  };

  function finish(cancelled) {
    const current = run;
    run = null;
    current.resolve(current.kind === 'rideLead' ? { cancelled, arrived: false } : { cancelled });
  }

  /** The gear that a tack run shows is taken off (halterOn: the halter, saddleUp: saddle and bridle). */
  function takeOff(kind, box) {
    if (kind === 'halterOn') halter(box, 0);
    else horse(box)?.setTack(0);
  }

  function cancelRun(kind, box) {
    takeOff(kind, box);
    // only a tack run of its own box ends here: a way ends through endWalk
    if (run?.box === box && TACK_KINDS.includes(run.kind)) finish(true);
  }

  /** The lead to the gate is at its end (or skipped): the horse and she stay where they are, under no veil. */
  function arrive(r) {
    if (r.arrived) return;
    r.arrived = true;
    r.veil = 0;
    veil(0);
    r.resolve({ cancelled: false, arrived: true });
  }

  const emitJet = (r, what) => {
    for (const fn of [...r.jetListeners]) fn(what);
  };

  /**
   * Fronts after the run: the box of the close view is cut away, the others are back. Returns the
   * cut box, so that the end of the run can see whether the goal of the camera has moved on since.
   */
  function fronts(animate) {
    const cutBox = camera.after()?.cutBox ?? null;
    for (let b = 1; b <= 8; b += 1) front(b, b !== cutBox, { animate });
    return cutBox;
  }

  /** The state of the scene at plan time r.s: horse, door, jet, veil, camera. */
  function frame(r, dt = 0) {
    const { plan, box } = r;
    const stable = horse(box);
    const planS = clamp(r.s, 0, plan.duration);
    const sample = sampleWalk(plan, planS);
    lead(box, sample);
    if (!r.doorClosed && r.s >= r.closeAt) {
      r.doorClosed = true;
      door(box, false, { animate: true });
    }
    r.jet = false;
    if (plan.jet && r.s >= plan.jet.start && r.s < plan.jet.end) {
      r.jet = true;
      while (r.nextBurst <= r.s && r.nextBurst < plan.jet.end) {
        if (!r.jetStarted) {
          r.jetStarted = true;
          emitJet(r, 'start');
        }
        burst('water', jetPoint(sample, plan.size, r.nextBurst), JET_STRENGTH, {
          from: STABLE_LAYOUT.washBay.nozzle,
        });
        r.nextBurst += JET_EMIT_S;
      }
    }
    if (plan.jet && r.jetStarted && !r.jetEnded && r.s >= plan.jet.end) {
      r.jetEnded = true;
      emitJet(r, 'end');
    }
    if (plan.jet && stable) {
      const from = plan.jet.start + JET_TRAVEL_S;
      const ramp = clamp((r.s - from) / (plan.jet.end - from), 0, 1);
      putWet(box, r.wetBase + (1 - r.wetBase) * ramp);
    }
    r.veil = Math.max(veilCover(plan, r.s), r.farStart ? veilCover(ENTRY_CUT, r.t) : 0);
    veil(r.veil);
    const size = plan.size;
    const here = bodyCentre(sample, size);
    const away = here.x < OUTDOORS_X;
    if (away !== r.outdoors) {
      r.outdoors = away;
      outdoors(away);
    }
    // a veil moves the pair somewhere else (into the yard, back to the door): the camera goes with it
    const jumped = r.here && Math.hypot(here.x - r.here.x, here.z - r.here.z) > JUMP_M;
    r.here = here;
    let pose = cameraGoal(r, sample, here, dt, jumped);
    if (r.farStart && r.t < VEIL_S / 2)
      pose = r.cameraStart; // the old view until the veil is closed
    else if (r.t < r.startBlendS)
      pose = mixPose(r.cameraStart ?? pose, pose, smooth(r.t / r.startBlendS));
    if (r.led) ledFrame(r);
    const left = plan.duration - r.s;
    // the fronts come back while the camera blends to its goal, so none is seen half transparent
    // in front of the horse after the camera has arrived
    if (left < CAMERA_BLEND_S && !r.frontsBack && !r.stays && !reducedMotion()) {
      r.frontsBack = true;
      r.frontsCut = fronts(true);
    }
    if (left < r.endBlendS) {
      const after = camera.after();
      if (after) pose = mixPose(pose, after.pose, smooth(1 - left / r.endBlendS));
    }
    camera.set(pose);
  }

  /** The camera for a sample: the follow shot of the aisle, the shot outside, and the way between them. */
  function cameraGoal(r, sample, here, dt, jumped = false) {
    const { plan } = r;
    const size = plan.size;
    const inside = followShot(STABLE_LAYOUT, here, size, plan.lead, {
      pastBoxRow: plan.kind !== 'wash',
    });
    const want = r.outdoors ? 1 : 0;
    if (r.blend === null || jumped) {
      r.blend = want;
      if (jumped) r.follow = null;
    }
    const rate = reducedMotion() ? 1 : dt / CAMERA_BLEND_S;
    r.blend += clamp(want - r.blend, -rate, rate);
    if (r.blend <= 0 && !r.outdoors) {
      r.follow = null;
      return inside;
    }
    const goal = outdoorShot(STABLE_LAYOUT, pairCentre(here, sample.heading, size), size);
    r.follow ??= createOutdoorFollow();
    const outside = r.follow.step(goal, dt);
    return r.blend >= 1 ? outside : entranceBlend(inside, outside, smooth(r.blend));
  }

  /** The leader, the halter and the rope at the time of the run. */
  function ledFrame(r) {
    const { box } = r;
    const place = r.led.at(r.s);
    leader(place);
    let value;
    if (r.led.haltered) value = 1;
    else if (r.s < r.led.goAt)
      value =
        r.led.comeS > 0
          ? (r.s - (r.led.halterOnAt || r.led.comeS) + HALTER_FADE_S) / HALTER_FADE_S
          : 1;
    else value = 1 - (r.s - r.led.goAt) / HALTER_FADE_S;
    value = clamp(value, 0, 1);
    if (value !== r.halter) {
      r.halter = value;
      halter(box, value);
    }
    const roped = value > 0 && r.s >= (r.led.ropeOnAt ?? 0) && r.s <= r.led.ropeOffAt;
    if (roped !== r.roped) {
      r.roped = roped;
      rope(roped);
    }
  }

  /** The feed leaves the trough and the horse stops eating (the end of the eating, a cancel, the end of the walk). */
  function stopEating(r) {
    if (r.portioned) {
      r.portioned = false;
      portion(null);
    }
    if (r.eating) {
      r.eating = false;
      eat(r.box, false, 0);
    }
  }

  /** The tap on a kind of feed (the walk waits for it): the portion lies in the trough and the horse eats. */
  function choose(r, kind) {
    if (run !== r || r.phase !== 'choice' || !PORTIONS.includes(kind)) return false;
    r.phase = 'eat';
    r.portioned = true;
    portion(kind);
    r.eating = true;
    eat(r.box, true, r.plan.stand.t1 - r.plan.stand.t0);
    return true;
  }

  const emitFeed = (r, what) => {
    for (const fn of [...r.feedListeners[what]]) fn();
  };

  /** One step of the walk to the feeding place: the clock stops at the trough until the choice, then runs on. */
  function stepFeedWalk(r, dt) {
    r.t += dt;
    if (r.phase === 'choice') {
      frame(r, dt);
      return;
    }
    r.s += dt;
    const { stand } = r.plan;
    if (r.phase === 'out' && r.s >= stand.t0) {
      r.s = stand.t0;
      r.phase = 'choice';
      frame(r, dt);
      emitFeed(r, 'arrive');
      return;
    }
    if (r.phase === 'eat' && r.s >= stand.t1) {
      r.phase = 'back';
      stopEating(r);
      horse(r.box)?.emote?.('snort');
      emitFeed(r, 'eaten');
    }
    if (r.s >= r.plan.duration) {
      r.s = r.plan.duration;
      frame(r, dt);
      endWalk(r, false);
    } else frame(r, dt);
  }

  /** Ends a walk: at its place, door closed, jet and veil off, the camera on its goal. */
  function endWalk(r, cancelled) {
    const { box } = r;
    if (r.kind === 'feedWalk') stopEating(r);
    lead(box, null);
    clearWater();
    veil(0);
    if (r.led) {
      if (!cancelled && r.led.tailS > 0) tail = { led: r.led, plan: r.plan, s: r.plan.duration };
      else leader(null);
      if (!r.led.haltered) halter(box, 0); // the halter of the lead to the gate belongs to the screen
      rope(false);
    }
    if (r.outdoors) outdoors(false);
    if (r.jetStarted && !r.jetEnded) {
      r.jetEnded = true;
      emitJet(r, 'end');
    }
    if (cancelled) {
      door(box, false, { animate: false });
      fronts(false);
    } else {
      if (!r.doorClosed) door(box, false, { animate: true });
      if (!r.frontsBack) fronts(true);
      // the goal of the camera moved on after the fronts came back (a stale `after()`): set them again
      else if ((camera.after()?.cutBox ?? null) !== r.frontsCut) fronts(false);
    }
    camera.set(null);
    finish(cancelled);
  }

  /** The gear of a tack run at its time (or `t` when given): saddle with or without the bridle, or the halter. */
  function showTack(r, t = null) {
    if (r.kind === 'halterOn') {
      halter(r.box, t ?? clamp(r.s / HALTER_FADE_S, MIN_TACK, 1));
      return;
    }
    const value = t ?? saddleTack(r.s);
    if (r.bridle) horse(r.box)?.setTack(value);
    else horse(r.box)?.setTack(value, { bridle: false });
  }

  function playWalk(kind, box, opts) {
    const stable = horse(box);
    const plan =
      kind === 'moveIn'
        ? moveInPlan(box, opts.appearance.size)
        : kind === 'leadYard'
          ? outdoorTestPlan(stable.size)
          : kind === 'rideLead'
            ? rideLeadPlan(box, stable.size)
            : kind === 'feedWalk'
              ? feedWalkPlan(box, stable.size)
              : (kind === 'wash' ? washPlan : dryWalkPlan)(box, stable.size);
    if (kind === 'moveIn') {
      admit?.(box, opts.appearance);
    }
    let resolve;
    const done = new Promise((r) => {
      resolve = r;
    });
    const cameraStart = camera.current();
    // reduced motion: the camera cuts to the follow shot and to its goal instead of blending
    const quick = reducedMotion();
    const start = sampleWalk(plan, 0);
    const startCentre = bodyCentre(start, plan.size);
    const first =
      startCentre.x < OUTDOORS_X
        ? outdoorShot(STABLE_LAYOUT, pairCentre(startCentre, start.heading, plan.size), plan.size)
        : followShot(STABLE_LAYOUT, startCentre, plan.size, plan.lead, {
            pastBoxRow: kind !== 'wash',
          });
    const flight = cameraStart ? distance(cameraStart.position, first.position) : 0;
    // a start from the other side of the entrance (the move-in starts outside) cuts as well: the camera
    // never flies through the wall
    const farStart =
      !quick &&
      (flight > FAR_START_M ||
        (cameraStart !== null && isOutside(cameraStart) !== isOutside(first)));
    let led = null;
    if (leader && kind === 'leadYard') {
      // no door and no aisle: she walks the track of the route and stays at its end until the halter is off
      const track = leaderTrack((t) => sampleWalk(plan, t), plan.duration, plan.size, null);
      led = {
        entryS: 0,
        exitS: YARD_TAIL_S,
        comeS: 0,
        goAt: plan.duration,
        ropeOffAt: plan.duration + YARD_TAIL_S - 0.3,
        doorOutAt: plan.duration + YARD_TAIL_S,
        at: (s) => track.at(clamp(s, 0, plan.duration)),
      };
    } else if (leader) {
      // the wash and the dry walk start with her coming in to put the halter on; the move-in with her at the horse
      led = leadRun(plan, box, {
        entry: kind !== 'moveIn',
        stay: kind === 'rideLead',
      });
    }
    const r = {
      kind,
      box,
      plan,
      s: 0,
      t: 0,
      led,
      halter: 0,
      roped: false,
      outdoors: false,
      blend: null,
      follow: null,
      resolve,
      closeAt: led ? led.doorOutAt : Math.min(plan.doorCloseAt, plan.duration - doorSeconds),
      doorClosed: false,
      jet: false,
      jetStarted: false,
      jetEnded: false,
      nextBurst: plan.jet?.start ?? Infinity,
      jetListeners: new Set(),
      veil: 0,
      wetBase: wet.get(box) ?? 0,
      cameraStart,
      frontsBack: false,
      frontsCut: null,
      farStart,
      stays: kind === 'rideLead',
      arrived: false,
      phase: kind === 'feedWalk' ? 'out' : null,
      portioned: false,
      eating: false,
      feedListeners: { arrive: new Set(), eaten: new Set() },
      startBlendS: quick || farStart ? 0 : CAMERA_BLEND_S,
      endBlendS: quick || kind === 'rideLead' ? 0 : CAMERA_BLEND_S,
    };
    run = r;
    for (let b = 1; b <= 8; b += 1) front(b, true, { animate: true });
    door(box, true, { animate: true });
    frame(r, 0);
    const handle = {
      done,
      cancel() {
        if (run === r) endWalk(r, true);
      },
    };
    if (kind === 'rideLead') {
      handle.skip = () => {
        if (run === r) arrive(r);
      };
    }
    if (kind === 'feedWalk') {
      handle.onArrive = (fn) => {
        r.feedListeners.arrive.add(fn);
        return () => r.feedListeners.arrive.delete(fn);
      };
      handle.onEaten = (fn) => {
        r.feedListeners.eaten.add(fn);
        return () => r.feedListeners.eaten.delete(fn);
      };
      handle.choose = (feed) => choose(r, feed);
    }
    if (kind === 'wash') {
      handle.onJet = (fn) => {
        r.jetListeners.add(fn);
        return () => r.jetListeners.delete(fn);
      };
    }
    return handle;
  }

  function dry(dt) {
    for (const [box, value] of [...wet]) {
      if (run?.kind === 'wash' && run.box === box) continue;
      if (!horse(box)) {
        wet.delete(box);
        continue;
      }
      putWet(box, value - dt / DRY_S);
    }
  }

  return {
    get playing() {
      return run !== null;
    },
    get state() {
      return run
        ? {
            kind: run.kind,
            box: run.box,
            s: run.plan ? clamp(run.s, 0, run.plan.duration) : run.s,
            seconds: run.plan?.duration ?? run.seconds,
            arrived: run.arrived === true,
            phase: run.phase ?? null,
            outdoors: run.outdoors === true,
            jet: run.jet === true,
            veil: run.veil ?? 0,
          }
        : null;
    },
    wetness: (box) => wet.get(box) ?? 0,
    play(kind, box, opts = {}) {
      if (!TACK_KINDS.includes(kind) && !WALKS.includes(kind)) {
        throw new Error(`Unknown sequence "${String(kind)}"`);
      }
      checkBox(box);
      if (kind === 'moveIn') {
        if (!validAppearance(opts?.appearance)) throw new Error('moveIn needs a valid appearance');
      } else if (!horse(box)) throw new Error(`Box ${box} has no horse`);
      // a piece of gear that still fades in is finished at once when something else starts (the lead to the
      // gate begins a second after the last piece, while it may still fade in)
      if (run && TACK_KINDS.includes(run.kind) && run.kind !== kind) {
        showTack(run, 1);
        finish(false);
      }
      if (run) throw new Error('Another sequence is playing');
      dropTail();
      if (!TACK_KINDS.includes(kind)) return playWalk(kind, box, opts ?? {});
      let resolve;
      const done = new Promise((r) => {
        resolve = r;
      });
      const mine = {
        kind,
        box,
        s: 0,
        resolve,
        seconds: kind === 'halterOn' ? HALTER_FADE_S : SADDLE_UP_S,
        bridle: opts?.bridle !== false,
      };
      run = mine;
      showTack(mine);
      return {
        done,
        cancel() {
          // A stale handle must not cancel a newer run of the same box.
          if (run === mine || run?.box !== box) cancelRun(kind, box);
        },
      };
    },
    update(dt) {
      const step = Math.max(0, dt);
      dry(step);
      stepTail(step);
      if (!run) return;
      if (run.kind === 'feedWalk') {
        stepFeedWalk(run, step);
        return;
      }
      run.s += step;
      if (run.arrived) return;
      if (run.kind === 'rideLead' && run.s >= run.plan.duration) {
        run.s = run.plan.duration;
        run.t += step;
        frame(run, step);
        arrive(run);
        return;
      }
      if (!TACK_KINDS.includes(run.kind)) {
        run.t += step;
        const end = run.plan.duration + (run.led?.exitS ?? 0);
        if (run.s >= end) {
          run.s = end;
          frame(run, step);
          endWalk(run, false);
        } else frame(run, step);
        return;
      }
      if (run.s >= run.seconds) {
        showTack(run, 1);
        finish(false);
      } else showTack(run);
    },
    /** Ends the leader's walk out after a led run at once (the view changes: she is seen only in the sequences). */
    endTail: dropTail,
    settle() {
      dropTail();
      if (!run) return;
      if (!TACK_KINDS.includes(run.kind)) {
        endWalk(run, true);
        return;
      }
      showTack(run, 1);
      finish(false);
    },
    /** Every coat is dry at once (the stable is left). */
    dryAll() {
      for (const box of [...wet.keys()]) putWet(box, 0);
    },
    abortFor(box) {
      if (run?.box === box && TACK_KINDS.includes(run.kind)) cancelRun(run.kind, box);
    },
  };
}
