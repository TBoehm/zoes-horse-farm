// The horses of the stable (STA-013a; docs/specs/pferdestall/STA-013a-stall-pferde-kamera.md):
// the map from the roster of the stable view to what the scene shows, and the horses themselves.
//
//   rosterTargets(boxes)        pure: the eight targets { horse | null, boxState, hay, water } of
//                               StableView.boxes (a free or missing box: no horse, clean, empty
//                               manger, little water)
//   createStableHorses({ level, release, bedHeight, makeHorse })
//     .group                    the horses and their shadow spot (one object for the scene)
//     .apply(targets)           creates, changes and removes horses; only what changed is set
//     .horse(box) / .boxes()    the StableHorse of a box (or null) / the occupied boxes
//     .setFocus(box | null), .setLevel(level)   tiers and detail by stable-lod.js
//     .update(dt)               the animation (the other horses at half rate on 'high'), shadow spots
//     .anchors(box)             { mouth, pet } in world space, or nulls for a free box
//     .admit(box, appearance, { blanket })   the horse of the box takes the look, or a new one stands there
//     .lead(box, walk | null, { pass })   STA-013b: a sample of walk-path.js puts the horse of the box on the
//                               floor of the stable and gives it that gait; null puts it back (see below).
//                               `pass` (STA-033b): the walk is a way through the paddock door; such a horse
//                               stays in the picture of the pasture view, has no shadow spot outside the wall
//     .drop(box)                STA-033b: the horse of the box leaves (it went out to the pasture); a led horse
//                               is put back first
//     .lookOf(box)              STA-033b: { appearance, blanket } of the horse of the box, or null
//     .setHalter(box, t)        STA-028: the halter of the horse of the box fades in (0..1)
//     .ring(box)                the ring of its halter in world space (the lead rope clips on), or null
//     .setHidden(boxes)         leaves these horses out (walking round a horse, STA-031)
//     .setSuppressed(on)        STA-033a: the pasture view shows no horse in the boxes (the shadow spots too)
//     .showOnly(box | null)     the horse outside the aisle: only this horse (and its shadow spot) is
//                               shown, null shows all again; a horse that is created meanwhile follows
//     .floor(box, z)            the height of the floor at z (m): the bedding of the box, 0 in the aisle
//     .setLeaderSpot(pose | null, floor)   the soft shadow spot of the leader on that floor, one instance more
//     .debug(box)               { saddled, blanketVisible, wet, hoof, dirt, sweat, size, tier, bounds }
//                               or null (dirt: the strongest dirt of a spot on the coat, 0..1; bounds:
//                               the world box { min: [x, y, z], max: [x, y, z] } of what is shown,
//                               computed only here; STA-024). `debug(box, { bounds: false })` skips it.
//     .shadow                   the instanced soft shadow spot 'stable-horse-shadow'
//     .dispose()
//
// A StableHorse wraps a horse of horse/index.js (care look on): it remembers `head`, `eating` and
// `hoof` of setCare, merges the given fields and calls the hook of the horse with the whole state
// (a calm horse gets the quiet state, its remembered values stay). setRoster never sets wetness,
// the raised hoof or the saddle.
//
// A led horse (STA-013b, lead): it takes position, heading and gait from the walk and is shown in the
// quiet care state (its remembered values come back when the walk ends); it is in full detail on every
// level and updated every frame; a new appearance of its box waits until the walk ends; a roster without
// a horse in its box does not remove it (the next roster after the walk does).
import * as THREE from 'three';
import { releaseNow } from '../resilience.js';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { createGeometryCache } from '../horse/geometry-cache.js';
import { bitRingPoint } from '../horse/geometry.js';
import { createHorse } from '../horse/index.js';
import { profileFor, restPoint } from '../horse/profile.js';
import { STABLE_LAYOUT, horsePlace } from './layout.js';
import { bodyCentre } from './walk-path.js';
import { SHADOW_TRIANGLES } from './stable-budget.js';
import { horseTier } from './stable-lod.js';

const boundsBox = new THREE.Box3();
const meshBox = new THREE.Box3();

