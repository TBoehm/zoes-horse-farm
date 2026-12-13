// The horses of the stable (STA-013a): the map from the roster to the scene, the real horse and
// pony in their boxes, tiers per level, half frame rate, care values, shadow spots and anchors.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { SPOTS } from '../../../domain/stable/grooming.js';
import { SPOT, spotAt } from '../horse/care-look.js';
import { buildBodyGeometry } from '../horse/geometry.js';
import { createHorse } from '../horse/index.js';
import { PROFILES, restPoint } from '../horse/profile.js';
import { createSkeletonBones } from '../horse/skeleton.js';
import { HORSE_EXTENTS } from './stable-camera.js';
import { STABLE_LAYOUT, boxLayout, horsePlace } from './layout.js';
import { horseTier } from './stable-lod.js';
import {
  CALM_CARE,
  HORSE_CARE_IDLE,
  PET_REST_POINT,
  SHADOW_ELLIPSE,
  createStableHorses,
  rosterTargets,
} from './stable-horses.js';

beforeAll(() => installFakeCanvas());

const dirt = (value = 0) => Object.fromEntries(SPOTS.map((spot) => [spot, value]));
const view = (box, extra = {}) => ({
  box,
  size: 'horse',
  coat: 'bay',
  marking: 'star',
  open: [],
  spotDirt: dirt(),
  boxState: 'clean',
  blanket: false,
  ...extra,
});
const entry = (box, horse) => ({ box, condition: null, horse });
const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const full = (extra = {}) => BOXES.map((box) => entry(box, view(box, extra)));

describe('rosterTargets (R4, R5, R15, R21, R22, R27, R33)', () => {
  it('gives eight targets, free boxes clean with an empty manger and little water', () => {
    const targets = rosterTargets([entry(1, view(1))]);
    expect(targets).toHaveLength(8);
    for (const free of targets.slice(1)) {
      expect(free).toEqual({ horse: null, boxState: 'clean', hay: false, water: false });
    }
  });

  it('treats missing boxes and horse null as free', () => {
    const targets = rosterTargets([entry(2, null), entry(3, view(3))]);
    expect(targets.map((t) => t.horse !== null)).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(rosterTargets(undefined)).toHaveLength(8);
  });

  it('takes appearance, dirt, blanket and the state of the box from the horse', () => {
    const spotDirt = { ...dirt(), head: 0.4, legFL: 1 };
    const [t] = rosterTargets([
      entry(
        1,
        view(1, {
          size: 'pony',
          coat: 'grey',
          marking: 'blaze',
          spotDirt,
          blanket: true,
          boxState: 'dirty',
        }),
      ),
    ]);
    expect(t.horse.appearance).toEqual({ size: 'pony', coat: 'grey', marking: 'blaze' });
    expect(t.horse.dirt).toEqual(spotDirt);
    expect(t.horse.blanket).toBe(true);
    expect(t.boxState).toBe('dirty');
  });

  it('shows hunger and thirst in manger and trough and sweat as 1 only when sweaty is open', () => {
    const at = (open) => rosterTargets([entry(1, view(1, { open }))])[0];
    expect(at([])).toMatchObject({ hay: true, water: true });
    expect(at([]).horse.sweat).toBe(0);
    expect(at(['hunger'])).toMatchObject({ hay: false, water: true });
    expect(at(['thirst'])).toMatchObject({ hay: true, water: false });
    expect(at(['sweaty']).horse.sweat).toBe(1);
    expect(at(['grooming', 'hunger', 'thirst', 'sweaty'])).toMatchObject({
      hay: false,
      water: false,
    });
  });

  it('turns the head to the manger on hunger, else to the trough on thirst, else nowhere (R15)', () => {
    const care = (open) => rosterTargets([entry(1, view(1, { open }))])[0].horse.care;
    expect(care(['hunger'])).toEqual({ head: 'manger', eating: false });
    expect(care(['hunger', 'thirst'])).toEqual({ head: 'manger', eating: false });
    expect(care(['thirst'])).toEqual({ head: 'trough', eating: true });
    expect(care([])).toEqual({ head: null, eating: true });
    expect(care(['grooming', 'sweaty'])).toEqual({ head: null, eating: true });
  });
});

// --- the real horses ---------------------------------------------------------------------------

function build(level = 'low', extra = {}) {
  const parent = new THREE.Group();
  const heights = new Map();
  const stable = createStableHorses({
    level,
    bedHeight: (box) => heights.get(box) ?? 0.12,
    ...extra,
  });
  parent.add(stable.group);
  return { stable, parent, heights };
}
/** The base coat colour (hex) that the real horse draws with, read from its shader uniforms. */
function baseColourHex(horse) {
  let hex = null;
  horse.object.traverse((o) => {
    if (hex !== null || !o.material?.onBeforeCompile) return;
    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader:
        '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>',
    };
    o.material.onBeforeCompile(shader);
    if (shader.uniforms.uBase) hex = shader.uniforms.uBase.value.getHex();
  });
  return hex;
}
const targets = (boxes) => rosterTargets(boxes);
/** makeHorse that records the options each horse was created with and spies on its setAppearance. */
const recordingMaker = () => {
  const made = new Map(); // box → { options, appearance }
  const makeHorse = (options) => {
    const horse = createHorse(options);
    made.set(options.seed - 100, { options, appearance: vi.spyOn(horse, 'setAppearance') });
    return horse;
  };
  return { made, makeHorse };
};
const worldVertices = (horse) => {
  horse.object.updateMatrixWorld(true);
  const out = [];
  horse.object.traverse((m) => {
    if (!m.isMesh || !m.visible || !m.geometry.attributes.position?.count) return;
    const v = new THREE.Vector3();
    for (let i = 0; i < m.geometry.attributes.position.count; i += 1) {
      v.fromBufferAttribute(m.geometry.attributes.position, i);
      if (m.isSkinnedMesh) m.applyBoneTransform(i, v);
      out.push(v.clone().applyMatrix4(m.matrixWorld));
    }
  });
  return out;
};

