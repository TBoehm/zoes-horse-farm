// The care motion of the stable horse (STA-011): what neck, head, ears, jaw, nostrils and one leg do
// while the horse stands in its box, as a function of time. Pure: no three.js, no DOM, no clock, no
// randomness of its own (time comes in as `dt`, chance as `rng`); the constants are display
// constants (like GRAZE and SHINE in the horse), not game values (those stay in domain/sim).
//
//   const c = createCareMotion({ size: 'pony', rng, goal });   // goal(name) → the 4 angles of a pose
//   setCareWant(c, { head: 'manger', eating: true, hoof: 'hoofFL', doze: true, groom: 1 });   // only the given fields
//   startReaction(c, 'nudge');                                        // → duration in s (0 = unknown)
//   const out = stepCareMotion(c, dt);                                // the pose of this frame
//
// `out` (reused by the next step) is what index.js puts on the bones, as offsets to the halt posture:
//   neckX[3], neckY[3]  pitch (+ lowers) and yaw (+ to the left, the aisle) of neck1..neck3
//   headX, headY        pitch and yaw of the head against the neck
//   ear[6]              absolute rotation x, y, z of the left and then of the right ear
//   jaw, jawSide        opening and sideways grinding of the lower jaw (rad)
//   flare               nostrils 0..1 (snort)
//   engage              0..1 how far the horse is from standing: the idle sway fades with it
//   lid                 0..1 how far the eyelids stay closed (the doze: half shut), above the blink
//   leg { index, lift, y, flex, past }       the raised leg (index -1: none), lift 0..1
//
// Stance: the head turns now and then, the ears play. Pointing (head 'manger' | 'trough' |
// 'camera'): the neck and head go to the pose that care-solve.js found for the target (index.js hands
// them in as `goal`, so this module has no three.js and no solver of its own), the ears go
// forward. Eating: now and then a round to the hay (down, bites, chewing, back). Hoof: one leg is
// raised, held and put down; another one is raised only after the first stands again. Reactions: seven
// short movements with explicit envelopes in time (value and slope 0 at the start and at the end).
// Doze (STA-033c, R45): head and neck low, the ears to the side, the eyes half shut, one hind leg rested on
// the tip of its hoof (it only touches the ground, `leg.y` stays at the height of the sole). Groom
// (STA-033c): the neck turned to the side (+1: the left, the partner stands on the left), the head low at
// the withers of the partner, the lips nibble (the jaw of chewing).
import { createSpring, stepSpring } from '../../../shared/spring.js';
import { clamp, lerp, smoothstep } from './math.js';
import { profileFor } from './profile.js';
import { NECK_PITCH_SPLIT, NECK_YAW_SPLIT } from './care-neck.js';

/** Duration of the seven reactions in s (the movement; the shine of `content` is not counted). */
export const REACTION_DURATIONS_S = Object.freeze({
  content: 3.2,
  nudge: 2.4,
  snort: 1.2,
  whinny: 1.8,
  full: 2.0,
  chew: 3.5,
  drink: 5.0,
});
/** The head targets and the hooves of the care hook. */
export const HEAD_TARGETS = Object.freeze(['manger', 'trough', 'camera']);
export const HOOF_LEGS = Object.freeze({ hoofFL: 0, hoofFR: 1, hoofHL: 2, hoofHR: 3 });

const POSTURE_OMEGA = 4; // 1/s: critically damped, 95 % after about 1.2 s
const EAR_OMEGA = 10;
const REACTION_BLEND_S = 0.3; // a new reaction fades the running one out
// a reaction that replaces the posture (drinking) leaves the pose of the water more slowly: its
// weight moves the whole neck, so the fade stays within the limits per frame
const BLEND_FADE_S = 1.2;
const STAND = Object.freeze({
  turnEvery: [5, 12],
  turnFor: [2, 4],
  turnAmp: [0.12, 0.25],
  earEvery: [1, 4],
  earFlickFor: [0.35, 0.7],
  earBack: 0.2,
  earSide: 0.3,
});
const EAR_REST = Object.freeze({ x: -0.1 });
const EAR_ATTENTIVE = Object.freeze({ x: 0.08, y: 0 });
const EAR_RELAXED = Object.freeze({ x: -0.3, z: 0.35 });
const EAT = Object.freeze({
  every: [8, 20],
  down: 1.0,
  bites: [1, 2],
  biteS: 0.8,
  chewFor: [3, 5],
  omega: 3.5,
});
// chewing: 1.4 Hz (the horse chews about 70 times a minute; the spec said 1.2 Hz), the grinding and the nod
// are large enough to show at the scale of the close view
const CHEW = Object.freeze({ rate: 1.4, open: 0.06, side: 0.07, nod: 0.05 });
const HOOF = Object.freeze({ up: 0.7, down: 0.6, front: 0.35, hind: 0.3 });
// the rested hind leg of the doze: the hoof stays on the ground and only tips onto its toe (the fetlock flexes,
// the leg is slightly bent; `y` is below the height at which the toe would leave the ground)
const REST_LEG = Object.freeze({ y: 0.045, flex: 0.35, past: 0.7 });
// the posture of the doze (the four angles of a pose: neck pitch (+ lowers), neck yaw, head pitch, head yaw) and
// the closure of the eyelids; the posture of the groom (the yaw is turned by the side)
const DOZE = Object.freeze({ posture: [0.85, 0, 0.2, 0], lid: 0.55 });
const GROOM = Object.freeze({ posture: [0.4, 0.62, 0.1, 0.35], lid: 0.2 });