/** The world box of everything visible under `object`: `{ min: [x, y, z], max: [x, y, z] }`. */
function worldBounds(object) {
  object.updateMatrixWorld(true);
  boundsBox.makeEmpty();
  object.traverseVisible((node) => {
    if (!node.isMesh || !node.geometry) return;
    if (node.isSkinnedMesh) {
      node.computeBoundingBox();
      meshBox.copy(node.boundingBox);
    } else {
      node.geometry.computeBoundingBox();
      meshBox.copy(node.geometry.boundingBox);
    }
    boundsBox.union(meshBox.applyMatrix4(node.matrixWorld));
  });
  if (boundsBox.isEmpty()) return { min: [0, 0, 0], max: [0, 0, 0] };
  return { min: boundsBox.min.toArray(), max: boundsBox.max.toArray() };
}

/** The quiet state that the horse is updated with: standing. */
export const HORSE_CARE_IDLE = Object.freeze({
  speed: 0,
  gait: 'halt',
  turnRate: 0,
  y: 0,
  jump: null,
  hop: null,
  refusal: null,
});
/** What the care hook of a calm horse gets: nothing to show. */
export const CALM_CARE = Object.freeze({ head: null, eating: false, hoof: null });

/**
 * The soft shadow spot: an ellipse of 2.6 x 1.0 m for a horse (a pony is smaller by the same factor
 * as its body), its middle 0.85 m behind the forefeet; alpha 0.35 in the middle, 0 at the rim.
 */
export const SHADOW_ELLIPSE = Object.freeze({
  length: 2.6,
  width: 1.0,
  behind: 0.85,
  alpha: 0.35,
  color: 0x2b2118,
  lift: 0.008,
  triangles: SHADOW_TRIANGLES,
});

/** The shadow spot of the leader: a disc of this size (m, a share of the ellipse of a horse). */
const LEADER_SPOT = Object.freeze({ scaleX: 0.38, scaleZ: 0.38 });
const SHADOW_CAPACITY = BOX_COUNT + 1;
/** A led horse whose body centre is further out than this (z, the rear wall) has no shadow spot of the box. */
const OUTSIDE_Z = -3.6;
/** The shadow spot of a led horse leaves the bedding between these body centre z (the floor of the aisle at 0). */
const SPOT_FADE_Z = Object.freeze([-0.6, 0]);
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// --- the roster → the scene -------------------------------------------------------------------

const FREE = Object.freeze({ horse: null, boxState: 'clean', hay: false, water: false });

/** The target of one occupied box. */
function targetOf(view) {
  const open = view.open ?? [];
  const hunger = open.includes('hunger');
  const thirst = open.includes('thirst');
  let head = null;
  if (hunger) head = 'manger';
  else if (thirst) head = 'trough';
  return {
    horse: {
      appearance: { size: view.size, coat: view.coat, marking: view.marking },
      dirt: { ...view.spotDirt },
      sweat: open.includes('sweaty') ? 1 : 0,
      blanket: Boolean(view.blanket),
      care: { head, eating: !hunger },
    },
    boxState: view.boxState,
    hay: !hunger,
    water: !thirst,
  };
}

/** The eight targets of `StableView.boxes`; a box without an entry or without a horse is free. */
export function rosterTargets(boxes) {
  const byBox = new Map();
  for (const entry of boxes ?? []) if (entry?.horse) byBox.set(entry.box, entry.horse);
  return Array.from({ length: BOX_COUNT }, (_, i) => {
    const view = byBox.get(i + 1);
    return view ? targetOf(view) : { ...FREE };
  });
}

// --- the stable horse -------------------------------------------------------------------------

