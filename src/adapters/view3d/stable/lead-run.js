// The leader on the whole run of a wash or a move-in (STA-028). Pure: no three.js, no DOM.
//
//   leadRun(plan, box, { entry })   the way of the leader in plan time `s`: before the plan she comes
//                                   through the door to the shoulder of the horse (`entry`, the horse
//                                   stands), after it she leaves through the door and the aisle
//     .entryS                       seconds before s = 0 that the entry takes (0 without `entry`)
//     .exitS                        seconds after the end of the plan that the exit takes
//     .doorOutS                     seconds after the end of the plan at which she has passed the door
//     .at(s)                        { x, z, heading } at plan time s, from -entryS to duration + exitS
//
// In the plan she is where leaderTrack (lead-figure.js) puts her. Before and after it she walks a
// straight way through the door of the box (the middle of the door, 0.45 m on each side of the front)
// between the shoulder of the horse and a point in the aisle towards the entrance (2.4 m from the door,
// out of the picture of the camera in front of the box), at the walking pace.
import { doorPoint, leaderTrack } from './lead-figure.js';
import { boxLayout } from './layout.js';
import { sampleWalk } from './walk-path.js';

/** The pace of the leader when she comes or goes (m/s): a little under the pace of the led horse. */
export const COME_GO_SPEED = 1.5;
/** Seconds that she needs at least (a very short way still takes this long). */
const MIN_S = 1.2;
/** How far from the door the aisle point lies (m, towards the entrance) and the aisle line. */
const AISLE_REACH_M = 2.4;
const AISLE_Z = 2.0;
/** The points just in front of and behind the front wall of the box (m from the door plane). */
const DOOR_MARGIN_M = 0.45;
/** She turns to the heading of the horse over the last metres of her entry. */
const TURN_M = 0.5;

const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** A way of straight pieces walked at `speed`: { length, at(d) } with the heading of the piece. */
function polyline(points, speed) {
  const pieces = [];
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-9) continue;
    pieces.push({ a, b, len, start: length, heading: Math.atan2(b.x - a.x, b.z - a.z) });
    length += len;
  }
  return {
    length,
    seconds: Math.max(MIN_S, length / speed),
    at(d) {
      const k = Math.min(Math.max(d, 0), length);
      const piece = pieces.find((p) => k <= p.start + p.len) ?? pieces.at(-1);
      const u = (k - piece.start) / piece.len;
      return {
        x: lerp(piece.a.x, piece.b.x, u),
        z: lerp(piece.a.z, piece.b.z, u),
        heading: piece.heading,
      };
    },
  };
}

export function leadRun(plan, box, { entry = false } = {}) {
  const size = plan.size;
  const door = doorPoint(box);
  const cx = boxLayout(box).center.x;
  const track = leaderTrack((t) => sampleWalk(plan, t), plan.duration, size, door);
  const out = { x: cx, z: DOOR_MARGIN_M };
  const inn = { x: cx, z: -DOOR_MARGIN_M };
  const aisle = { x: Math.max(-1.0, cx - AISLE_REACH_M), z: AISLE_Z };

  const first = track.at(0);
  const last = track.at(plan.duration);
  const comeIn = polyline([aisle, out, inn, first], COME_GO_SPEED);
  const goOut = polyline([last, inn, out, aisle], COME_GO_SPEED);
  const outAt = Math.hypot(inn.x - last.x, inn.z - last.z) + DOOR_MARGIN_M * 2;
  const entryS = entry ? comeIn.seconds : 0;
  const exitS = goOut.seconds;
  const doorOutS = Math.min(exitS, (outAt / goOut.length) * exitS + 0.1);

  // walking along a way of length L in `seconds` at a steady pace: the distance is a share of L
  const along = (way, seconds, u) => way.at((u / seconds) * way.length);
  const turned = (p, heading, distanceLeft) => {
    const k = Math.min(Math.max(1 - distanceLeft / TURN_M, 0), 1);
    return { ...p, heading: p.heading + wrap(heading - p.heading) * k };
  };

  return {
    entryS,
    exitS,
    doorOutS,
    at(s) {
      if (s < 0) {
        if (!entry) return first;
        const u = Math.max(0, s + entryS);
        const p = along(comeIn, entryS, u);
        return turned(p, first.heading, comeIn.length - (u / entryS) * comeIn.length);
      }
      if (s <= plan.duration) return track.at(s);
      const u = Math.min(s - plan.duration, exitS);
      const p = along(goOut, exitS, u);
      // she leaves the horse looking where she goes
      return p;
    },
  };
}
