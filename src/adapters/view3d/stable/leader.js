// The leader of a horse (STA-028): the rider model standing on foot, one per stable scene.
//
//   createLeader({ level, release })  { object, rider, setPose, setRing, update, hands, state,
//                                       gaitPhase, setLevel, dispose }
//
// `setPose({ x, z, heading, floor? } | null)` places her (`floor`: the height of the ground under her,
// the bedding of a box; null hides her), `setRing(point | null)` is the
// ring of the halter in the world (her right hand holds the rope below it and she looks at it).
// `update(dt)` takes the way she walked since the last pose for the gait (lead-figure.js) and
// poses the model (rider.updateOnFoot); a jump of more than 1 m (a cut of the picture) is no way.
import * as THREE from 'three';
import { createRider, standingHipHeight } from '../rider.js';
import { createVertexColorMaterial } from '../horse/material.js';
import { releaseNow } from '../resilience.js';
import { createGait, leaderGait, ropeHands } from './lead-figure.js';

/** The eyes of the leader above the ground (m) and the height of the head of the horse she looks at. */
const EYE_Y = 1.45;
/** Faster than this (m/s) the leader is not walking but jumps (a cut under the veil): no steps. */
const MAX_WALK_MPS = 4;

export function createLeader({ level = 'low', release = releaseNow } = {}) {
  // the shader program of the saddle gear (the fade at 1 draws everything): no program of its own
  const fade = { uFade: { value: 1 }, uBridle: { value: 1 } };
  const rider = createRider({
    onFoot: true,
    quality: level,
    release,
    material: (l) => createVertexColorMaterial(l, 0.7, { fade }),
    // small in the picture of the stable: the medium level draws the figure of the low level, so that
    // the stable with eight horses, the yard and the led run stay within the triangles of the level
    detail: (l) => (l === 'medium' ? 'low' : l),
  });
  const object = new THREE.Group();
  object.name = 'stable-leader';
  object.add(rider.object);
  // the stable has no shadow maps: she never casts one, whatever the level of the rider says
  const noShadow = () =>
    rider.object.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
  noShadow();
  object.visible = false;
  rider.object.position.set(0, 0, 0);
  const root = rider.object;
  let pose = null;
  let last = null;
  let travelled = 0;
  let ring = null;
  const gait = createGait();
  let hand = { right: { x: 0, y: 1, z: 0 }, left: { x: 0, y: 1, z: 0 } };
  const rest = {
    hipBob: 0,
    feet: { left: { x: 0.1, y: 0, z: 0 }, right: { x: -0.1, y: 0, z: 0 } },
    hands: null,
    look: { yaw: 0, pitch: 0 },
  };

  const toLocal = (p) => {
    const dx = p.x - pose.x;
    const dz = p.z - pose.z;
    const c = Math.cos(pose.heading);
    const s = Math.sin(pose.heading);
    return { x: dx * c - dz * s, y: p.y, z: dx * s + dz * c };
  };

  return {
    object,
    rider,
    setPose(next) {
      if (!next) {
        pose = null;
        last = null;
        object.visible = false;
        return;
      }
      if (last) travelled += Math.hypot(next.x - last.x, next.z - last.z);
      pose = { x: next.x, z: next.z, heading: next.heading, floor: next.floor ?? 0 };
      last = pose;
      object.visible = true;
    },
    setRing(point) {
      ring = point ? { x: point.x, y: point.y, z: point.z } : null;
    },
    update(dt) {
      if (!pose) return;
      object.position.set(pose.x, pose.floor, pose.z);
      object.rotation.y = pose.heading;
      root.position.y = standingHipHeight();
      // only the way that she really walked counts for the steps, not a jump over a cut
      const walked = dt > 0 && travelled / dt <= MAX_WALK_MPS ? travelled : 0;
      const g = leaderGait(gait, walked, dt);
      travelled = 0;
      const world = ring ? ropeHands(pose, ring) : null;
      hand = world ?? hand;
      const local = world ? { right: toLocal(world.right), left: toLocal(world.left) } : null;
      const look = { yaw: 0, pitch: 0 };
      if (ring) {
        const r = toLocal(ring);
        look.yaw = Math.atan2(r.x, Math.max(0.05, r.z));
        look.pitch = Math.atan2(EYE_Y - ring.y, Math.hypot(r.x, r.z) || 1);
      }
      rest.hipBob = g.hipBob;
      rest.feet.left = g.left;
      rest.feet.right = g.right;
      rest.look = look;
      rest.hands = local && {
        right: local.right,
        left: { ...local.left, z: local.left.z + g.handSwing * 0.5 },
      };
      rider.updateOnFoot(dt, rest);
      object.updateMatrixWorld(true);
    },
    /** The world points of her hands as last posed (for the rope). */
    hands: () => hand,
    state: () => (pose && object.visible ? { visible: true, x: pose.x, z: pose.z } : null),
    gaitPhase: () => gait.distance / (2 * 0.65),
    setLevel(next) {
      rider.setQuality(next);
      noShadow();
    },
    dispose() {
      rider.dispose();
      object.removeFromParent();
    },
  };
}