function createStableHorse(raw) {
  const kept = { head: null, eating: false, hoof: null };
  let detail = 'low';
  let quiet = false; // led: the posture is not shown, the remembered values wait
  let eatSaved = null; // the care posture before the feeding place, while the horse is fed (STA-032b)
  const pushCare = () => raw.setCare(raw.tier === 'calm' || quiet ? { ...CALM_CARE } : { ...kept });
  return {
    get object() {
      return raw.object;
    },
    get bones() {
      return raw.bones;
    },
    get size() {
      return raw.size;
    },
    get tier() {
      return raw.tier;
    },
    get detail() {
      return detail;
    },
    setAppearance: (a) => raw.setAppearance(a),
    /** Detail level first, then the tier (the order that horse/index.js asks for). */
    setLevelAndTier(nextDetail, nextTier) {
      detail = nextDetail;
      raw.setQuality(nextDetail);
      raw.setTier(nextTier);
      pushCare();
    },
    setTier(next) {
      raw.setTier(next);
      pushCare();
    },
    /** Quiet or not: a led horse shows no care posture; the remembered values stay. */
    setQuiet(on) {
      quiet = Boolean(on);
      pushCare();
    },
    setLook: (look) => raw.setLook(look),
    setBlanket: (on) => raw.setBlanket(on),
    setTack: (t, options) => raw.setTack(t, options),
    setHalter: (t) => raw.setHalter(t),
    gearState: () => raw.gearState(),
    get halterRing() {
      return raw.halterRing;
    },
    setCare(care = {}) {
      for (const key of ['head', 'eating', 'hoof'])
        if (care[key] !== undefined) kept[key] = care[key];
      pushCare();
    },
    emote: (kind) => raw.emote(kind),
    /**
     * The horse is fed at the feeding place (STA-032b): the posture of a horse at its manger is shown
     * although it is led (not quiet), and one round of eating of `seconds` starts. Off: the posture
     * before comes back (the walk, which keeps the horse quiet, goes on).
     */
    setEating(on, seconds = 0) {
      if (on) {
        eatSaved ??= { head: kept.head, eating: kept.eating };
        kept.head = null;
        kept.eating = true;
        quiet = false;
        pushCare();
        return raw.eatFor(seconds);
      }
      if (eatSaved) {
        kept.head = eatSaved.head;
        kept.eating = eatSaved.eating;
        eatSaved = null;
        quiet = true;
        pushCare();
      }
      return 0;
    },
    careState: () => ({ ...raw.careState(), ...kept }),
    update: (dt, state = HORSE_CARE_IDLE) => raw.update(dt, state),
  };
}

// --- the shadow spot --------------------------------------------------------------------------