describe('the horses in their boxes (P1, P2, P3, P4)', () => {
  it('stands a horse in each occupied box with size, coat and marking, none in a free box', () => {
    const { made, makeHorse } = recordingMaker();
    const { stable } = build('low', { makeHorse });
    stable.apply(
      targets([
        entry(1, view(1, { coat: 'chestnut', marking: 'blaze' })),
        entry(3, view(3, { size: 'pony', coat: 'grey', marking: 'snip' })),
      ]),
    );
    expect(stable.horse(1)).not.toBeNull();
    expect(stable.horse(2)).toBeNull();
    expect(stable.horse(3).size).toBe('pony');
    expect(stable.horse(1).size).toBe('horse');
    expect(stable.horse(4)).toBeNull();
    expect(stable.boxes()).toEqual([1, 3]);
    expect(made.get(1).options).toMatchObject({
      size: 'horse',
      coat: 'chestnut',
      marking: 'blaze',
    });
    expect(made.get(3).options).toMatchObject({ size: 'pony', coat: 'grey', marking: 'snip' });
  });

  it('puts every animal at its place from layout.js, head towards the entrance, all alike (P2)', () => {
    const { stable } = build('low');
    stable.apply(
      targets(BOXES.map((box) => entry(box, view(box, { size: box % 2 ? 'horse' : 'pony' })))),
    );
    for (const box of BOXES) {
      const horse = stable.horse(box);
      const place = horsePlace(box, horse.size);
      expect(horse.object.position.x).toBeCloseTo(place.x, 9);
      expect(horse.object.position.y).toBe(0);
      expect(horse.object.position.z).toBeCloseTo(place.z, 9);
      expect(horse.object.rotation.y).toBeCloseTo(-Math.PI / 2, 9);
      expect(horse.object.scale.x).toBe(1);
    }
  });

  it('keeps the chest 0.95 m in front of the head wall for the real horse and the real pony', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(2, view(2)), entry(5, view(5, { size: 'pony' }))]));
    for (const box of [2, 5]) {
      const horse = stable.horse(box);
      const place = horsePlace(box, horse.size);
      const scale = horse.size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
      const band = worldVertices(horse).filter(
        (p) =>
          p.y >= 1.1 * scale &&
          p.y <= 1.3 * scale &&
          Math.abs(p.z - place.z) >= 0.1 * scale &&
          Math.abs(p.z - place.z) <= 0.2 * scale,
      );
      const front = Math.min(...band.map((p) => p.x));
      expect(Math.abs(front - boxLayout(box).headWallX - 0.95), horse.size).toBeLessThanOrEqual(
        0.01,
      );
    }
  });

  it('changes only the horse that changed: size, coat and marking reach that horse alone (P3)', () => {
    const { made, makeHorse } = recordingMaker();
    const { stable, parent } = build('low', { makeHorse });
    stable.apply(targets(full()));
    const before = BOXES.map((box) => stable.horse(box));
    const objects = BOXES.map((box) => stable.horse(box).object);
    for (const { appearance } of made.values()) appearance.mockClear();
    const changed = full();
    changed[2] = entry(3, view(3, { size: 'pony', coat: 'black', marking: 'none' }));
    const careBefore = BOXES.map((box) => JSON.stringify(stable.horse(box).careState()));
    stable.apply(targets(changed));
    for (const box of BOXES) {
      expect(stable.horse(box)).toBe(before[box - 1]);
      expect(stable.horse(box).object).toBe(objects[box - 1]);
      if (box !== 3) {
        expect(JSON.stringify(stable.horse(box).careState())).toBe(careBefore[box - 1]);
        expect(made.get(box).appearance).not.toHaveBeenCalled();
      }
    }
    expect(made.get(3).appearance).toHaveBeenCalledWith({ size: 'pony' });
    expect(made.get(3).appearance).toHaveBeenCalledWith({ coat: 'black', marking: 'none' });
    expect(stable.horse(3).size).toBe('pony');
    expect(stable.horse(3).object.position.z).toBeCloseTo(horsePlace(3, 'pony').z, 9);
    expect(parent.getObjectsByProperty('name', 'horse')).toHaveLength(8);
  });

  it('puts a horse that joins a free box in its place at once, with size, coat and marking (P4)', () => {
    const { made, makeHorse } = recordingMaker();
    const { stable } = build('low', { makeHorse });
    const without4 = full().filter((e) => e.box !== 4);
    stable.apply(targets(without4));
    expect(stable.horse(4)).toBeNull();
    const kept = [1, 2, 3, 5, 6, 7, 8].map((box) => stable.horse(box));
    stable.apply(
      targets([...without4, entry(4, view(4, { size: 'pony', coat: 'dun', marking: 'blaze' }))]),
    );
    const joined = stable.horse(4);
    expect(joined).not.toBeNull();
    expect(joined.size).toBe('pony');
    const place = horsePlace(4, 'pony');
    expect(joined.object.position.x).toBeCloseTo(place.x, 9);
    expect(joined.object.position.z).toBeCloseTo(place.z, 9);
    expect(joined.object.rotation.y).toBeCloseTo(-Math.PI / 2, 9);
    expect(made.get(4).options).toMatchObject({ size: 'pony', coat: 'dun', marking: 'blaze' });
    expect([1, 2, 3, 5, 6, 7, 8].map((box) => stable.horse(box))).toEqual(kept);
    expect(stable.boxes()).toEqual(BOXES);
    expect(stable.shadow.count).toBe(8);
  });

  it('removes a horse that is not in the roster any more and frees its object', () => {
    const { stable, parent } = build('low');
    stable.apply(targets(full()));
    const object = stable.horse(4).object;
    stable.apply(targets(full().map((e) => (e.box === 4 ? entry(4, null) : e))));
    expect(stable.horse(4)).toBeNull();
    expect(object.parent).toBeNull();
    expect(parent.getObjectsByProperty('name', 'horse')).toHaveLength(7);
    expect(stable.shadow.count).toBe(7);
  });

  it('brings the coat colour of the roster to the horse material (grey is not bay)', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(2, view(2, { coat: 'grey' }))]));
    const grey = baseColourHex(stable.horse(2));
    expect(grey).not.toBeNull();
    stable.apply(targets([entry(2, view(2, { coat: 'bay' }))]));
    const bay = baseColourHex(stable.horse(2));
    expect(bay).not.toBe(grey);
  });

  it('keeps the same horse when only its look changes', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(2, view(2))]));
    const same = stable.horse(2);
    stable.apply(targets([entry(2, view(2, { coat: 'grey', marking: 'blaze' }))]));
    expect(stable.horse(2)).toBe(same);
    expect(stable.horse(2).size).toBe('horse');
  });
});

