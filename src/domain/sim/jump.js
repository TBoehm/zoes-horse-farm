// Jump rules per element: takeoff zone, target ranges, jumpability, knockdown risk
// (concept rules 15–20). Pure stateless functions.
import { POLE_LENGTH, STAND_WIDTH } from './tuning.js';
import { clamp } from '../../shared/math.js';
import { forwardOf, toLocal, axisOf } from './geometry.js';

const DEG = Math.PI / 180;

/** Difficulty 0..1 from height and spread. */
export function difficultyOf(element, tuning) {
  const d = tuning.jump.difficulty;
  const raw = (element.height - d.heightRef + d.spreadWeight * (element.spread || 0)) / d.range;
  return clamp(raw, 0, 1);
}

/** Jumpability by gait (rule 16). */
export function gaitAllows(element, gait) {
  if (gait === 'canter') return true;
  if (gait === 'trot') return element.kind === 'cross';
  return false;
}

/**
 * Target speed range { min, max } of the safe core. The whole range (also the self-jump minimum)
 * grows with `jump.speedBand.scale` (1 = as is; concentrate feed raises it with the speeds, R47).
 */
export function speedBand(element, tuning) {
  const b = tuning.jump.speedBand;
  const scale = b.scale ?? 1;
  const s = tuning.speeds;
  // the band grows by scale; the cap is canterMax of the given tuning (with Kraftfutter already scaled)
  if (element.kind === 'cross') return { min: b.crossMin * scale, max: b.crossMax * scale };
  const min = Math.max(
    s.canterMin * scale,
    (b.base + b.perHeight * element.height + b.perSpread * (element.spread || 0)) * scale,
  );
  return { min, max: Math.min(s.canterMax, min + b.width * scale) };
}

/** Minimum speed for a self jump at the last takeoff point (rule 20). */
export function selfMinSpeed(element, tuning) {
  const b = tuning.jump.speedBand;
  const scale = b.scale ?? 1;
  if (element.kind === 'cross') return b.crossSelfMin * scale;
  return speedBand(element, tuning).min - b.selfMargin * scale;
}

/** Angle tolerance of the safe core (rad). */
export function safeAngle(element, tuning) {
  const a = tuning.jump.safeAngle;
  return a.base - a.perDifficulty * difficultyOf(element, tuning);
}

/** Half time window of the takeoff zone (s). */
export function zoneWindow(element, tuning) {
  const w = tuning.jump.window;
  if (element.kind === 'cross') return w.cross;
  const v =
    w.base -
    w.perHeight * Math.max(0, element.height - w.heightRef) -
    w.perSpread * (element.spread || 0);
  return Math.max(w.min, v);
}

/**
 * Takeoff zone and reach in m before the leading edge:
 * reach > far > near > lastPoint > 0. Depends on kind, height, spread and speed.
 */
export function zoneForElement(element, speed, tuning) {
  const j = tuning.jump;
  const z = j.zone;
  const v = Math.max(speed || 0, z.minSpeed);
  const center = Math.max(
    z.minCenter,
    z.base +
      z.perHeight * element.height +
      z.perSpread * (element.spread || 0) +
      z.perSpeed * (v - z.speedRef),
  );
  const half = zoneWindow(element, tuning) * v;
  const far = center + half;
  const near = Math.max(z.minNear, center - half);
  const lastPoint = Math.min(
    near * j.lastPoint.maxShareOfNear,
    Math.max(j.lastPoint.min, near - j.lastPoint.lead * v),
  );
  const reach = far + Math.max(j.reachMin, j.reachLead * v);
  return { far, near, lastPoint, reach, center };
}

/**
 * Knockdown risk of a takeoff (rules 15, 18, 19, 20).
 * In the safe core (gait ok, angle ≤ tolerance, speed in target range, distance in the zone)
 * it is exactly 0. Outside it rises monotonically with every deviation, scaled by difficulty.
 * A self jump (self) always carries an additional base risk.
 */
