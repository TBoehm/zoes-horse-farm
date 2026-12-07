// The split of the neck angles over the three neck bones (STA-011): one place for index.js (which puts
// the angles on the bones), care-solve.js (which finds the pose of the head) and care-motion.js (which
// plays it). Pure numbers: no three.js, no DOM.
import { neckCarriage } from './motion.js';

/** Share of the halt posture and of the standing neck pose that each neck bone takes (sums to 1). */
export const NECK_POSE_SPLIT = Object.freeze([0.3, 0.35, 0.35]);
/** Share of the care pitch (lowering) per neck bone (sums to 1): the root pitches most. */
export const NECK_PITCH_SPLIT = Object.freeze([0.5, 0.33, 0.17]);
/** Share of the care yaw per neck bone (sums to 1): the end of the neck turns most. */
export const NECK_YAW_SPLIT = Object.freeze([0.2, 0.35, 0.45]);
/** The halt posture of the three neck bones (rad): neckCarriage at a halt, shared by the pose split. */
export const HALT_NECK = Object.freeze(
  NECK_POSE_SPLIT.map(
    (share) => share * neckCarriage({ halt: 1, walk: 0, trot: 0, canter: 0, back: 0 }),
  ),
);