describe('the care values (B1, B2, B8, B10)', () => {
  it('sets dirt per spot and sweat from the roster', () => {
    const { stable } = build('high');
    const spotDirt = { ...dirt(), head: 0.5, croup: 1, legHL: 0.25 };
    stable.apply(targets([entry(1, view(1, { spotDirt, open: ['sweaty'] })), entry(2, view(2))]));
    const one = stable.horse(1).careState();
    expect(one.sweat).toBe(1);
    for (const spot of SPOTS) expect(one.dirt[spot]).toBeCloseTo(spotDirt[spot], 6);
    expect(stable.horse(2).careState().sweat).toBe(0);
    expect(Object.values(stable.horse(2).careState().dirt).every((d) => d === 0)).toBe(true);
  });

  it('never sets wet and never sets the saddle', () => {
    const { stable } = build('high');
    stable.horse; // (api exists)
    stable.apply(targets([entry(1, view(1))]));
    stable.horse(1).setLook({ wet: 0.6 });
    stable.horse(1).setTack(0.5);
    stable.apply(
      targets([entry(1, view(1, { open: ['sweaty'], spotDirt: { ...dirt(), head: 1 } }))]),
    );
    expect(stable.horse(1).careState().wet).toBeCloseTo(0.6, 6);
    expect(stable.horse(1).careState().tack).toBeCloseTo(0.5, 6);
  });

  it('calls the care hook with the whole merged state, in all four cases (B2)', () => {
    const raws = new Map();
    const { stable } = build('high', {
      makeHorse: (options) => {
        const horse = createHorse(options);
        const hook = vi.spyOn(horse, 'setCare');
        raws.set(options.seed - 100, hook);
        return horse;
      },
    });
    const at = (open) => stable.apply(targets([entry(1, view(1, { open }))]));
    at(['hunger']);
    expect(raws.get(1)).toHaveBeenLastCalledWith({ head: 'manger', eating: false, hoof: null });
    at(['thirst']);
    expect(raws.get(1)).toHaveBeenLastCalledWith({ head: 'trough', eating: true, hoof: null });
    at(['hunger', 'thirst']);
    expect(raws.get(1)).toHaveBeenLastCalledWith({ head: 'manger', eating: false, hoof: null });
    at([]);
    expect(raws.get(1)).toHaveBeenLastCalledWith({ head: null, eating: true, hoof: null });
  });

  it('merges setCare: only the given fields change, the hook gets all of them', () => {
    let hook;
    const { stable } = build('high', {
      makeHorse: (options) => {
        const horse = createHorse(options);
        hook = vi.spyOn(horse, 'setCare');
        return horse;
      },
    });
    stable.apply(targets([entry(1, view(1, { open: ['hunger'] }))]));
    stable.horse(1).setCare({ hoof: 'hoofFL' });
    expect(hook).toHaveBeenLastCalledWith({ head: 'manger', eating: false, hoof: 'hoofFL' });
    stable.horse(1).setCare({ eating: true });
    expect(hook).toHaveBeenLastCalledWith({ head: 'manger', eating: true, hoof: 'hoofFL' });
    expect(stable.horse(1).careState()).toMatchObject({
      head: 'manger',
      eating: true,
      hoof: 'hoofFL',
    });
  });

  it('a roster update keeps the raised hoof (B10)', () => {
    const { stable } = build('high');
    stable.apply(targets([entry(1, view(1))]));
    stable.horse(1).setCare({ hoof: 'hoofHR' });
    stable.apply(targets([entry(1, view(1, { open: ['thirst'] }))]));
    expect(stable.horse(1).careState().hoof).toBe('hoofHR');
    expect(stable.horse(1).careState().head).toBe('trough');
  });

  it('shows the blanket on every horse, calm ones too, and hides it with the saddle (B8)', () => {
    const { stable } = build('low');
    stable.setFocus(1);
    stable.apply(
      targets([entry(1, view(1, { blanket: true })), entry(2, view(2, { blanket: true }))]),
    );
    expect(stable.horse(1).careState().blanketVisible).toBe(true);
    expect(stable.horse(2).careState().blanketVisible).toBe(true);
    expect(stable.horse(2).tier).toBe('calm');
    stable.horse(1).setTack(0.4);
    expect(stable.horse(1).careState().blanketVisible).toBe(false);
    expect(stable.horse(1).careState().blanket).toBe(true);
    stable.horse(1).setTack(0);
    expect(stable.horse(1).careState().blanketVisible).toBe(true);
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    expect(stable.horse(2).careState().blanketVisible).toBe(false);
  });

  it('returns the reaction time of the horse (emote, STA-011), 0 for an unknown kind', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1))]));
    expect(stable.horse(1).emote('snort')).toBeGreaterThan(0);
    expect(stable.horse(1).emote('nothing')).toBe(0);
  });
});