export function takeoffRisk(element, { gait, speed, distance, angle, self = false }, tuning) {
  const r = tuning.jump.risk;
  if (!gaitAllows(element, gait) || angle > tuning.jump.maxAngle) return r.max;
  const zone = zoneForElement(element, speed, tuning);
  const band = speedBand(element, tuning);
  const difficulty = difficultyOf(element, tuning);
  const severity = r.severityBase + r.severityGain * difficulty;
  // the deviation counts relative to the band: with Kraftfutter the band grows by its scale, so the
  // same share of the band above or below it gives the same risk (full speed is not punished)
  const dv = Math.max(0, band.min - speed, speed - band.max) / (tuning.jump.speedBand.scale ?? 1);
  const dd = Math.max(0, zone.near - distance, distance - zone.far);
  const da = Math.max(0, angle - safeAngle(element, tuning)) / DEG;
  const parts = [r.perSpeed * dv, r.perDistance * dd, r.perDegree * da].map((p) =>
    Math.min(r.factorCap, severity * p),
  );
  if (self) parts.push(Math.min(r.factorCap, r.selfBase + r.selfPerDifficulty * difficulty));
  let clean = 1;
  for (const p of parts) clean *= 1 - p;
  return Math.min(r.max, 1 - clean);
}

/**
 * Would a Space take-off a little closer than `horse` is now still be clean, for the knock number
 * `u` rolled in the approach (the take-off knocks when `u < risk`, rule 18)? The view uses it to
 * place the forefeet off the pole only while the jump stays clean (rule 23). It looks
 * `stride.lookahead` seconds ahead, never past the last take-off point (there it is the risk of the
 * self-jump).
 */
export function cleanAhead(element, { gait, speed, distance, angle }, u, tuning) {
  const zone = zoneForElement(element, speed, tuning);
  const ahead = distance - tuning.jump.stride.lookahead * Math.abs(speed);
  // at the last take-off point the horse that is not asked jumps by itself (rule 20): that risk
  const self = ahead <= zone.lastPoint;
  const d = Math.max(zone.lastPoint, ahead);
  return u >= takeoffRisk(element, { gait, speed, distance: d, angle, self }, tuning);
}

/**
 * Which pair of legs touches the pole on a knockdown (rule 23): a takeoff at or before the zone
 * center is too close (the forelegs strike), a takeoff beyond it is too far (the hind legs trail
 * into the pole). Deterministic, no random draw.
 */
export function contactGroup(takeoffDistance, zone) {
  return takeoffDistance <= zone.center ? 'front' : 'hind';
}

/**
 * Share (0..1) of the jump at which the touching hooves reach the falling pole at `railU`.
 * The fore hooves are contact.frontLead ahead of the reference point, the hind hooves
 * contact.hindLag behind it; `u0`/`uEnd` are the along positions of the reference point at the
 * start and the end of the jump (it moves linearly between them). A pole beyond the landing
 * falls at the landing (1), one before the start at once (0). The hooves are offset along the
 * body, which an angled approach turns by `angle` (rad) against the jump axis: along the axis
 * the offset counts by cos(angle).
 */
export function contactShare(group, { railU, u0, uEnd, angle = 0 }, T) {
  const c = T.jump.contact;
  const k = Math.cos(angle);
  const u = group === 'front' ? railU - c.frontLead * k : railU + c.hindLag * k;
  return Math.min(1, Math.max(0, (u - u0) / (uEnd - u0)));
}

/**
 * When and where the touching hooves meet the falling pole: `share` of the jump and `offset` of
 * the hooves from the reference point (fore: ahead, hind: behind). The legs need contact.minDelay
 * seconds to get to the pole after the take-off starts, so a contact that the geometry puts into
 * the first instants (a very close take-off) waits for that time; the chest is past the pole by
 * then and the hooves trail behind it, still at the pole, but by contact.maxTrail at most (a
 * foreleg does not trail further under the body): if the wait would let them trail further, the
 * pole falls earlier, when they are maxTrail behind. `duration` (s) is the time of the whole
 * jump; `angle` as in contactShare. `offset` is in body units (m along the horse).
 */