const rand = (rng, [a, b]) => a + (b - a) * rng();
const bump = (t, a, b, rise, fall) => smoothstep(a, a + rise, t) * (1 - smoothstep(b - fall, b, t));

/**
 * A new care motion for a horse of `size`; `rng` gives the chance (a function 0..1), `goal(name)`
 * the four angles of the pose for 'hay', 'water', 'mangerLook', 'troughLook' or 'camera'.
 */
export function createCareMotion({ size = 'horse', rng, goal }) {
  const c = {
    goal,
    rng,
    t: 0,
    want: { head: null, eating: false, leg: -1, doze: false, groom: 0 },
    // the hind leg that the doze rests (decided once per horse)
    restLeg: 2 + Math.floor(rng() * 2),
    lid: createSpring(0),
    dof: [0, 1, 2, 3].map(() => createSpring(0)),
    // the ears start in the quiet pose that the calm horse has (index.js)
    ear: [EAR_REST.x, 0, 0, EAR_REST.x, -0.15 * Math.sin(1), 0].map((x) => createSpring(x)),
    earsTarget: [0, 0, 0, 0, 0, 0],
    base: [0, 0, 0, 0],
    acc: { blends: [] },
    jaw: createSpring(0),
    jawSide: createSpring(0),
    stand: { next: rand(rng, STAND.turnEvery), turnT: -1, turnDur: 0, amp: 0 },
    flick: [0, 1].map(() => ({ next: rand(rng, STAND.earEvery), t: -1, dur: 0, side: 1 })),
    round: {
      next: rand(rng, EAT.every),
      phase: 'idle',
      t: 0,
      bites: 0,
      chewFor: 0,
      e: createSpring(0),
      want: 0,
    },
    hoof: { leg: -1, u: 0 },
    reaction: null,
    fading: [],
    sample: {},
    chewPhase: 0,
    chewGain: 0,
    legScale: profileFor(size).legScale,
    out: {
      neckX: [0, 0, 0],
      neckY: [0, 0, 0],
      headX: 0,
      headY: 0,
      ear: [0, 0, 0, 0, 0, 0],
      jaw: 0,
      jawSide: 0,
      flare: 0,
      engage: 0,
      lid: 0,
      leg: { index: -1, lift: 0, y: 0, flex: 0, past: 0 },
    },
  };
  return c;
}

/**
 * Takes the given fields only: `head` (a target or null), `eating` (bool), `hoof` ('hoofFL' … or null),
 * `doze` (bool), `groom` (0: no, 1: the partner stands on the left, −1: on the right).
 */
export function setCareWant(c, care = {}) {
  if (care.doze !== undefined) c.want.doze = care.doze === true;
  if (care.groom !== undefined) c.want.groom = care.groom === 1 ? 1 : care.groom === -1 ? -1 : 0;
  if (care.head !== undefined) c.want.head = HEAD_TARGETS.includes(care.head) ? care.head : null;
  if (care.eating !== undefined) c.want.eating = care.eating === true;
  if (care.hoof !== undefined)
    c.want.leg = Object.hasOwn(HOOF_LEGS, care.hoof) ? HOOF_LEGS[care.hoof] : -1;
}

/** The duration of a reaction in s; 0 for anything that is not one of the seven. */
export function reactionDuration(kind) {
  return typeof kind === 'string' && Object.hasOwn(REACTION_DURATIONS_S, kind)
    ? REACTION_DURATIONS_S[kind]
    : 0;
}