describe('the tiers per level (D1, D2, D3, B7)', () => {
  it('follows stable-lod.js for every level and focus', () => {
    for (const level of ['low', 'medium', 'high']) {
      const { stable } = build(level);
      stable.apply(targets(full()));
      for (const focus of [null, 1, 5, 8]) {
        stable.setFocus(focus);
        for (const box of BOXES) {
          const expected = horseTier({ level, box, focusBox: focus });
          expect(stable.horse(box).tier, `${level} focus ${focus} box ${box}`).toBe(expected.tier);
        }
      }
    }
  });

  it('shows calm horses as the baked mesh without care program and full horses on high', () => {
    const { stable } = build('low');
    stable.apply(targets(full({ open: ['sweaty', 'hunger'] })));
    stable.setFocus(2);
    for (let i = 0; i < 40; i += 1) stable.update(1 / 30);
    expect(stable.horse(3).object.getObjectByName('horse-calm').visible).toBe(true);
    expect(stable.horse(2).object.getObjectByName('horse-body').visible).toBe(true);
    const high = build('high');
    high.stable.apply(targets(full({ open: ['sweaty'] })));
    high.stable.setFocus(2);
    for (const box of BOXES) expect(high.stable.horse(box).tier).toBe('full');
  });

  it('runs the care program on the full horse only and never on a calm one (B1, B7)', () => {
    const hasCare = (stable, box, name) =>
      stable.horse(box).object.getObjectByName(name).material.defines?.HORSE_CARE === '';
    for (const level of ['low', 'medium', 'high']) {
      const { stable } = build(level);
      stable.apply(targets(full({ open: ['sweaty', 'hunger'] })));
      stable.setFocus(2);
      for (let i = 0; i < 40; i += 1) stable.update(1 / 30);
      expect(hasCare(stable, 2, 'horse-body'), `${level} focus`).toBe(true);
      for (const box of BOXES) {
        if (box === 2) continue;
        const tier = stable.horse(box).tier;
        if (tier === 'full') expect(hasCare(stable, box, 'horse-body')).toBe(true);
        else expect(hasCare(stable, box, 'horse-calm'), `${level} box ${box}`).toBe(false);
      }
    }
    const high = build('high');
    high.stable.apply(targets(full({ open: ['sweaty'] })));
    for (const box of BOXES) expect(hasCare(high.stable, box, 'horse-body')).toBe(true);
  });

  it('gives a calm horse the quiet hook state while it keeps its remembered values (R15)', () => {
    let hook;
    const { stable } = build('low', {
      makeHorse: (options) => {
        const horse = createHorse(options);
        if (options.seed === 101) hook = vi.spyOn(horse, 'setCare');
        return horse;
      },
    });
    stable.apply(targets([entry(1, view(1, { open: ['hunger'] })), entry(2, view(2))]));
    expect(stable.horse(1).tier).toBe('calm');
    expect(hook).toHaveBeenLastCalledWith(CALM_CARE);
    expect(stable.horse(1).careState()).toMatchObject({ head: 'manger', eating: false });
    stable.setFocus(1);
    expect(hook).toHaveBeenLastCalledWith({ head: 'manger', eating: false, hoof: null });
    stable.setFocus(2);
    expect(hook).toHaveBeenLastCalledWith(CALM_CARE);
  });

  it('a new focus horse starts in the quiet pose and the old one glides for 0.4 s', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    stable.setFocus(1);
    const bones = (box) =>
      Object.fromEntries(
        Object.entries(stable.horse(box).bones).map(([k, b]) => [k, b.quaternion.toArray()]),
      );
    const calmBefore = bones(2);
    stable.setFocus(2);
    expect(stable.horse(2).tier).toBe('full');
    expect(stable.horse(1).tier).toBe('calm');
    // no jump: the bones of the new focus horse are where the quiet pose had them
    expect(bones(2)).toEqual(calmBefore);
    // the old focus horse is still animated while it glides into the calm pose, then it is baked
    expect(stable.horse(1).object.getObjectByName('horse-body').visible).toBe(true);
    for (let i = 0; i < 40; i += 1) stable.update(0.016);
    expect(stable.horse(1).object.getObjectByName('horse-calm').visible).toBe(true);
    expect(stable.horse(1).object.getObjectByName('horse-body').visible).toBe(false);
  });

  it('gives only the horse in front of the camera the high detail on high', () => {
    const { stable } = build('high');
    stable.apply(targets(full()));
    stable.setFocus(4);
    expect(stable.horse(4).detail).toBe('high');
    expect(stable.horse(5).detail).toBe('medium');
  });

  it('changes the level: first the detail, then the tier', () => {
    const { stable } = build('low');
    stable.apply(targets(full()));
    stable.setFocus(3);
    stable.setLevel('high');
    for (const box of BOXES) {
      expect(stable.horse(box).tier).toBe('full');
      expect(stable.horse(box).detail).toBe(box === 3 ? 'high' : 'medium');
    }
    stable.setLevel('medium');
    expect(stable.horse(3).detail).toBe('medium');
    expect(stable.horse(4).tier).toBe('calm');
  });
});