function shadowGeometry() {
  const { triangles, length, width, alpha, color } = SHADOW_ELLIPSE;
  const rgb = new THREE.Color(color);
  const positions = [0, 0, 0];
  const colors = [rgb.r, rgb.g, rgb.b, alpha];
  for (let i = 0; i < triangles; i += 1) {
    const a = (i / triangles) * Math.PI * 2;
    positions.push((Math.cos(a) * width) / 2, 0, (Math.sin(a) * length) / 2);
    colors.push(rgb.r, rgb.g, rgb.b, 0);
  }
  const index = [];
  for (let i = 0; i < triangles; i += 1) index.push(0, 1 + ((i + 1) % triangles), 1 + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}

// --- anchors ----------------------------------------------------------------------------------

/** The pet spot in the rest space: neck and shoulder on the left side (+x, the aisle side), at the bone neck1. */
export const PET_REST_POINT = Object.freeze([0.24, 1.32, 0.69]);

/** Mouth (middle of the two bit rings, in the frame of the head bone) and pet spot (neck bone). */
function anchorOffsets(size) {
  const profile = profileFor(size);
  const ring = (side) => new THREE.Vector3(...restPoint(profile, bitRingPoint(side).toArray()));
  const mouth = ring(1).add(ring(-1)).multiplyScalar(0.5);
  // the spot of neck and shoulder on the left side of the horse (+x, the side of the aisle)
  const pet = new THREE.Vector3(...restPoint(profile, [...PET_REST_POINT]));
  return { mouth, pet };
}

/** The sim state that a walk gives the horse: its speed, gait and turn rate, no jump. */
const ledState = (walk) => ({
  ...HORSE_CARE_IDLE,
  speed: walk.speed,
  gait: walk.gait,
  turnRate: walk.turnRate,
});

// --- the horses of the stable -----------------------------------------------------------------

export function createStableHorses({
  level: level0 = 'low',
  release = releaseNow,
  bedHeight = () => 0,
  makeHorse = createHorse,
} = {}) {
  let level = level0;
  let focusBox = null;
  let only = null; // the horse that is shown outside the aisle (showOnly), null: all
  let hidden = new Set(); // horses left out while walking round another one (setHidden, STA-031)
  let suppressed = false; // the pasture view: no horse of the boxes is shown (STA-033a)
  // a horse on its way through the paddock door is shown in the pasture view and whenever all horses are shown
  const shown = (box) => {
    if (hidden.has(box)) return false;
    if (horses.get(box)?.pass && only === null) return true;
    return !suppressed && (only === null || only === box);
  };
  let leaderSpot = null; // { x, z, heading } of the leader, or null
  let frame = 0;
  const group = new THREE.Group();
  group.name = 'stable-horses';
  const cache = createGeometryCache({ release, retain: true });
  const horses = new Map(); // box → { stable, last, owed }
  const offsets = new Map(); // size → anchor offsets

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  material.name = 'stable-horse-shadow';
  const shadow = new THREE.InstancedMesh(shadowGeometry(), material, SHADOW_CAPACITY);
  shadow.name = 'stable-horse-shadow';
  shadow.frustumCulled = false;
  shadow.count = 0;
  shadow.visible = false;
  group.add(shadow);

  const place = (box, stable) => {
    const p = horsePlace(box, stable.size);
    stable.object.position.set(p.x, 0, p.z);
    stable.object.rotation.set(0, p.heading, 0);
  };

  function retier(box, entry) {
    const { tier, detail } = horseTier({ level, box, focusBox: entry.led ? box : focusBox });
    const s = entry.stable;
    if (s.detail !== detail || s.tier !== tier) s.setLevelAndTier(detail, tier);
  }

  function create(box, target) {
    const { tier, detail } = horseTier({ level, box, focusBox });
    const raw = makeHorse({
      size: target.appearance.size,
      coat: target.appearance.coat,
      marking: target.appearance.marking,
      quality: detail,
      tier,
      geometryCache: cache,
      cull: true,
      rider: false,
      tack: false,
      care: true,
      castShadow: false,
      seed: 100 + box,
      release,
    });
    const stable = createStableHorse(raw);
    stable.setLevelAndTier(detail, tier);
    place(box, stable);
    stable.object.visible = shown(box);
    group.add(stable.object);
    const entry = { stable, raw, last: null, owed: 0, led: null, pending: null, pass: false };
    horses.set(box, entry);
    return entry;
  }

  function remove(box) {
    const entry = horses.get(box);
    if (!entry) return;
    horses.delete(box);
    entry.raw.dispose();
  }

  function sync(box, target) {
    const entry = horses.get(box) ?? create(box, target);
    const prev = entry.last;
    entry.last = target;
    const s = entry.stable;
    const a = target.appearance;
    if (entry.led) {
      entry.pending = a; // a new look waits until the walk ends
    } else {
      if (prev && a.size !== prev.appearance.size) {
        s.setAppearance({ size: a.size });
        place(box, s);
      }
      if (!prev || a.coat !== prev.appearance.coat || a.marking !== prev.appearance.marking) {
        s.setAppearance({ coat: a.coat, marking: a.marking });
      }
    }
    const look = {};
    if (!prev || JSON.stringify(prev.dirt) !== JSON.stringify(target.dirt)) look.dirt = target.dirt;
    if (!prev || prev.sweat !== target.sweat) look.sweat = target.sweat;
    if (Object.keys(look).length) s.setLook(look);
    if (!prev || prev.blanket !== target.blanket) s.setBlanket(target.blanket);
    if (!prev || prev.care.head !== target.care.head || prev.care.eating !== target.care.eating) {
      s.setCare(target.care);
    }
  }

  const api = {
    group,
    shadow,
    apply(targets) {
      for (let box = 1; box <= BOX_COUNT; box += 1) {
        const target = targets[box - 1]?.horse ?? null;
        if (target) sync(box, target);
        else if (!horses.get(box)?.led) remove(box);
      }
      writeShadow();
    },
    horse: (box) => horses.get(box)?.stable ?? null,
    setHalter(box, t) {
      horses.get(box)?.stable.setHalter(t);
    },
    /** The led horse of `box` eats (or not) at the feeding place for `seconds` (STA-032b). */
    setEating(box, on, seconds = 0) {
      return horses.get(box)?.stable.setEating(on, seconds) ?? 0;
    },
    ring(box) {
      const ring = horses.get(box)?.stable.halterRing;
      if (!ring) return null;
      ring.updateWorldMatrix(true, false);
      return ring.getWorldPosition(new THREE.Vector3());
    },
    showOnly(box) {
      only = Number.isInteger(box) ? box : null;
      for (const [b, entry] of horses) entry.stable.object.visible = shown(b);
      writeShadow();
    },
    /** The pasture view (STA-033a): no horse of the boxes is shown while it is on; off shows them again. */
    setSuppressed(on) {
      const next = Boolean(on);
      if (next === suppressed) return;
      suppressed = next;
      for (const [b, entry] of horses) entry.stable.object.visible = shown(b);
      writeShadow();
    },
    /** Leaves the horses of `list` (box numbers) out of the picture; an empty list shows all again. */
    setHidden(list) {
      const next = new Set(list);
      if (next.size === hidden.size && [...next].every((b) => hidden.has(b))) return;
      hidden = next;
      for (const [b, entry] of horses) entry.stable.object.visible = shown(b);
      writeShadow();
    },
    floor: (box, z) => bedHeight(box) * (1 - smoothstep(...SPOT_FADE_Z, z)),
    setLeaderSpot(pose, floor = 0) {
      leaderSpot = pose ? { x: pose.x, z: pose.z, heading: pose.heading, floor } : null;
      writeShadow();
    },
    boxes: () => [...horses.keys()].sort((a, b) => a - b),
    setFocus(box) {
      focusBox = Number.isInteger(box) ? box : null;
      for (const [b, entry] of horses) retier(b, entry);
    },
    /**
     * A horse comes into a box (the move-in): the horse of the box takes the appearance, or a new one
     * stands there without needs (clean, dry, no blanket, head up, eating). Returns the stable horse.
     */
    admit(box, appearance, { blanket = false } = {}) {
      const have = horses.get(box);
      if (have) {
        const s = have.stable;
        if (appearance.size !== s.size) s.setAppearance({ size: appearance.size });
        s.setAppearance({ coat: appearance.coat, marking: appearance.marking });
        have.last = { ...have.last, appearance: { ...appearance } };
        if (have.last.blanket !== blanket) {
          s.setBlanket(blanket);
          have.last.blanket = blanket;
        }
        return s;
      }
      const target = {
        appearance: { ...appearance },
        dirt: {},
        sweat: 0,
        blanket,
        care: { head: null, eating: true },
      };
      const entry = create(box, target);
      entry.last = target;
      entry.stable.setCare(target.care);
      if (blanket) entry.stable.setBlanket(true);
      return entry.stable;
    },
    lookOf(box) {
      const entry = horses.get(box);
      if (!entry?.last) return null;
      return { appearance: { ...entry.last.appearance }, blanket: Boolean(entry.last.blanket) };
    },
    drop(box) {
      const entry = horses.get(box);
      if (!entry) return;
      if (entry.led) api.lead(box, null);
      remove(box);
      writeShadow();
    },
    lead(box, walk, { pass = false } = {}) {
      const entry = horses.get(box);
      if (!entry) {
        if (walk) throw new Error(`No horse in box ${box} to lead`);
        return;
      }
      const s = entry.stable;
      if (walk) {
        const first = !entry.led;
        entry.led = walk;
        if (first) {
          entry.pass = pass;
          s.object.visible = shown(box);
        }
        s.object.position.set(walk.x, 0, walk.z);
        s.object.rotation.set(0, walk.heading, 0);
        if (first) {
          s.setQuiet(true);
          retier(box, entry);
        }
      } else if (entry.led) {
        entry.led = null;
        entry.pass = false;
        s.object.visible = shown(box);
        const a = entry.pending;
        entry.pending = null;
        if (a) {
          if (a.size !== s.size) s.setAppearance({ size: a.size });
          s.setAppearance({ coat: a.coat, marking: a.marking });
        }
        place(box, s);
        s.setQuiet(false);
        retier(box, entry);
      }
      writeShadow();
    },
    setLevel(next) {
      level = next;
      for (const [b, entry] of horses) retier(b, entry);
    },
    update(dt) {
      frame += 1;
      const everyFrame = level !== 'high';
      for (const [box, entry] of horses) {
        entry.owed += dt;
        if (everyFrame || box === focusBox || entry.led || frame % 2 === 0) {
          entry.stable.update(entry.owed, entry.led ? ledState(entry.led) : undefined);
          entry.owed = 0;
        }
      }
      writeShadow();
    },
    anchors(box) {
      const entry = horses.get(box);
      if (!entry) return { mouth: null, pet: null };
      const { stable } = entry;
      if (!offsets.has(stable.size)) offsets.set(stable.size, anchorOffsets(stable.size));
      const local = offsets.get(stable.size);
      stable.object.updateMatrixWorld(true);
      const bones = stable.bones;
      return {
        mouth: bones.head.localToWorld(local.mouth.clone().sub(bones.head.userData.rest)),
        pet: bones.neck1.localToWorld(local.pet.clone().sub(bones.neck1.userData.rest)),
      };
    },
    debug(box, { bounds = true } = {}) {
      const entry = horses.get(box);
      if (!entry) return null;
      const state = entry.stable.careState();
      return {
        size: entry.stable.size,
        tier: entry.stable.tier,
        ...(bounds ? { bounds: worldBounds(entry.stable.object) } : {}),
        saddled: state.tack > 0,
        halter: entry.stable.gearState().halter,
        blanketVisible: state.blanketVisible,
        wet: state.wet,
        hoof: state.hoof,
        dirt: Math.max(0, ...Object.values(state.dirt ?? {})),
        sweat: state.sweat,
      };
    },
    dispose() {
      for (const box of [...horses.keys()]) remove(box);
      writeShadow();
      group.removeFromParent();
      release(shadow.geometry);
      release(material);
      release(shadow);
      cache.dispose();
    },
  };

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  /** One spot per horse: under the body, flat on the bedding, following the horse. */
  function writeShadow() {
    let i = 0;
    for (const box of api.boxes()) {
      const { stable } = horses.get(box);
      if (!stable.object.visible) continue;
      const s = stable.size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
      const yaw = stable.object.rotation.y;
      const back = -SHADOW_ELLIPSE.behind * s;
      const led = horses.get(box).led;
      // a horse that is out of the box has no spot on its bedding
      if (led && bodyCentre(led, stable.size).z < OUTSIDE_Z) continue;
      // a led horse leaves the bedding with its body centre: the spot goes down to the floor
      const bed = led
        ? bedHeight(box) * (1 - smoothstep(...SPOT_FADE_Z, bodyCentre(led, stable.size).z))
        : bedHeight(box);
      position.set(
        stable.object.position.x + back * Math.sin(yaw),
        bed + SHADOW_ELLIPSE.lift,
        stable.object.position.z + back * Math.cos(yaw),
      );
      quaternion.setFromAxisAngle(up, yaw);
      scale.set(s, 1, s);
      shadow.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      i += 1;
    }
    if (leaderSpot) {
      position.set(leaderSpot.x, leaderSpot.floor + SHADOW_ELLIPSE.lift, leaderSpot.z);
      quaternion.setFromAxisAngle(up, leaderSpot.heading);
      scale.set(LEADER_SPOT.scaleX, 1, LEADER_SPOT.scaleZ);
      shadow.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      i += 1;
    }
    shadow.count = i;
    shadow.visible = i > 0;
    shadow.instanceMatrix.needsUpdate = true;
  }

  return api;
}