/** Starts a reaction (the running one fades out) and returns its duration; 0 and nothing for others. */
export function startReaction(c, kind) {
  const duration = reactionDuration(kind);
  if (!duration) return 0;
  if (c.reaction) {
    const fadeS = c.reaction.kind === 'drink' ? BLEND_FADE_S : REACTION_BLEND_S;
    c.fading.push({ ...c.reaction, fade: 0, fadeS });
  }
  c.reaction = { kind, t: 0, duration };
  // a round of eating ends with the start of a reaction (no chance is used: the horse goes on as the
  // same horse without the reaction would, so it ends in the same pose)
  if (c.round.phase !== 'idle') {
    c.round.phase = 'idle';
    c.round.next = EAT.every[0];
  }
  return duration;
}

/**
 * Starts a round of eating at once that takes `seconds` in all (STA-032b, the feeding place): down,
 * one bite, chewing for the rest, up. A running reaction ends (it would stop the round). Needs
 * `eating` to be wanted, as every round does. Returns the seconds, 0 for a value that is no time.
 */
export function startEatRound(c, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const r = c.round;
  c.reaction = null;
  r.phase = 'down';
  r.t = 0;
  r.bites = 1;
  r.chewFor = Math.max(0.5, seconds - 2 * EAT.down - EAT.biteS);
  return seconds;
}

/** The posture (the four angles) that the standing and pointing ask for now, before the springs. */
function basePosture(c, dt, into) {
  into.fill(0);
  const head = c.want.head;
  if (c.want.groom !== 0) {
    copy(into, GROOM.posture);
    into[1] *= c.want.groom;
    into[3] *= c.want.groom;
  } else if (c.want.doze) copy(into, DOZE.posture);
  else if (head === 'manger') copy(into, c.goal('mangerLook'));
  else if (head === 'trough') copy(into, c.goal('troughLook'));
  else if (head === 'camera') copy(into, c.goal('camera'));
  else stand(c, dt, into);
  return into;
}

function copy(into, from) {
  for (let i = 0; i < 4; i++) into[i] = from[i];
}

/** The head turn of a standing horse (only without a target). */
function stand(c, dt, into) {
  const s = c.stand;
  if (s.turnT < 0) {
    s.next -= dt;
    if (s.next <= 0) {
      s.turnT = 0;
      s.turnDur = rand(c.rng, STAND.turnFor);
      s.amp = rand(c.rng, STAND.turnAmp) * (c.rng() < 0.5 ? -1 : 1);
    }
  } else {
    s.turnT += dt;
    if (s.turnT >= s.turnDur) {
      s.turnT = -1;
      s.next = rand(c.rng, STAND.turnEvery);
    }
  }
  const k = s.turnT < 0 ? 0 : bump(s.turnT, 0, s.turnDur, 0.6, 0.6);
  const yaw = s.amp * k;
  into[1] = yaw * 0.4;
  into[3] = yaw * 0.6;
}

/** The ears of a standing horse: each one for itself, now and then a flick back and to the side. */
function standEars(c, dt, out) {
  for (let i = 0; i < 2; i++) {
    const f = c.flick[i];
    if (f.t < 0) {
      f.next -= dt;
      if (f.next <= 0) {
        f.t = 0;
        f.dur = rand(c.rng, STAND.earFlickFor);
        f.side = c.rng() < 0.5 ? -1 : 1;
      }
    } else {
      f.t += dt;
      if (f.t >= f.dur) {
        f.t = -1;
        f.next = rand(c.rng, STAND.earEvery);
      }
    }
    const k = f.t < 0 ? 0 : bump(f.t, 0, f.dur, 0.12, 0.2);
    // the quiet sway of the ears of the horse at a halt (index.js), plus the flick
    const sway = i === 0 ? 0.15 * Math.sin(c.t * 0.3) : -0.15 * Math.sin(c.t * 0.27 + 1);
    out[i * 3] = EAR_REST.x - STAND.earBack * k;
    out[i * 3 + 1] = sway;
    out[i * 3 + 2] = STAND.earSide * f.side * k;
  }
}