describe('the half frame rate on high (D4)', () => {
  function counted() {
    const calls = new Map();
    const { stable } = build('high', {
      makeHorse: (options) => {
        const horse = createHorse(options);
        const real = horse.update;
        horse.update = (dt, state) => {
          calls.set(options.seed - 100, [...(calls.get(options.seed - 100) ?? []), dt]);
          return real(dt, state);
        };
        return horse;
      },
    });
    stable.apply(targets([entry(1, view(1)), entry(2, view(2)), entry(3, view(3))]));
    stable.setFocus(2);
    return { stable, calls };
  }

  it('updates the focus horse every frame and the others every second frame with both frames', () => {
    const { stable, calls } = counted();
    calls.clear();
    for (let i = 0; i < 10; i += 1) stable.update(0.02);
    expect(calls.get(2)).toHaveLength(10);
    expect(calls.get(1)).toHaveLength(5);
    expect(calls.get(3)).toHaveLength(5);
    for (const dt of calls.get(1)) expect(dt).toBeCloseTo(0.04, 9);
    for (const dt of calls.get(2)) expect(dt).toBeCloseTo(0.02, 9);
  });

  it('updates every horse every frame on low and medium', () => {
    for (const level of ['low', 'medium']) {
      const calls = [];
      const { stable } = build(level, {
        makeHorse: (options) => {
          const horse = createHorse(options);
          const real = horse.update;
          horse.update = (dt, state) => {
            calls.push(options.seed);
            return real(dt, state);
          };
          return horse;
        },
      });
      stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
      calls.length = 0;
      for (let i = 0; i < 4; i += 1) stable.update(0.02);
      expect(calls).toHaveLength(8);
    }
  });

  it('gives the horses the quiet state', () => {
    expect(HORSE_CARE_IDLE).toEqual({
      speed: 0,
      gait: 'halt',
      turnRate: 0,
      y: 0,
      jump: null,
      hop: null,
      refusal: null,
    });
  });
});

describe('the soft shadow spot (D5)', () => {
  it('is one instance per horse on every level, flat on the bedding, behind the forefeet', () => {
    for (const level of ['low', 'medium', 'high']) {
      const { stable, heights } = build(level);
      heights.set(2, 0.03);
      stable.apply(targets([entry(1, view(1)), entry(2, view(2, { size: 'pony' }))]));
      stable.update(0.016);
      expect(stable.shadow.name).toBe('stable-horse-shadow');
      expect(stable.shadow.count).toBe(2);
      expect(stable.shadow.visible).toBe(true);
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      stable.shadow.getMatrixAt(0, m);
      p.setFromMatrixPosition(m);
      expect(p.y).toBeCloseTo(0.12 + 0.008, 6);
      // 0.85 m behind the forefeet along the body: the head points to -x
      expect(p.x).toBeCloseTo(horsePlace(1, 'horse').x + SHADOW_ELLIPSE.behind, 6);
      expect(p.z).toBeCloseTo(horsePlace(1, 'horse').z, 6);
      stable.shadow.getMatrixAt(1, m);
      p.setFromMatrixPosition(m);
      expect(p.y).toBeCloseTo(0.03 + 0.008, 6);
    }
  });

  it('has 16 triangles, vertex colours with alpha, no texture, and is hidden without horses', () => {
    const { stable } = build('low');
    expect(stable.shadow.visible).toBe(false);
    const g = stable.shadow.geometry;
    expect((g.index ? g.index.count : g.attributes.position.count) / 3).toBe(16);
    expect(g.attributes.color.itemSize).toBe(4);
    expect(stable.shadow.material.map ?? null).toBeNull();
    expect(stable.shadow.material.transparent).toBe(true);
    expect(stable.shadow.material.depthWrite).toBe(false);
  });

  it('faces up, so that the cameras above see the spot and back-face culling keeps it', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1))]));
    stable.update(0.016);
    const g = stable.shadow.geometry;
    const pos = g.attributes.position;
    const corner = (i) => new THREE.Vector3().fromBufferAttribute(pos, i);
    const m = new THREE.Matrix4();
    stable.shadow.getMatrixAt(0, m);
    const normal = new THREE.Vector3();
    for (let i = 0; i < g.index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => corner(g.index.getX(i + k)).applyMatrix4(m));
      new THREE.Triangle(a, b, c).getNormal(normal);
      expect(normal.y).toBeGreaterThan(0.99);
    }
    expect(stable.shadow.material.side).toBe(THREE.FrontSide);
  });

  it('follows the horse and is smaller under a pony', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2, { size: 'pony' }))]));
    stable.update(0.016);
    const m = new THREE.Matrix4();
    const scaleOf = (i) => {
      stable.shadow.getMatrixAt(i, m);
      return new THREE.Vector3().setFromMatrixScale(m);
    };
    expect(scaleOf(1).x).toBeLessThan(scaleOf(0).x);
    const at = (i) =>
      new THREE.Vector3().setFromMatrixPosition((stable.shadow.getMatrixAt(i, m), m));
    stable.horse(1).object.position.x += 1;
    stable.update(0.016);
    expect(at(0).x).toBeCloseTo(horsePlace(1, 'horse').x + 1 + SHADOW_ELLIPSE.behind, 6);
  });
});

