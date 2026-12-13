// The horses on the pasture (STA-033a, rules 42, 44 and 45; docs/specs/pferdestall/STA-033-koppel.md):
// the horses of the stable that stand outside, with the movement of pasture-motion.js and the postures
// of the horse model (graze, walk, turn, the head at the trough).
//
//   createPastureHorses({ level, release, makeHorse, rng }) → pasture
//   pasture.group                   the horses (one object for the scene)
//   pasture.set(entries)            the horses on the pasture: [{ box, appearance: { size, coat, marking }, blanket }];
//                                   a new one comes to a free place, one that is not listed leaves, a listed one
//                                   keeps its place and takes the new look (more than 8, or no free place: left out)
//                                   an entry with `rollAtS` (seconds) plans a roll of a new horse at that time (the test page)
//   pasture.set(entries, { keep })  as above; the horses of the boxes in `keep` (an iterable) stay even when they are not listed
//                                   (a horse that is in a pass through its paddock door, STA-033b)
//   pasture.putAt(entry, pose, walkTo)   STA-033b: a horse that comes through its paddock door: at `pose` (the object origin
//                                   { x, z, heading }), walking on to `walkTo` { x, z } (a body centre); false when
//                                   the box has a horse already
//   pasture.call(box, point) / .called(box) / .jump(box, point)   STA-033b: the horse is called to the body centre `point`
//                                   (at the pace of the lead) / has arrived / is there at once
//   pasture.take(box)               the horse leaves the pasture: { appearance, blanket, pose } (pose: the origin now)
//   pasture.look(box)               { appearance, blanket } of the horse of a box, or null
//   pasture.boxes() / .horse(box)   the boxes on the pasture, the horse of a box (or null)
//   pasture.agent(box)              its movement { x, z, heading, activity, ... } (see pasture-motion.js)
//   pasture.setLevel(level)         the detail of the horses follows pastureTier of stable-lod.js
//   pasture.setShown(on)            draws the horses or not (the group and the movement go on)
//   pasture.cull(view)              view null: every horse is drawn; { frustum, allowance }: only the horses that
//                                   the frustum (three.js Frustum) touches are drawn, as long as their triangles
//                                   stay within `allowance` (STA-033a: the picture from the yard stays within
//                                   its limit). A horse that is drawn keeps its place first (no popping), then
//                                   the nearest ones that are in the picture, then the others; a horse that is
//                                   not drawn is not animated
//   pasture.update(dt, eye, viewOf) the movement, the postures and the tiers; `eye` { x, z } is the camera
//                                   (the nearest horses are drawn best); the horses from rank 4 on are
//                                   animated every other frame on every level; `viewOf` (optional) returns the
//                                   view for `cull` and is called once the tiers of this frame are set, so the
//                                   triangles that `cull` counts are the ones that are drawn
//   pasture.debug()                 [{ box, size, x, z, heading, activity, lying, tier, detail, halfRate, halter, saddled,
//                                   blanketVisible, drawn }] for the tests and the test page
//   pasture.dispose()
//
// The horses are care horses (the same shader program as in the boxes). They wear no halter and no
// saddle; a blanket that lies on a horse stays on (R42). They are never calm (R45): every behaviour
// shows on every level. Pony and horse behave the same; the pony only drinks a little lower.
import * as THREE from 'three';
import { releaseNow } from '../resilience.js';
import { createGeometryCache } from '../horse/geometry-cache.js';
import { GRAZING } from '../horse/grazing-logic.js';
import { horseTriangles } from '../horse/render-metrics.js';
import { createHorse } from '../horse/index.js';
import { createRng } from '../textures.js';
import { createHerd } from './pasture-motion.js';
import { pastureTier } from './stable-lod.js';

/** The most horses on the pasture: the boxes of the stable. */
export const PASTURE_CAPACITY = 8;
// the sphere that holds a horse for the frustum test: the body centre, a little more than its half length
const HORSE_CENTRE_Y = 1.0;
const HORSE_RADIUS = 1.7;
const CENTRE = new THREE.Sphere(new THREE.Vector3(), HORSE_RADIUS);
const POINT = new THREE.Vector3();

/**
 * The state that the horse model is updated with: the gait follows the speed (a play: trot and canter), the
 * head the graze value, the buck of a play is a hop with its height.
 */
function stateOf(agent) {
  return {
    gait: agent.gait,
    speed: agent.speed,
    turnRate: agent.turnRate,
    graze: agent.graze,
    y: agent.y,
    jump: null,
    hop: agent.hop,
    refusal: null,
  };
}