/** A round of eating: the weight `e` of the hay pose (a spring) and the jaw. */
function eatRound(c, dt) {
  const r = c.round;
  const may =
    c.want.eating && c.want.head !== 'camera' && c.hoof.leg < 0 && !c.reaction && c.want.leg < 0;
  if (r.phase === 'idle') {
    r.want = 0;
    if (may) {
      r.next -= dt;
      if (r.next <= 0) {
        r.phase = 'down';
        r.t = 0;
        r.bites = Math.round(rand(c.rng, EAT.bites));
        r.chewFor = rand(c.rng, EAT.chewFor);
      }
    }
  } else if (r.phase !== 'up' && !may) {
    // whatever the care wants now (no eating, the camera, a hoof) ends the round at once: the springs
    // bring the head back smoothly
    r.phase = 'up';
    r.t = 0;
    r.want = 0;
  } else {
    r.t += dt;
    if (r.phase === 'down') {
      r.want = 1;
      if (r.t >= EAT.down) {
        r.phase = 'bite';
        r.t = 0;
      }
    } else if (r.phase === 'bite') {
      r.want = 1;
      if (r.t >= EAT.biteS * r.bites) {
        r.phase = 'chew';
        r.t = 0;
      }
    } else if (r.phase === 'chew') {
      r.want = 1;
      if (r.t >= r.chewFor) {
        r.phase = 'up';
        r.t = 0;
      }
    } else if (r.phase === 'up') {
      r.want = 0;
      if (r.t >= EAT.down) {
        r.phase = 'idle';
        r.next = rand(c.rng, EAT.every);
      }
    }
  }
  stepSpring(r.e, r.want, EAT.omega, 1, dt);
}

const isChewing = (c) =>
  c.round.phase === 'bite' ||
  c.round.phase === 'chew' ||
  c.round.phase === 'up' ||
  c.want.groom !== 0;

/** The raised leg (see the header); without a leg that is raised, the hind leg that the doze rests. */
function stepHoof(c, dt) {
  const h = c.hoof;
  const raised = c.want.leg;
  const resting = raised < 0 && c.want.doze;
  const want = raised >= 0 ? raised : resting ? c.restLeg : -1;
  if (h.leg < 0 && want >= 0) {
    h.leg = want;
    h.u = 0;
  }
  if (h.leg >= 0) {
    if (want === h.leg) h.u = Math.min(1, h.u + dt / HOOF.up);
    else {
      h.u = Math.max(0, h.u - dt / HOOF.down);
      if (h.u === 0) {
        h.leg = want;
      }
    }
  }
  const lift = smoothstep(0, 1, h.u);
  const leg = c.out.leg;
  leg.index = h.leg;
  leg.lift = lift;
  const front = h.leg < 2;
  const k = lift * c.legScale;
  // a rested leg only tips onto its toe; it is the leg that the doze chose, and only while the doze lasts
  const rested = h.leg === c.restLeg && raised < 0 && (resting || h.u > 0);
  if (rested) {
    leg.y = k * REST_LEG.y;
    leg.flex = lift * REST_LEG.flex;
    leg.past = lift * REST_LEG.past;
    return;
  }
  leg.y = k * (front ? HOOF.front : HOOF.hind);
  leg.flex = lift * (front ? 1.7 : 1.2);
  leg.past = lift * (front ? 0.9 : 0.6);
}