describe('anchors (T1)', () => {
  it('puts the pet spot inside the neckShoulder zone, on the aisle side', () => {
    const [x, , z] = PET_REST_POINT;
    expect(x).toBeGreaterThan(0);
    // not hair, hoof, eye or ear; away from the head plane's face coordinate (-1 = outside the head loft)
    expect(spotAt(PET_REST_POINT, [0, 0, 0, 0], [-1, 0, 0])).toBe(SPOT.neckShoulder);
    expect(z).toBeGreaterThanOrEqual(0.26);
  });

  it.each(['horse', 'pony'])(
    'keeps the pet rest point 0 to 4 cm from the skin of the %s',
    (size) => {
      const profile = PROFILES[size];
      const geo = buildBodyGeometry(createSkeletonBones().index, 'high', profile);
      const { position, aMat } = geo.attributes;
      const [x, y, z] = restPoint(profile, [...PET_REST_POINT]);
      let best = Infinity;
      for (let i = 0; i < position.count; i += 1) {
        let sum = 0;
        for (let c = 0; c < 4; c += 1) sum += aMat.getComponent(i, c);
        if (sum > 0) continue; // hair, hooves, eyes and inner ears are not the skin
        best = Math.min(
          best,
          Math.hypot(x - position.getX(i), y - position.getY(i), z - position.getZ(i)),
        );
      }
      expect(best).toBeLessThanOrEqual(0.04);
    },
  );

  it('gives mouth and pet that follow the bones and lie on the aisle side', () => {
    const { stable } = build('high');
    stable.apply(targets([entry(2, view(2)), entry(6, view(6, { size: 'pony' }))]));
    for (const box of [2, 6]) {
      const horse = stable.horse(box);
      const a = stable.anchors(box);
      const place = horsePlace(box, horse.size);
      const hull = HORSE_EXTENTS[horse.size];
      for (const p of [a.mouth, a.pet]) {
        expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        expect(p.x).toBeGreaterThan(place.x - hull.max[2] - 0.2);
        expect(p.y).toBeGreaterThan(0.5);
        expect(p.y).toBeLessThan(hull.max[1]);
      }
      // the pet spot is on the side of the aisle (+z), the mouth is in front of the chest
      expect(a.pet.z).toBeGreaterThan(place.z);
      expect(a.mouth.x).toBeLessThan(a.pet.x);
      // it moves with the neck bone
      const before = a.pet.clone();
      horse.bones.neck1.rotation.x += 0.2;
      horse.object.updateMatrixWorld(true);
      expect(stable.anchors(box).pet.distanceTo(before)).toBeGreaterThan(0.01);
    }
    expect(stable.anchors(3)).toEqual({ mouth: null, pet: null });
  });
});

describe('debug and disposal', () => {
  it('reports saddled, blanketVisible, wet, hoof, dirt and sweat straight from the horse', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1, { blanket: true }))]));
    expect(stable.debug(1)).toEqual({
      saddled: false,
      blanketVisible: true,
      wet: 0,
      hoof: null,
      dirt: 0,
      sweat: 0,
      halter: 0,
      size: 'horse',
      tier: stable.horse(1).tier,
      bounds: expect.any(Object),
    });
    stable.horse(1).setTack(0.5);
    stable.horse(1).setCare({ hoof: 'hoofFR' });
    expect(stable.debug(1)).toEqual({
      saddled: true,
      blanketVisible: false,
      wet: 0,
      hoof: 'hoofFR',
      dirt: 0,
      sweat: 0,
      halter: 0,
      size: 'horse',
      tier: stable.horse(1).tier,
      bounds: expect.any(Object),
    });
    expect(stable.debug(2)).toBeNull();
  });

  it('reports size, tier and the world box of every horse (STA-024)', () => {
    const { stable } = build('high');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2, { size: 'pony' }))]));
    stable.setFocus(1);
    const horse = stable.debug(1);
    const pony = stable.debug(2);
    expect(horse).toMatchObject({ size: 'horse', tier: 'full' });
    expect(pony).toMatchObject({ size: 'pony' });
    for (const { bounds } of [horse, pony]) {
      expect(bounds.min).toHaveLength(3);
      expect(bounds.max).toHaveLength(3);
      for (let i = 0; i < 3; i += 1) expect(bounds.max[i]).toBeGreaterThan(bounds.min[i]);
    }
    // the pony is lower than the horse
    expect(pony.bounds.max[1] - pony.bounds.min[1]).toBeLessThan(
      horse.bounds.max[1] - horse.bounds.min[1],
    );
    // a horse of the calm tier on 'low' without focus
    const low = build('low');
    low.stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    low.stable.setFocus(1);
    expect(low.stable.debug(2).tier).toBe('calm');
  });

  it('follows the horse: the box moves with its object', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1))]));
    const before = stable.debug(1).bounds;
    stable.horse(1).object.position.x += 2;
    const after = stable.debug(1).bounds;
    expect(after.min[0]).toBeCloseTo(before.min[0] + 2, 4);
    expect(after.max[0]).toBeCloseTo(before.max[0] + 2, 4);
  });

  it('reports the strongest dirt of a spot and the sweat of the coat', () => {
    const { stable } = build('low');
    const spotDirt = { ...dirt(), neck: 0.4, hoofFL: 1 };
    stable.apply(targets([entry(1, view(1, { spotDirt, open: ['grooming', 'sweaty'] }))]));
    expect(stable.debug(1)).toMatchObject({ dirt: 1, sweat: 1 });
    stable.apply(targets([entry(1, view(1))]));
    expect(stable.debug(1)).toMatchObject({ dirt: 0, sweat: 0 });
  });

  it('disposes every horse, the shadow and the shared geometry', () => {
    const released = [];
    const { stable, parent } = build('low', { release: (o) => released.push(o) });
    stable.apply(targets(full()));
    stable.dispose();
    expect(parent.getObjectsByProperty('name', 'horse')).toHaveLength(0);
    expect(stable.boxes()).toEqual([]);
    expect(released.length).toBeGreaterThan(0);
  });
});