export function contactMoment(group, { railU, u0, uEnd, duration, angle = 0 }, T) {
  const c = T.jump.contact;
  const k = Math.cos(angle);
  const raw = contactShare(group, { railU, u0, uEnd, angle }, T);
  const wait = Math.min(1, c.minDelay / Math.max(duration, 1e-6));
  const limit = (railU + c.maxTrail * k - u0) / (uEnd - u0);
  const earliest = Math.max(0, Math.min(wait, limit));
  if (raw >= earliest) {
    return { share: raw, offset: group === 'front' ? c.frontLead : -c.hindLag };
  }
  return { share: earliest, offset: (railU - (u0 + earliest * (uEnd - u0))) / k };
}

/** Phase and progress (0..1 within the phase) at a share of the whole jump. */
export function jumpPhase(share, flight) {
  if (share < flight.takeoffShare)
    return { phase: 'takeoff', progress: share / flight.takeoffShare };
  if (share < 1 - flight.landingShare) {
    return {
      phase: 'flight',
      progress: (share - flight.takeoffShare) / (1 - flight.takeoffShare - flight.landingShare),
    };
  }
  return { phase: 'landing', progress: (share - (1 - flight.landingShare)) / flight.landingShare };
}

/** Poles of an element with their local position along n (rail 0 at −spread/2). */
export function railLayout(element) {
  if (element.kind === 'oxer') {
    const hs = (element.spread || 0) / 2;
    return [
      { rail: 0, along: -hs },
      { rail: 1, along: hs },
    ];
  }
  return [{ rail: 0, along: 0 }];
}

/**
 * Half extent of the blocked area (local) that the horse may not enter without jumping.
 * `alongMargin` is the distance kept before/behind the poles (front margin by default).
 */
export function blockExtents(element, tuning, alongMargin = tuning.horse.frontMargin) {
  return {
    along: (element.spread || 0) / 2 + alongMargin,
    across: POLE_LENGTH / 2 + STAND_WIDTH + tuning.horse.halfWidth,
  };
}

/**
 * Landing distance behind the rear pole. A clean jump lands far enough behind it for the hind legs
 * and the tail to be past the pole before the body is low (`landMin`, rule 23); a knocked jump
 * keeps the shorter `landMinKnocked`, the geometry its contact moments are measured for. Not when
 * a pole stays up behind the one that falls (`standingBehind`, the front pole of an oxer): the
 * horse must clear it like a clean jump does.
 */
export function landingDistance(
  element,
  takeoffDistance,
  tuning,
  knocked = false,
  standingBehind = false,
) {
  const f = tuning.jump.flight;
  return clamp(
    f.landBase + f.landPerTakeoff * takeoffDistance + f.landPerHeight * element.height,
    knocked && !standingBehind ? f.landMinKnocked : f.landMin,
    f.landMax,
  );
}

/**
 * The standing poles of the elements around the horse, as the view needs them to keep legs and
 * tail out of them (rule 23): `along` = distance of the pole from the horse's reference point in
 * the direction it faces (m along the body; negative: the pole is behind it), `top` of the pole,
 * `rail` and `elementId`. Only poles within `clearance.lookBehind`..`clearance.lookAhead` of an
 * element the horse faces across (not one it rides along) and that stand (`isUp(elementId, rail)`)
 * are listed, nearest first.
 */
export function nearbyPoles(elements, horse, isUp, tuning) {
  const c = tuning.jump.clearance;
  const f = forwardOf(horse.heading);
  const out = [];
  for (const el of elements) {
    const n = axisOf(el);
    const fAlong = f.x * n.x + f.z * n.z;
    if (Math.abs(fAlong) < c.minCos) continue;
    const local = toLocal(el, horse.x, horse.z);
    if (Math.abs(local.across) > POLE_LENGTH / 2 + c.sideMargin) continue;
    const sign = Math.sign(fAlong);
    for (const r of railLayout(el)) {
      if (!isUp(el.id, r.rail)) continue;
      const along = ((r.along - local.along) * sign) / Math.abs(fAlong);
      if (along > c.lookAhead || along < -c.lookBehind) continue;
      out.push({ along, top: el.height, rail: r.rail, elementId: el.id });
    }
  }
  return out.sort((a, b) => a.along - b.along);
}
