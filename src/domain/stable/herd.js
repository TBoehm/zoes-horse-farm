// The behaviour of the herd on the pasture (stable concept R45, STA-033c): what a horse does next, with whom,
// and for how long. Pure: no three.js, no DOM, no clock; the randomness is injected and nothing in the
// inputs is changed. Every value is a game value of TUNING.stable.herd (and TUNING.stable.pasture for the
// pace of grazing, looking, walking and drinking). The behaviour changes nothing in the game state; the
// herd knows no threat, bite, kick or chase (R45: no fight, no visible rank).
//
//   BEHAVIOURS                               'graze' | 'look' | 'walk' | 'drink' | 'doze' | 'roll' | 'groom' | 'play'
//   nextActivity({ horse, others, recent }, rng) → { kind, durationS, partners }
//        horse   { id, sinceTurnOutS, rollAtS, rolled }  (rollAtS from planTurnOut, null: no roll planned)
//        others  [{ id, kind, free }]  the other horses on the pasture; `free`: it may be asked to join
//        recent  { nowS, lastPlayEndS, seconds?, starts?, running? }  the stable time and the end of the last play on the whole pasture;
//                `seconds` (optional) is the time that each behaviour has really been shown so far, in horse-seconds
//                { graze, look, walk, ... } (what is seen counts: the walk to a place and the wait are the
//                behaviour they belong to), and keeps the shares (see below); `starts` (optional) is how many
//                times each behaviour was chosen so far, which gives what a choice really costs in time; `running`
//                (optional) is [{ kind, elapsedS }] of the other horses: what they still have to show of the
//                behaviour they are in counts as shown already, so a behaviour is not drawn again and again
//                while the horses that were drawn for it are still on their way
//        `durationS` is the nominal time of the behaviour (the walk to a place is the horse's own);
//        `partners` are the ids of the free horses that join a groom or a play
//   planTurnOut(rng) → { rollAtS }           whether a horse that comes out rolls soon, and when (s after it came out)
//   rollDue(horse) → boolean                 the planned roll is due
//   followAfterRoll({ others }, rng) → { id, delayS } | null   whether a second horse follows a roll at the same place
//                (the nearest free horse that can get there, when the horses carry `distanceM` and `reachable`)
//   meanDurationS(kind)                      the mean nominal time of a behaviour
//   realisedShares(seconds) → { kind: share }   the shares of the time so far, with the prior of the tuning
//
// The next behaviour is drawn with the weights  deficit / (mean duration × horses that take part), where the
// deficit is how far the share that the behaviour has really had is behind the share of the tuning (a behaviour
// that is ahead keeps only a floor of its plain weight, so the draw stays a chance). That keeps the shares of the
// time that the herd shows (not only the shares of the choices) at the tuning; without `recent.seconds` the
// weights are the plain ones  share / (mean duration × horses that take part). A groom needs a free partner,
// a play needs the gap since the last play of the pasture, and no other play running.
import { TUNING } from '../sim/tuning.js';

const H = TUNING.stable.herd;
const P = TUNING.stable.pasture;

export const BEHAVIOURS = Object.freeze([
  'graze',
  'look',
  'walk',
  'drink',
  'doze',
  'roll',
  'groom',
  'play',
]);

const mean = ([a, b]) => (a + b) / 2;
const between = (rng, [a, b]) => a + (b - a) * rng();

/** The nominal range (s) of each behaviour: what the herd times itself, and what the walk takes at its pace. */
const RANGE = Object.freeze({
  graze: P.grazeS,
  look: P.lookS,
  walk: [P.stepM[0] / P.walkSpeedMps, P.stepM[1] / P.walkSpeedMps],
  drink: P.drinkS,
  doze: H.durationS.doze,
  roll: H.durationS.roll,
  groom: H.durationS.groom,
  play: [H.durationS.play[0], Math.min(H.durationS.play[1], H.playMaxS)],
});

/** The mean nominal time of a behaviour (s). */
export function meanDurationS(kind) {
  return mean(RANGE[kind]);
}

/** The mean number of horses in one groom, play or roll (the weights divide by it: partners spend the time too). */
function clusterSize(kind) {
  if (kind === 'groom') return 2;
  if (kind === 'roll') return 1 + H.rollFollow;
  if (kind === 'play') {
    // alone with `playAloneChance`, else with one or two others (at most playPartnersMax)
    const max = Math.max(1, H.playPartnersMax);
    return 1 + (1 - H.playAloneChance) * ((1 + max) / 2);
  }
  return 1;
}

const WEIGHT = Object.freeze(
  Object.fromEntries(
    BEHAVIOURS.map((kind) => [kind, H.shares[kind] / (meanDurationS(kind) * clusterSize(kind))]),
  ),
);

/**
 * The share of the time that each behaviour has had so far (`seconds`: horse-seconds per behaviour). The prior
 * of the tuning (`deficitPriorHorseS` horse-seconds spread by the shares) keeps the first decisions calm.
 */
export function realisedShares(seconds = {}) {
  let total = H.deficitPriorHorseS;
  for (const kind of BEHAVIOURS) total += seconds[kind] ?? 0;
  return Object.fromEntries(
    BEHAVIOURS.map((kind) => [
      kind,
      ((seconds[kind] ?? 0) + H.deficitPriorHorseS * H.shares[kind]) / total,
    ]),
  );
}