describe('the led horse (STA-013b)', () => {
  const WALK = { x: 5, z: 2, heading: Math.PI / 2, speed: 1.2, turnRate: 0.3, gait: 'walk' };

  function led(level = 'high', makeExtra = {}) {
    const hooks = new Map();
    const updates = [];
    const built = build(level, {
      makeHorse: (options) => {
        const horse = createHorse(options);
        const box = options.seed - 100;
        hooks.set(box, vi.spyOn(horse, 'setCare'));
        const real = horse.update;
        horse.update = (dt, state) => {
          updates.push({ box, dt, state });
          return real(dt, state);
        };
        return horse;
      },
      ...makeExtra,
    });
    return { ...built, hooks, updates };
  }

  it('puts the horse where the walk says and updates it with the state of the walk', () => {
    const { stable, updates } = led('low');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    stable.lead(1, WALK);
    const o = stable.horse(1).object;
    expect([o.position.x, o.position.z, o.rotation.y]).toEqual([5, 2, Math.PI / 2]);
    updates.length = 0;
    stable.update(0.016);
    expect(updates.find((u) => u.box === 1).state).toEqual({
      speed: 1.2,
      gait: 'walk',
      turnRate: 0.3,
      y: 0,
      jump: null,
      hop: null,
      refusal: null,
    });
    expect(updates.find((u) => u.box === 2).state).toEqual(HORSE_CARE_IDLE);
  });

  it('gives the hook the quiet state while led and the kept values back afterwards', () => {
    const { stable, hooks } = led('high');
    stable.apply(targets([entry(1, view(1, { open: ['hunger'] }))]));
    stable.horse(1).setCare({ hoof: 'hoofFL' });
    stable.lead(1, WALK);
    expect(hooks.get(1)).toHaveBeenLastCalledWith({ head: null, eating: false, hoof: null });
    // a roster update or a new value while led changes what is kept, not what is shown
    stable.horse(1).setCare({ eating: true });
    expect(hooks.get(1)).toHaveBeenLastCalledWith({ head: null, eating: false, hoof: null });
    stable.lead(1, null);
    expect(hooks.get(1)).toHaveBeenLastCalledWith({ head: 'manger', eating: true, hoof: 'hoofFL' });
    const p = horsePlace(1, 'horse');
    const o = stable.horse(1).object;
    expect([o.position.x, o.position.z, o.rotation.y]).toEqual([p.x, p.z, p.heading]);
  });

  it('lets a new appearance wait until the walk ends (the horse keeps its look and size)', () => {
    const { stable } = led('high');
    stable.apply(targets([entry(1, view(1))]));
    stable.lead(1, WALK);
    stable.apply(targets([entry(1, view(1, { size: 'pony', coat: 'grey', marking: 'blaze' }))]));
    expect(stable.horse(1).size).toBe('horse');
    stable.lead(1, null);
    expect(stable.horse(1).size).toBe('pony');
    const p = horsePlace(1, 'pony');
    expect(stable.horse(1).object.position.x).toBeCloseTo(p.x, 9);
  });

  it('applies dirt, sweat and the blanket at once, also while led', () => {
    const { stable } = led('high');
    stable.apply(targets([entry(1, view(1))]));
    stable.lead(1, WALK);
    stable.apply(
      targets([entry(1, view(1, { open: ['sweaty'], spotDirt: { ...dirt(), head: 1 } }))]),
    );
    expect(stable.debug(1).sweat).toBe(1);
    expect(stable.debug(1).dirt).toBe(1);
  });

  it('keeps the led horse when the roster has no horse in its box any more', () => {
    const { stable } = led('low');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    stable.lead(1, WALK);
    stable.apply(targets([entry(2, view(2))]));
    expect(stable.horse(1)).not.toBeNull();
    stable.lead(1, null);
    stable.apply(targets([entry(2, view(2))]));
    expect(stable.horse(1)).toBeNull();
  });

  it('shows the led horse in full detail on every level with the camera in front of another box (D1)', () => {
    for (const level of ['low', 'medium', 'high']) {
      const { stable } = led(level);
      stable.apply(targets(full()));
      stable.setFocus(6);
      stable.lead(2, WALK);
      expect(stable.horse(2).tier, level).toBe('full');
      expect(stable.horse(2).detail, level).toBe(horseTier({ level, box: 2, focusBox: 2 }).detail);
      stable.lead(2, null);
      expect(stable.horse(2).tier).toBe(horseTier({ level, box: 2, focusBox: 6 }).tier);
    }
  });

  it('updates the led horse every frame on high with the whole time (D2)', () => {
    const { stable, updates } = led('high');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    stable.setFocus(2);
    stable.lead(1, WALK);
    updates.length = 0;
    for (let i = 0; i < 10; i += 1) stable.update(0.02);
    expect(updates.filter((u) => u.box === 1)).toHaveLength(10);
  });

  it('puts the shadow spot under the walking horse, on the floor outside the box', () => {
    const { stable, heights } = led('low');
    heights.set(1, 0.12);
    stable.apply(targets([entry(1, view(1))]));
    const spotY = () => {
      const m = new THREE.Matrix4();
      stable.shadow.getMatrixAt(0, m);
      return new THREE.Vector3().setFromMatrixPosition(m).y;
    };
    const centre = (z) => ({ ...WALK, heading: Math.PI / 2, z });
    // body centre z = z of the origin for a heading along +x (the body lies behind in x)
    stable.lead(1, centre(-2));
    stable.update(0.016);
    expect(spotY()).toBeCloseTo(0.12 + 0.008, 6);
    stable.lead(1, centre(1));
    stable.update(0.016);
    expect(spotY()).toBeCloseTo(0.008, 6);
    stable.lead(1, centre(-0.3));
    stable.update(0.016);
    expect(spotY()).toBeGreaterThan(0.008);
    expect(spotY()).toBeLessThan(0.12 + 0.008);
  });

  it('does not touch the wetness: the roster never sets it (A9; the drying is in stable-scene.test.js)', () => {
    const { stable } = led('low');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    stable.horse(2).setLook({ wet: 0.5 });
    stable.lead(1, WALK);
    stable.apply(targets([entry(1, view(1, { open: ['sweaty'] })), entry(2, view(2))]));
    expect(stable.debug(2).wet).toBe(0.5);
    expect(stable.debug(1).wet).toBe(0);
  });
});

