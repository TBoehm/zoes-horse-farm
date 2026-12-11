// The cut of walking round the horse (STA-031; docs/specs/pferdestall/STA-031-rundum-putzen.md):
// pure helpers that tell how far the cut plane is in effect and which neighbour horses stand on the
// side of the camera. No three.js, no DOM, no state; `stable-scene.js` puts the results on the
// materials and on the horses.
//
//   UNCUT_MATERIALS                the materials of the floor that the plane never cuts
//   cutEngage(yaw)                 0 on the aisle side .. 1 from a small angle on (no pop)
//   blendedCutPlane(pose, box, size, engage)   the plane in effect (three.js Plane form)
//   hiddenBoxes(pose, box, size, sizes)        the boxes whose horse stands on the camera side
import { clamp } from '../../../shared/math.js';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { cutPlane, horseCentre } from './stable-camera.js';

/** Parts of the floor (the aisle, the rubber mats) are never cut: the floor stays under the camera. */
export const UNCUT_MATERIALS = Object.freeze(['paving', 'rubber']);

/** The angle (rad) from the aisle side from which the plane is fully in effect. */
export const ENGAGE_RAD = 0.3;
/** Distance (m) behind the camera of the plane that is not in effect: it cuts nothing. */
const OFF_BEHIND_M = 0.5;
const TAU = 2 * Math.PI;

/**
 * How far the cut is in effect for a yaw: 0 on the aisle side (the picture is the close view as it
 * was, nothing is cut) up to 1 from `ENGAGE_RAD` on, smooth in between so that nothing pops.
 */
export function cutEngage(yaw) {
  const turn = ((yaw % TAU) + TAU) % TAU;
  const away = Math.min(turn, TAU - turn);
  const t = clamp(away / ENGAGE_RAD, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * The plane in effect for a camera `pose`: the plane of `cutPlane` slid from behind the camera (cuts
 * nothing, `engage` 0) to its place in front (`engage` 1). Three.js `Plane` form.
 */
export function blendedCutPlane(pose, box, size, engage) {
  const full = cutPlane(pose, box, size);
  const { normal } = full;
  const own = normal.x * pose.position.x + normal.z * pose.position.z + full.constant;
  const distance = OFF_BEHIND_M + (own - OFF_BEHIND_M) * clamp(engage, 0, 1);
  const constant = distance - (normal.x * pose.position.x + normal.z * pose.position.z);
  return { normal, constant };
}

/**
 * The boxes (other than `box`) whose horse has its middle on the camera side of the plane through
 * the nearest point of the horse (without the margin that `cutPlane` reaches into the horse): they
 * are left out of the picture. `sizes` maps a box number to the size of its horse; a box without a
 * horse (no entry) is skipped. A horse of the same row that stands beside this one, seen from the
 * aisle or the wall, is not hidden.
 */
export function hiddenBoxes(pose, box, size, sizes) {
  const plane = cutPlane(pose, box, size, 0);
  const out = [];
  for (let other = 1; other <= BOX_COUNT; other += 1) {
    const otherSize = sizes[other];
    if (other === box || !otherSize) continue;
    const c = horseCentre(other, otherSize);
    if (plane.normal.x * c.x + plane.normal.z * c.z + plane.constant < 0) out.push(other);
  }
  return out;
}