export function createPastureHorses({
  level: level0 = 'low',
  release = releaseNow,
  makeHorse = createHorse,
  rng = createRng(33),
} = {}) {
  let level = level0;
  let frame = 0;
  let eye = null;
  const group = new THREE.Group();
  group.name = 'pasture-horses';
  const cache = createGeometryCache({ release, retain: true });
  const herd = createHerd({ count: 0, rng });
  const horses = new Map(); // box → { box, raw, agent, blanket, tier, detail, halfRate, head, owed }

  function create(entry, spawn = null) {
    const agent = spawn
      ? spawn()
      : herd.add(entry.appearance.size, { rollAtS: entry.rollAtS ?? null });
    if (!agent) return null;
    const { tier, detail } = pastureTier({ level, rank: horses.size });
    const raw = makeHorse({
      size: entry.appearance.size,
      coat: entry.appearance.coat,
      marking: entry.appearance.marking,
      quality: detail,
      tier,
      geometryCache: cache,
      cull: true,
      rider: false,
      tack: false,
      care: true,
      castShadow: false,
      seed: 200 + entry.box,
      release,
    });
    raw.object.name = `pasture-horse-${entry.box}`;
    raw.setCare({ head: null, eating: false, hoof: null });
    group.add(raw.object);
    const made = {
      box: entry.box,
      raw,
      agent,
      blanket: false,
      tier,
      detail,
      halfRate: false,
      head: null,
      doze: false,
      groom: 0,
      lying: false,
      owed: 0,
      drawn: true,
      look: null,
    };
    horses.set(entry.box, made);
    return made;
  }

  function look(made, entry) {
    const a = entry.appearance;
    if (a.size !== made.raw.size) {
      made.raw.setAppearance({ size: a.size });
      made.agent.size = a.size === 'pony' ? 'pony' : 'horse';
    }
    made.raw.setAppearance({ coat: a.coat, marking: a.marking });
    made.look = { appearance: { size: a.size, coat: a.coat, marking: a.marking } };
    const blanket = Boolean(entry.blanket);
    if (blanket !== made.blanket) {
      made.blanket = blanket;
      made.raw.setBlanket(blanket);
    }
  }

  function remove(box) {
    const made = horses.get(box);
    if (!made) return;
    horses.delete(box);
    herd.remove(made.agent);
    made.raw.dispose();
  }

  /** The object of a horse stands on the ground a little ahead of its body centre. */
  function place(made) {
    const a = made.agent;
    const x = a.x + Math.sin(a.heading) * GRAZING.bodyOffset;
    const z = a.z + Math.cos(a.heading) * GRAZING.bodyOffset;
    // the height: a buck lifts the horse; a lying horse sets its own (it rests on the ground)
    made.raw.object.position.x = x;
    made.raw.object.position.z = z;
    if (!a.lying) made.raw.object.position.y = a.y;
    made.raw.object.rotation.set(0, a.heading, 0);
  }

  /** See the header: which horses are drawn. */
  function cull(view = null) {
    const list = [...horses.values()];
    if (!view) {
      for (const made of list) made.drawn = true;
    } else {
      const { frustum, allowance = Infinity } = view;
      // the horses that the frustum touches, with the rank of their claim: a horse that is drawn keeps its
      // place before a new one comes in (no popping), one that is in the picture before one that is only
      // touched at its edge; so a horse that the budget forces out goes while it is off the screen
      const near = [];
      for (const made of list) {
        const { x, z } = made.agent;
        CENTRE.center.set(x, HORSE_CENTRE_Y, z);
        const touched = !frustum || frustum.intersectsSphere(CENTRE);
        const inside =
          touched && (!frustum || frustum.containsPoint(POINT.set(x, HORSE_CENTRE_Y, z)));
        near.push({ made, touched, claim: (made.drawn ? 0 : 2) + (inside ? 0 : 1) });
      }
      for (const made of list) made.drawn = false;
      const d = (made) => (eye ? Math.hypot(made.agent.x - eye.x, made.agent.z - eye.z) : 0);
      near.sort((p, q) => p.claim - q.claim || d(p.made) - d(q.made) || p.made.box - q.made.box);
      let left = allowance;
      for (const { made, touched } of near) {
        if (!touched) continue;
        const cost = horseTriangles({
          size: made.raw.size,
          tier: made.tier,
          detail: made.detail,
          blanket: made.blanket,
        });
        if (cost <= left) {
          made.drawn = true;
          left -= cost;
        }
      }
    }
    for (const made of list) made.raw.object.visible = made.drawn;
  }

  /** The ranks by the distance to the camera (0: the nearest), and the tier of each horse. */
  function retier() {
    const list = [...horses.values()];
    if (eye) {
      const d = (made) => Math.hypot(made.agent.x - eye.x, made.agent.z - eye.z);
      list.sort((p, q) => d(p) - d(q) || p.box - q.box);
    } else list.sort((p, q) => p.box - q.box);
    list.forEach((made, rank) => {
      const { tier, detail, halfRate } = pastureTier({ level, rank });
      made.halfRate = halfRate;
      if (made.detail !== detail || made.tier !== tier) {
        made.detail = detail;
        made.tier = tier;
        made.raw.setQuality(detail);
        made.raw.setTier(tier);
      }
    });
  }

  /** The care posture of a horse: the head at the trough, a doze, a groom, the pose of a lying horse. */
  function pose(made) {
    const a = made.agent;
    const want = {
      head: a.activity === 'drink' ? 'trough' : null,
      doze: a.doze,
      groom: a.groomSide,
    };
    if (want.head !== made.head || want.doze !== made.doze || want.groom !== made.groom) {
      made.head = want.head;
      made.doze = want.doze;
      made.groom = want.groom;
      made.raw.setCare({ head: want.head, eating: false, doze: want.doze, groom: want.groom });
    }
    // the lying pose is given every frame while it lasts, and once more (null) when it is over
    if (a.lying || made.lying) {
      made.raw.setLying(a.lying);
      made.lying = Boolean(a.lying);
    }
  }

  const pasture = {
    group,
    set(entries, { keep = [] } = {}) {
      const kept = new Set(keep);
      const wanted = new Set([...entries.map((e) => e.box), ...kept]);
      for (const box of [...horses.keys()]) if (!wanted.has(box)) remove(box);
      for (const entry of entries.slice(0, PASTURE_CAPACITY)) {
        if (kept.has(entry.box) && horses.has(entry.box)) continue;
        const made = horses.get(entry.box) ?? create(entry);
        if (made) look(made, entry);
      }
      retier();
      for (const made of horses.values()) place(made);
    },
    putAt(entry, pose, walkTo = null) {
      if (horses.has(entry.box) || horses.size >= PASTURE_CAPACITY) return false;
      const centre = {
        x: pose.x - Math.sin(pose.heading) * GRAZING.bodyOffset,
        z: pose.z - Math.cos(pose.heading) * GRAZING.bodyOffset,
        heading: pose.heading,
      };
      const made = create(entry, () => herd.addAt(centre, entry.appearance.size, walkTo));
      if (!made) return false;
      look(made, entry);
      retier();
      place(made);
      return true;
    },
    call(box, point) {
      const made = horses.get(box);
      if (made) herd.call(made.agent, point);
    },
    called: (box) => {
      const made = horses.get(box);
      return made ? herd.called(made.agent) : false;
    },
    jump(box, point) {
      const made = horses.get(box);
      if (!made) return;
      herd.jump(made.agent, point);
      place(made);
    },
    take(box) {
      const made = horses.get(box);
      if (!made) return null;
      place(made);
      const o = made.raw.object;
      const taken = {
        appearance: { ...made.look.appearance },
        blanket: made.blanket,
        pose: { x: o.position.x, z: o.position.z, heading: made.agent.heading },
      };
      remove(box);
      return taken;
    },
    look: (box) => {
      const made = horses.get(box);
      return made ? { appearance: { ...made.look.appearance }, blanket: made.blanket } : null;
    },
    boxes: () => [...horses.keys()].sort((a, b) => a - b),
    horse: (box) => horses.get(box)?.raw ?? null,
    agent: (box) => horses.get(box)?.agent ?? null,
    setLevel(next) {
      level = next;
      retier();
    },
    setShown(on) {
      group.visible = Boolean(on);
    },
    cull,
    update(dt, camera = null, viewOf = null) {
      frame += 1;
      if (camera) eye = { x: camera.x, z: camera.z };
      herd.step(dt);
      for (const made of horses.values()) place(made);
      // not drawn: the movement goes on, the horses are not animated
      if (!group.visible) return;
      retier();
      // the horses are culled with their tiers of this frame (the cost of a horse follows its tier)
      if (viewOf) cull(viewOf());
      for (const made of horses.values()) {
        if (!made.drawn) continue;
        pose(made);
        made.owed += dt;
        if (!made.halfRate || frame % 2 === 0) {
          made.raw.update(made.owed, stateOf(made.agent));
          made.owed = 0;
        }
      }
    },
    debug() {
      return [...horses.values()]
        .sort((p, q) => p.box - q.box)
        .map((made) => {
          const state = made.raw.careState();
          const { agent } = made;
          return {
            box: made.box,
            size: made.raw.size,
            x: agent.x,
            z: agent.z,
            heading: agent.heading,
            activity: agent.activity,
            lying: Boolean(agent.lying),
            tier: made.raw.tier,
            detail: made.detail,
            halfRate: made.halfRate,
            halter: made.raw.gearState().halter,
            saddled: state.tack > 0,
            blanketVisible: state.blanketVisible,
            drawn: made.drawn,
          };
        });
    },
    dispose() {
      for (const box of [...horses.keys()]) remove(box);
      group.removeFromParent();
      cache.dispose();
    },
  };
  return pasture;
}