describe('admit (the move-in, STA-013b)', () => {
  const LOOK = { size: 'pony', coat: 'dun', marking: 'blaze' };

  it('puts a new horse without needs into a free box and keeps it for the roster', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(2, view(2))]));
    const admitted = stable.admit(8, LOOK);
    expect(stable.horse(8)).toBe(admitted);
    expect(admitted.size).toBe('pony');
    expect(stable.debug(8)).toMatchObject({ dirt: 0, sweat: 0, wet: 0, blanketVisible: false });
    expect(admitted.careState()).toMatchObject({ head: null, eating: true });
    // the next roster with the same horse changes only what differs
    stable.apply(
      targets([
        entry(2, view(2)),
        entry(8, view(8, { size: 'pony', coat: 'dun', marking: 'blaze' })),
      ]),
    );
    expect(stable.horse(8)).toBe(admitted);
  });

  it('gives the horse that stands in the box its new look and keeps the object', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(3, view(3))]));
    const before = stable.horse(3);
    const object = before.object;
    expect(stable.admit(3, LOOK)).toBe(before);
    expect(before.object).toBe(object);
    expect(before.size).toBe('pony');
  });
});

describe('outside and the halter (STA-028)', () => {
  it('shows only the led horse outside and all of them again afterwards', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    stable.showOnly(2);
    expect(stable.horse(1).object.visible).toBe(false);
    expect(stable.horse(2).object.visible).toBe(true);
    stable.showOnly(null);
    expect(stable.horse(1).object.visible).toBe(true);
    expect(stable.horse(2).object.visible).toBe(true);
  });

  it('keeps a horse that comes in while only one is shown hidden, until it is shown again', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1))]));
    stable.showOnly(1);
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    expect(stable.horse(2).object.visible).toBe(false);
    stable.showOnly(null);
    expect(stable.horse(2).object.visible).toBe(true);
  });

  it('fades the halter in and reports it, and gives the ring in world space', () => {
    const { stable } = build('high');
    stable.apply(targets([entry(1, view(1))]));
    expect(stable.ring(2)).toBeNull();
    expect(stable.debug(1).halter).toBe(0);
    stable.setHalter(1, 1);
    expect(stable.debug(1).halter).toBe(1);
    const ring = stable.ring(1);
    expect(Number.isFinite(ring.x + ring.y + ring.z)).toBe(true);
    expect(ring.y).toBeGreaterThan(0.8);
  });

  it('gives the floor of the bedding in the box and zero in the aisle', () => {
    const { stable } = build('low');
    expect(stable.floor(1, -2)).toBeGreaterThan(0);
    expect(stable.floor(1, 3)).toBe(0);
  });
});

describe('the way through the paddock door (STA-033b)', () => {
  const OUT = { x: 1.75, z: -5.5, heading: Math.PI, speed: 1.2, turnRate: 0, gait: 'walk' };
  const INSIDE = { x: 1.15, z: -2.35, heading: -Math.PI / 2, speed: 0, turnRate: 0, gait: 'halt' };

  it('shows a horse of a pass in the pasture view and with `showOnly` of nothing, a normal horse not', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1)), entry(2, view(2))]));
    stable.setSuppressed(true);
    stable.lead(1, OUT, { pass: true });
    expect(stable.horse(1).object.visible).toBe(true);
    expect(stable.horse(2).object.visible).toBe(false);
    stable.showOnly(2);
    expect(stable.horse(1).object.visible).toBe(false);
    stable.showOnly(null);
    stable.lead(1, null);
    expect(stable.horse(1).object.visible).toBe(false);
    stable.setSuppressed(false);
    expect(stable.horse(1).object.visible).toBe(true);
  });

  it('has no shadow spot on the bedding while the body is outside the rear wall, and one inside', () => {
    const { stable } = build('low');
    stable.apply(targets([entry(1, view(1))]));
    expect(stable.shadow.count).toBe(1);
    stable.lead(1, OUT, { pass: true });
    expect(stable.shadow.count).toBe(0);
    stable.lead(1, INSIDE, { pass: true });
    expect(stable.shadow.count).toBe(1);
  });

  it('tells the look of a horse, takes a blanket on admission and drops a led horse', () => {
    const { stable, parent } = build('low');
    stable.apply(targets([entry(3, view(3, { blanket: true }))]));
    expect(stable.lookOf(3)).toEqual({
      appearance: { size: 'horse', coat: 'bay', marking: 'star' },
      blanket: true,
    });
    expect(stable.lookOf(4)).toBeNull();
    const s = stable.admit(4, { size: 'pony', coat: 'grey', marking: 'none' }, { blanket: true });
    expect(s.size).toBe('pony');
    expect(stable.lookOf(4).blanket).toBe(true);
    stable.lead(4, OUT, { pass: true });
    stable.drop(4);
    expect(stable.horse(4)).toBeNull();
    expect(stable.boxes()).toEqual([3]);
    stable.drop(4); // a horse that is not there: nothing happens
    expect(parent.getObjectsByProperty('name', 'horse')).toHaveLength(1);
  });
});