/** What a reaction adds at time t: offsets to the posture, ears, jaw, nostrils, and a blend to a pose. */
function reactionSample(kind, t, into) {
  const w = into;
  w.ear = 0; // weight of the relaxed ears
  w.dP = w.dY = w.dp = w.dq = 0;
  w.jaw = w.side = w.flare = 0;
  w.jawGain = 1; // factor on the chewing of a round
  w.blend = null;
  w.blendE = 0;
  w.blendK = 1;
  const TAU = Math.PI * 2;
  if (kind === 'content') {
    w.ear = bump(t, 0, 3.2, 0.4, 0.6);
    const snort = bump(t, 0.4, 1.1, 0.25, 0.35);
    w.flare = bump(t, 0.45, 1.05, 0.15, 0.3);
    w.dp += 0.12 * snort;
    w.dP += 0.05 * snort;
    const cry = bump(t, 1.3, 2.7, 0.4, 0.5);
    // the head goes up with the neck (the head alone would swing the muzzle into the head wall)
    w.dP -= 0.25 * cry;
    w.dp -= 0.05 * cry;
    w.dp += 0.008 * Math.sin(TAU * 8 * t) * cry;
    w.jaw += 0.12 * bump(t, 1.5, 2.5, 0.25, 0.3);
  } else if (kind === 'nudge') {
    w.ear = bump(t, 0, 2.4, 0.3, 0.5);
    w.flare = bump(t, 0.3, 0.8, 0.12, 0.25);
    const poke = bump(t, 0.4, 1.8, 0.4, 0.5);
    w.dY += 0.3 * poke;
    w.dq += 0.3 * poke;
    // the muzzle pushes down and out and comes back: this shows in the side view, where the turn
    // towards the aisle (the camera) hardly does
    const nod = bump(t, 0.5, 1.5, 0.3, 0.4);
    w.dP += 0.15 * nod;
    w.dp += 0.1 * nod;
    w.dp += 0.05 * bump(t, 0.3, 0.8, 0.12, 0.25);
  } else if (kind === 'snort') {
    w.flare = bump(t, 0.05, 0.85, 0.12, 0.3);
    const dip = bump(t, 0.05, 0.9, 0.2, 0.3);
    w.dP += 0.14 * dip;
    w.dp += 0.2 * dip;
    w.dq += 0.05 * Math.sin(TAU * 5 * t) * bump(t, 0.2, 0.95, 0.1, 0.3);
  } else if (kind === 'whinny') {
    const up = bump(t, 0.1, 1.6, 0.4, 0.5);
    w.dP -= 0.35 * up;
    w.dp -= 0.05 * up;
    w.dp += 0.01 * Math.sin(TAU * 8 * t) * up;
    w.jaw += 0.2 * bump(t, 0.3, 1.4, 0.25, 0.35);
  } else if (kind === 'full') {
    const away = bump(t, 0.1, 1.9, 0.5, 0.5);
    w.dY -= 0.18 * away;
    w.dq -= 0.2 * away;
    w.dP -= 0.1 * away;
    w.dp += 0.07 * Math.sin(TAU * 2 * t) * away;
    w.jawGain = 1 - bump(t, 0, 2.0, 0.2, 0.3);
  } else if (kind === 'chew') {
    w.jawGain = 1;
    w.chew = bump(t, 0, 3.5, 0.25, 0.4);
  } else if (kind === 'drink') {
    w.blend = 'water';
    w.blendE = bump(t, 0, 5.0, 0.9, 0.9);
    // first above the trough, then straight down into the bowl and back up (clear of the rim)
    w.blendK = bump(t, 0.7, 4.3, 0.7, 0.7);
    const swallow = (a) => bump(t, a, a + 0.5, 0.2, 0.3);
    w.dP -= 0.04 * (swallow(1.9) + swallow(2.5) + swallow(3.1));
  }
  return w;
}

const mix = (a, b, k) => a + (b - a) * k;