/** The horse-seconds that the horses `running` ([{ kind, elapsedS }]) still have to show of their behaviour. */
function pendingSeconds(running, seconds, starts) {
  const out = {};
  for (const { kind, elapsedS } of running) {
    if (!RANGE[kind]) continue;
    const each = costOf(kind, seconds, starts) / clusterSize(kind);
    out[kind] = (out[kind] ?? 0) + Math.max(0, each - elapsedS);
  }
  return out;
}

/**
 * What one choice of a behaviour costs in horse-seconds: what it has really taken per choice so far (the walk to
 * its place, the wait and the partners are in it), with the nominal time as the first guess (worth
 * `PRIOR_CHOICES` choices).
 */
const PRIOR_CHOICES = 3;
function costOf(kind, seconds, starts) {
  const nominal = meanDurationS(kind) * clusterSize(kind);
  if (!starts) return nominal;
  return ((seconds[kind] ?? 0) + PRIOR_CHOICES * nominal) / ((starts[kind] ?? 0) + PRIOR_CHOICES);
}

/** Whether the roll that was planned for a horse that came out is due and not done yet. */
export function rollDue({ sinceTurnOutS, rollAtS, rolled }) {
  return rollAtS !== null && rollAtS !== undefined && !rolled && sinceTurnOutS >= rollAtS;
}

/** A horse that comes onto the pasture rolls soon with the chance `rollAfterTurnOut`: `rollAtS` or null. */
export function planTurnOut(rng) {
  if (rng() >= H.rollAfterTurnOut) return { rollAtS: null };
  return { rollAtS: Math.min(between(rng, H.rollAfterTurnOutS), H.rollWindowS - 1) };
}

/** Picks `count` distinct entries of `list` by chance. */
function pick(list, count, rng) {
  const rest = [...list];
  const out = [];
  while (out.length < count && rest.length > 0) {
    out.push(rest.splice(Math.min(rest.length - 1, Math.floor(rng() * rest.length)), 1)[0]);
  }
  return out;
}

/**
 * After a roll: with the chance `rollFollow` one of the free horses follows at the same place, after a delay.
 * A horse that is near the place and can get to it comes first: with `distanceM` and `reachable` (optional) on the
 * horses it is the nearest of those that can get there (else the nearest free one); without them any free one.
 */
export function followAfterRoll({ others }, rng) {
  const free = others.filter((o) => o.free);
  if (free.length === 0 || rng() >= H.rollFollow) return null;
  const able = free.filter((o) => o.reachable === true);
  const from = able.length > 0 ? able : free;
  const other = from.every((o) => typeof o.distanceM === 'number')
    ? from.reduce((best, o) => (o.distanceM < best.distanceM ? o : best))
    : pick(from, 1, rng)[0];
  return { id: other.id, delayS: between(rng, H.rollFollowDelayS) };
}

/** The behaviour that follows, see the header. */
export function nextActivity({ horse, others, recent }, rng) {
  if (rollDue(horse)) {
    return { kind: 'roll', durationS: between(rng, RANGE.roll), partners: [] };
  }
  const free = others.filter((o) => o.free);
  const playBlocked =
    others.some((o) => o.kind === 'play') || recent.nowS - recent.lastPlayEndS < H.playGapS;
  let total = 0;
  let real = null;
  if (recent.seconds) {
    const pending = pendingSeconds(recent.running ?? [], recent.seconds, recent.starts);
    const forecast = {};
    for (const kind of BEHAVIOURS)
      forecast[kind] = (recent.seconds[kind] ?? 0) + (pending[kind] ?? 0);
    real = realisedShares(forecast);
  }
  const weights = BEHAVIOURS.map((kind) => {
    let w = WEIGHT[kind];
    if (real) {
      const target = H.shares[kind];
      const deficit = Math.max(0, target - real[kind]) + H.deficitFloor * target;
      w = deficit / costOf(kind, recent.seconds, recent.starts);
    }
    if (kind === 'groom' && free.length === 0) w = 0;
    if (kind === 'play' && playBlocked) w = 0;
    // in the first minute out only the planned roll happens (R45: the chance of a roll then is `rollAfterTurnOut`)
    if (kind === 'roll' && horse.sinceTurnOutS < H.rollWindowS) w = 0;
    total += w;
    return w;
  });
  let r = rng() * total;
  let kind = BEHAVIOURS[0];
  for (const [i, w] of weights.entries()) {
    if (w <= 0) continue;
    kind = BEHAVIOURS[i];
    r -= w;
    if (r < 0) break;
  }
  const durationS = between(rng, RANGE[kind]);
  let partners = [];
  if (kind === 'groom') partners = pick(free, 1, rng).map((o) => o.id);
  else if (kind === 'play' && free.length > 0 && rng() >= H.playAloneChance) {
    const count = 1 + Math.floor(rng() * Math.max(1, H.playPartnersMax));
    partners = pick(free, Math.min(count, H.playPartnersMax), rng).map((o) => o.id);
  }
  return { kind, durationS, partners };
}
