// The leader on the whole run of a dry walk, a wash or a move-in (STA-028, STA-029). Pure: no three.js, no DOM.
//
//   leadRun(plan, box, { entry })   the way of the leader in plan time `s` (0 .. plan.duration): the
//                                   run lasts as long as the plan, the entry and the exit are part
//                                   of it (rules 22 and 38: the durations stay)
//     .entryS, .exitS               0: nothing is added before or after the plan
//     .tailS                        seconds after the plan that she still walks out of the picture
//     .comeS                        seconds at the start by which she is at her place by the horse (0
//                                   without `entry`: she is there from the start); the dry walk has the
//                                   horse stand that long (plan.startHoldS), so the halter is on when it goes
//     .halterOnAt                   plan time at which the halter is fully on (dry walk; 0 without a hold)
//     .goAt                         plan time at which she takes the halter off and goes
//     .ropeOffAt                    plan time at which she lets go of the rope (the halter is off)
//     .doorOutAt                    plan time at which she has passed the door on her way out
//     .ropeOnAt                     plan time from which the rope is drawn (`stay`; else from the halter)
//     .haltered                     the halter is on all the time (the lead to the gate, `stay`: she stays at the end)
//     .at(s)                        { x, z, heading } at plan time s
//
// In the plan she is where leaderTrack (lead-figure.js) puts her. At the start (wash) she is in the
// door and walks to the horse (the follower of the track keeps her out of its body); at the end she takes the halter off, goes through the door and a
// little way into the aisle, all at a walking pace (at most TRACK_MAX_SPEED).
import { STEP_OFF_EARLY_S, doorPoint, leaderTrack } from './lead-figure.js';
import { boxLayout } from './layout.js';
import { sampleWalk } from './walk-path.js';

/** Seconds that the entry takes (the wash) and that the exit takes, with the halter off first. */
export const COME_S = 1.5;
export const GO_S = 2.3;
/** Seconds at the start of the exit in which she takes the halter off, standing at her place. */
export const UNHALTER_S = 0.5;
/** The points just in front of and behind the front wall of the box (m from the door plane). */
const DOOR_MARGIN_M = 0.45;
/**
 * Where she ends: out of the picture of the aisle camera (a person near the door is in it, see
 * lead-run.test.js): this far to the side (towards the middle of the aisle) and into the aisle (m).
 */
const AISLE_SIDE_M = 2.2;
const AISLE_M = 1.8;
/**
 * Seconds after the end of the plan that she still walks out of the picture (sequences.js: the run
 * itself ends with the plan, she cannot leave the box before the horse has passed her).
 */
const TAIL_S = 1.8;

/**
 * The leader of the lead to the gate (STA-030, `stay`): the halter is on already; she comes through the
 * door to the shoulder (the plan holds the horse for it), goes with it to the gate and stays there with
 * the rope: nothing is taken off and she does not leave (the arena follows under a veil).
 */
function stayRun(plan, door, out) {
  const track = leaderTrack((t) => sampleWalk(plan, t), plan.duration, plan.size, door, {
    start: out,
    holdS: plan.startHoldS ?? 0,
  });
  return {
    entryS: 0,
    exitS: 0,
    tailS: 0,
    comeS: plan.startHoldS ?? 0,
    haltered: true,
    halterOnAt: 0,
    // the rope is in her hand when she steps off, a moment before the horse turns
    ropeOnAt: Math.max(0, (plan.startHoldS ?? 0) - STEP_OFF_EARLY_S),
    goAt: Infinity,
    ropeOffAt: Infinity,
    doorOutAt: plan.doorCloseAt,
    at: (s) => track.at(s),
  };
}

export function leadRun(plan, box, { entry = false, stay = false } = {}) {
  const size = plan.size;
  const door = doorPoint(box);
  const cx = boxLayout(box).center.x;
  const out = { x: cx, z: DOOR_MARGIN_M };
  const inn = { x: cx, z: -DOOR_MARGIN_M };
  const side = cx < 14 ? 1 : -1;
  const aisle = { x: cx + side * AISLE_SIDE_M, z: AISLE_M };
  if (stay) return stayRun(plan, door, out);
  const goS = Math.min(GO_S, plan.duration / 2);
  const goAt = plan.duration - goS;
  const leaveAt = goAt + Math.min(UNHALTER_S, goS / 2);
  // the wash: she is in the door at the start and walks to her place at the horse; at the end she
  // goes through the door (the follower of the track keeps her out of the body of the horse)
  const track = leaderTrack((t) => sampleWalk(plan, t), plan.duration + TAIL_S, size, door, {
    start: entry ? out : null,
    leave: { at: leaveAt, via: [inn, out, aisle] },
    holdS: entry ? (plan.startHoldS ?? 0) : 0,
  });
  let doorOutAt = plan.duration;
  for (let t = leaveAt; t <= plan.duration; t += 1 / 60) {
    if (track.at(t).z >= DOOR_MARGIN_M - 0.05) {
      doorOutAt = Math.min(plan.duration, t + 0.1);
      break;
    }
  }

  return {
    entryS: 0,
    exitS: 0,
    tailS: TAIL_S,
    comeS: entry
      ? plan.startHoldS > 0
        ? plan.startHoldS
        : Math.min(COME_S, plan.duration / 2)
      : 0,
    // the halter is fully on when she steps off, a moment before the horse turns
    halterOnAt: entry && plan.startHoldS > 0 ? plan.startHoldS - STEP_OFF_EARLY_S : 0,
    goAt,
    ropeOffAt: leaveAt,
    doorOutAt,
    at: (s) => track.at(s),
  };
}