/** Advances the care motion by dt seconds and returns the pose (see the header). */
export function stepCareMotion(c, dt) {
  c.t += dt;
  const out = c.out;
  const base = c.base;
  basePosture(c, dt, base);
  eatRound(c, dt);
  stepHoof(c, dt);

  // the posture: the base, and the pose of the hay while a round of eating goes on
  const e = clamp(c.round.e.x, 0, 1);
  const hay = e > 1e-6 || c.round.phase !== 'idle' ? c.goal('hay') : base;
  const bite =
    c.round.phase === 'bite' ? 0.04 * Math.sin((Math.PI * c.round.t) / EAT.biteS) ** 2 : 0;
  for (let i = 0; i < 4; i++) {
    const target = lerp(base[i], hay[i], e) + (i === 2 ? bite * e : 0);
    stepSpring(c.dof[i], target, POSTURE_OMEGA, 1, dt);
  }
  let [P, Y, p, q] = c.dof.map((s) => s.x);

  // the reactions: the running one and the ones that fade out
  const acc = c.acc;
  acc.relaxed = acc.dP = acc.dY = acc.dp = acc.dq = acc.jaw = acc.flare = 0;
  acc.chew = 0;
  acc.kill = 1;
  acc.blends.length = 0;
  const add = (r, weight) => {
    const sample = reactionSample(r.kind, r.t, c.sample);
    acc.relaxed = Math.max(acc.relaxed, sample.ear * weight);
    acc.dP += sample.dP * weight;
    acc.dY += sample.dY * weight;
    acc.dp += sample.dp * weight;
    acc.dq += sample.dq * weight;
    acc.jaw += sample.jaw * weight;
    acc.flare = Math.max(acc.flare, sample.flare * weight);
    acc.kill = Math.min(acc.kill, mix(1, sample.jawGain, weight));
    if (r.kind === 'chew') acc.chew = Math.max(acc.chew, sample.chew * weight);
    // blends are mixed one after the other (the fading ones first), so that a cut-off blend and the
    // new one cross-fade without the strongest one switching
    if (sample.blend && sample.blendE * weight > 0)
      acc.blends.push({ name: sample.blend, e: sample.blendE * weight, k: sample.blendK });
  };
  if (c.reaction) {
    c.reaction.t += dt;
    if (c.reaction.t >= c.reaction.duration) c.reaction = null;
    else add(c.reaction, 1);
  }
  c.fading = c.fading.filter((f) => {
    f.t += dt;
    f.fade += dt;
    if (f.fade >= f.fadeS || f.t >= f.duration) return false;
    add(f, 1 - smoothstep(0, f.fadeS, f.fade));
    return true;
  });

  // chewing: the opening and the grinding, and a small nod
  // (the chewing of a round comes and goes smoothly; the envelope of the reaction `chew` is explicit)
  const wanted = isChewing(c) ? 1 : 0;
  c.chewGain += (wanted - c.chewGain) * (1 - Math.exp(-12 * dt));
  if (c.chewGain < 1e-4 && wanted === 0) c.chewGain = 0;
  const g = clamp(c.chewGain * acc.kill + acc.chew, 0, 1);
  c.chewPhase += CHEW.rate * 2 * Math.PI * dt * (g > 0 ? 1 : 0);
  const jawOpen = acc.jaw + g * CHEW.open * (0.5 - 0.5 * Math.cos(c.chewPhase));
  const jawSide = g * CHEW.side * Math.sin(c.chewPhase * 0.5);

  // a reaction that goes to the pose of a target (drinking) replaces the posture
  for (const b of acc.blends) {
    let to = c.goal(b.name);
    if (b.name === 'water' && b.k < 1) {
      const above = c.goal('troughLook');
      to = to.map((v, k) => mix(above[k], v, b.k));
    }
    P = mix(P, to[0], b.e);
    Y = mix(Y, to[1], b.e);
    p = mix(p, to[2], b.e);
    q = mix(q, to[3], b.e);
  }
  P += acc.dP;
  Y += acc.dY;
  // the nod only goes down (a nod up would swing the muzzle towards the head wall)
  p += acc.dp + g * CHEW.nod * (0.5 - 0.5 * Math.cos(c.chewPhase - 0.6));
  q += acc.dq;

  for (let k = 0; k < 3; k++) {
    out.neckX[k] = P * NECK_PITCH_SPLIT[k];
    out.neckY[k] = Y * NECK_YAW_SPLIT[k];
  }
  out.headX = p;
  out.headY = q;

  // the ears: each one springs to its target (quiet, or forward when pointing); the relaxed ears of
  // a reaction are mixed in on top
  const ears = c.earsTarget;
  standEars(c, dt, ears);
  if (c.want.doze && c.want.groom === 0) {
    // the ears hang to the side (the left tip to +X, the right one to −X)
    for (let i = 0; i < 2; i++) {
      ears[i * 3] = EAR_RELAXED.x;
      ears[i * 3 + 1] = 0;
      ears[i * 3 + 2] = (i === 0 ? -1 : 1) * EAR_RELAXED.z;
    }
  } else if (c.want.head !== null) {
    for (let i = 0; i < 2; i++) {
      ears[i * 3] = EAR_ATTENTIVE.x;
      ears[i * 3 + 1] = EAR_ATTENTIVE.y;
      ears[i * 3 + 2] = 0;
    }
  }
  for (let i = 0; i < 6; i++) stepSpring(c.ear[i], ears[i], EAR_OMEGA, 1, dt);
  for (let i = 0; i < 2; i++) {
    out.ear[i * 3] = mix(c.ear[i * 3].x, EAR_RELAXED.x, acc.relaxed);
    out.ear[i * 3 + 1] = mix(c.ear[i * 3 + 1].x, 0, acc.relaxed);
    // outwards: the left ear (+X) turns its tip to +X (z < 0), the right one to −X
    out.ear[i * 3 + 2] = mix(c.ear[i * 3 + 2].x, (i === 0 ? -1 : 1) * EAR_RELAXED.z, acc.relaxed);
  }
  // the eyes: half shut while the horse dozes, a little when it grooms (the blink goes on above it)
  const lidWant = c.want.groom !== 0 ? GROOM.lid : c.want.doze ? DOZE.lid : 0;
  stepSpring(c.lid, lidWant, EAR_OMEGA / 2, 1, dt);
  out.lid = clamp(c.lid.x, 0, 1);
  out.jaw = jawOpen;
  out.jawSide = jawSide;
  out.flare = acc.flare;
  out.engage = clamp(Math.hypot(P, Y, p, q) / 0.3, 0, 1);
  return out;
}
