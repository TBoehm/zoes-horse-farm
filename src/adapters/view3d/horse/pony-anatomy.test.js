// The pony body (STA-009): same vertices as the horse, placed by `place`; measures of the pony.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  barrelWidth,
  bodyLength,
  buttockOverhang,
  croupHeight,
  hindquarterGap,
  hipWidth,
  hockHeight,
  maneDrop,
  maneThickness,
  plumbBehindHock,
  pointOfButtockZ,
  pointOfShoulderZ,
  rearOutlineZ,
  rearWidth,
  standingLength,
  tailLength,
  topline,
  underline,
  withoutHair,
  withersHeight,
} from './anatomy-metrics.js';
import { buildBodyGeometry, buildTackGeometry, TORSO_Z0 } from './geometry.js';
import { createHorse } from './index.js';
import { PROFILES } from './profile.js';
import { createRng } from '../textures.js';
import { createSkeletonBones } from './skeleton.js';

const LEVELS = ['low', 'medium', 'high'];
const index = createSkeletonBones().index;
const horse = PROFILES.horse;
const pony = PROFILES.pony;
const body = {
  horse: Object.fromEntries(LEVELS.map((l) => [l, buildBodyGeometry(index, l, horse)])),
  pony: Object.fromEntries(LEVELS.map((l) => [l, buildBodyGeometry(index, l, pony)])),
};
const tack = {
  horse: Object.fromEntries(LEVELS.map((l) => [l, buildTackGeometry(index, l, horse)])),
  pony: Object.fromEntries(LEVELS.map((l) => [l, buildTackGeometry(index, l, pony)])),
};

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const attr = (g, name) => g.attributes[name].array;

describe('same body places (pony from the horse)', () => {
  for (const level of LEVELS) {
    it(`${level}: the pony vertices are place(horse vertex) and everything else is the same`, () => {
      const h = body.horse[level];
      const p = body.pony[level];
      expect(p.attributes.position.count).toBe(h.attributes.position.count);
      expect(same(p.index.array, h.index.array)).toBe(true);
      expect(same(attr(p, 'aMat'), attr(h, 'aMat'))).toBe(true);
      const hp = attr(h, 'position');
      const pp = attr(p, 'position');
      const mat = attr(h, 'aMat');
      const si = attr(h, 'skinIndex');
      const sw = attr(h, 'skinWeight');
      const ears = [index.Lear, index.Rear];
      const out = { x: 0, y: 0, z: 0 };
      let checked = 0;
      let worst = 0;
      for (let i = 0; i < hp.length / 3; i++) {
        const isHair = mat[i * 4] > 0.5;
        const isEar = [0, 1, 2, 3].some((k) => sw[i * 4 + k] > 0 && ears.includes(si[i * 4 + k]));
        if (isHair || isEar) continue;
        // skin attributes and shader patterns do not depend on the size (rest = reference space)
        for (const [name, size] of [
          ['skinIndex', 4],
          ['skinWeight', 4],
          ['aRest', 3],
          ['aFace', 3],
        ])
          for (let k = 0; k < size; k++)
            expect(attr(p, name)[i * size + k]).toBe(attr(h, name)[i * size + k]);
        pony.place({ x: hp[i * 3], y: hp[i * 3 + 1], z: hp[i * 3 + 2] }, out);
        worst = Math.max(
          worst,
          Math.abs(out.x - pp[i * 3]),
          Math.abs(out.y - pp[i * 3 + 1]),
          Math.abs(out.z - pp[i * 3 + 2]),
        );
        checked++;
      }
      expect(checked).toBeGreaterThan(h.attributes.position.count * 0.8);
      expect(worst).toBeLessThan(1e-5); // float32 positions
    });

    it(`${level}: the tack is place(horse tack)`, () => {
      const h = tack.horse[level];
      const p = tack.pony[level];
      expect(same(p.index.array, h.index.array)).toBe(true);
      expect(same(attr(p, 'color'), attr(h, 'color'))).toBe(true);
      const hp = attr(h, 'position');
      const pp = attr(p, 'position');
      const out = { x: 0, y: 0, z: 0 };
      let worst = 0;
      for (let i = 0; i < hp.length / 3; i++) {
        pony.place({ x: hp[i * 3], y: hp[i * 3 + 1], z: hp[i * 3 + 2] }, out);
        worst = Math.max(
          worst,
          Math.abs(out.x - pp[i * 3]),
          Math.abs(out.y - pp[i * 3 + 1]),
          Math.abs(out.z - pp[i * 3 + 2]),
        );
      }
      expect(worst).toBeLessThan(1e-5);
    });

    it(`${level}: the horse geometry is the same with and without the horse profile`, () => {
      const a = buildBodyGeometry(index, level);
      const b = body.horse[level];
      for (const name of Object.keys(a.attributes))
        expect(same(attr(a, name), attr(b, name))).toBe(true);
      const t = buildTackGeometry(index, level);
      for (const name of Object.keys(t.attributes))
        expect(same(attr(t, name), attr(tack.horse[level], name))).toBe(true);
    });
  }
});

const P = pony;
const H = horse;
const W = withersHeight(P);

describe('pony measures (table)', () => {
  it('withers are 1.38-1.42 m high (a pony is under 1.47 m)', () => {
    expect(W).toBeGreaterThanOrEqual(1.38);
    expect(W).toBeLessThanOrEqual(1.42);
    expect(withersHeight(H)).toBeGreaterThan(1.62);
  });

  it('the chest is 0.50-0.55 × withers deep (the horse: 0.445)', () => {
    const z = 0.47; // withers
    const depth = (profile) =>
      (topline(z, profile) - underline(z, profile)) / withersHeight(profile);
    expect(depth(P)).toBeGreaterThanOrEqual(0.5);
    expect(depth(P)).toBeLessThanOrEqual(0.55);
    expect(depth(H)).toBeLessThan(0.46);
  });

  it('the body is 1.0-1.1 × withers long', () => {
    expect(bodyLength(P) / W).toBeGreaterThanOrEqual(1.0);
    expect(bodyLength(P) / W).toBeLessThanOrEqual(1.1);
  });

  it('the croup is within 2 cm of the withers; point of buttock, plumb line as for the horse', () => {
    expect(Math.abs(croupHeight(P) - W)).toBeLessThanOrEqual(0.02);
    expect(buttockOverhang(P)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(plumbBehindHock(P))).toBeLessThanOrEqual(0.1);
  });
});

describe.each(LEVELS)('pony measures on the mesh (%s)', (level) => {
  const g = body.pony[level];
  const gh = body.horse[level];
  const bare = withoutHair(g);

  it('withers 1.38-1.42 m: highest trunk vertex above the withers', () => {
    const p = bare.attributes.position.array;
    let top = 0;
    for (const i of new Set(bare.index.array)) {
      const z = p[i * 3 + 2];
      if (z > P.rest.root[2] && z < P.rest.neck[0][2] * 0.95 && p[i * 3 + 1] > top)
        top = p[i * 3 + 1];
    }
    expect(top).toBeGreaterThanOrEqual(1.38);
    expect(top).toBeLessThanOrEqual(1.43);
  });

  it('the body from point of shoulder to point of buttock is 1.0-1.1 × withers', () => {
    const length = pointOfShoulderZ(bare, P) - pointOfButtockZ(bare, P);
    expect(length / W).toBeGreaterThanOrEqual(1.0);
    expect(length / W).toBeLessThanOrEqual(1.1);
  });

  it('the chest is 0.50-0.55 × withers deep on the mesh', () => {
    // the lowest vertex of the trunk between the forelegs and the belly at the withers z
    const p = bare.attributes.position.array;
    const z = placeWithersZ();
    let low = Infinity;
    for (const i of new Set(bare.index.array)) {
      if (Math.abs(p[i * 3 + 2] - z) < 0.03 && Math.abs(p[i * 3]) < 0.04 && p[i * 3 + 1] > 0.4)
        low = Math.min(low, p[i * 3 + 1]);
    }
    expect((W - low) / W).toBeGreaterThanOrEqual(0.5);
    expect((W - low) / W).toBeLessThanOrEqual(0.55);
  });

  it('the trunk is sturdier: barrel width / withers is more than 0.02 above the horse', () => {
    expect(barrelWidth(g, P) / W).toBeGreaterThan(barrelWidth(gh, H) / withersHeight(H) + 0.02);
  });

  it('the mane is thicker, falls further and the tail is longer (× withers)', () => {
    const wh = withersHeight(H);
    expect(maneThickness(g, P) / W).toBeGreaterThanOrEqual((1.3 * maneThickness(gh, H)) / wh);
    expect(maneDrop(g, P) / W).toBeGreaterThanOrEqual((1.15 * maneDrop(gh, H)) / wh);
    expect(tailLength(g, P) / W).toBeGreaterThanOrEqual((1.1 * tailLength(gh, H)) / wh);
  });

  it('the hindquarters: no wider than the trunk, taper at the hock, one mass, no knobs', () => {
    const heights = Array.from({ length: 13 }, (_, i) => 0.4 + i * 0.08);
    const barrel = barrelWidth(g, P);
    for (const y of heights) expect(rearWidth(g, y, P)).toBeLessThanOrEqual(barrel + 1e-6);
    const widest = Math.max(...heights.map((y) => rearWidth(g, y, P)));
    expect(rearWidth(g, hockHeight(P), P)).toBeLessThanOrEqual(0.6 * widest);
    let last = Infinity;
    for (let y = 0.85; y >= hockHeight(P); y -= 0.04) {
      const w = rearWidth(g, y, P);
      expect(w, `y = ${y.toFixed(2)}`).toBeLessThanOrEqual(last + 0.01);
      last = w;
    }
    expect(hindquarterGap(g, P)).toBeLessThanOrEqual(0.005);
    expect(hipWidth(g, P)).toBeGreaterThan(0.2);
  });

  it('the point of buttock: the buttocks end behind the root of the tail by at most 0.10 m, nothing behind', () => {
    expect(buttockOverhang(P)).toBeLessThanOrEqual(0.1);
    const z0 = P.place({ x: 0, y: 1.3, z: TORSO_Z0 }, { x: 0, y: 0, z: 0 }).z;
    for (let y = 0.7; y <= 1.15; y += 0.05)
      expect(rearOutlineZ(g, y), `y = ${y.toFixed(2)}`).toBeGreaterThanOrEqual(z0 - 0.01);
    // the underline rises towards the end of the body
    let last = -Infinity;
    for (let z = -0.55; z >= -0.82; z -= 0.01) {
      const u = underline(z, P);
      expect(u).toBeGreaterThanOrEqual(last - 1e-9);
      last = u;
    }
  });

  it('the saddle sits behind the withers at the same distance (x the body length factor) as on the horse', () => {
    // The saddle vertices: dark leather on the trunk bones (the bridle sits on the head and neck).
    function saddleFront(geo, size) {
      const names = createSkeletonBones(PROFILES[size]).list.map((bone) => bone.name);
      const trunk = new Set(['root', 'spineFront', 'spineRear'].map((n) => names.indexOf(n)));
      const p = geo.attributes.position.array;
      const c = geo.attributes.color.array;
      const si = geo.attributes.skinIndex.array;
      const sw = geo.attributes.skinWeight.array;
      let zMax = -Infinity;
      let found = 0;
      for (let i = 0; i < p.length / 3; i++) {
        let w = 0;
        for (let k = 0; k < 4; k++) if (trunk.has(si[i * 4 + k])) w += sw[i * 4 + k];
        const leather = c[i * 3] > c[i * 3 + 1] && c[i * 3 + 1] > c[i * 3 + 2] && c[i * 3] < 0.12;
        if (w < 0.99 || !leather) continue;
        found++;
        zMax = Math.max(zMax, p[i * 3 + 2]);
      }
      expect(found).toBeGreaterThan(0);
      return zMax;
    }
    const withers = (size) =>
      PROFILES[size].place
        ? PROFILES[size].place({ x: 0, y: 1.3, z: 0.47 }, { x: 0, y: 0, z: 0 }).z
        : 0.47;
    const offsetHorse = saddleFront(tack.horse[level], 'horse') - withers('horse');
    const offsetPony = saddleFront(tack.pony[level], 'pony') - withers('pony');
    // the saddle does not reach in front of the withers, and keeps its place relative to them
    expect(offsetPony).toBeLessThanOrEqual(0);
    expect(Math.abs(offsetPony - offsetHorse * 0.87)).toBeLessThanOrEqual(0.005);
  });
});

function placeWithersZ() {
  return P.place({ x: 0, y: 1.3, z: 0.47 }, { x: 0, y: 0, z: 0 }).z;
}

describe('pony skeleton', () => {
  const horseBones = createSkeletonBones(H);
  const ponyBones = createSkeletonBones(P);

  it('has the same bones in the same order as the horse (the skin indices stay valid)', () => {
    expect(ponyBones.list.map((b) => b.name)).toEqual(horseBones.list.map((b) => b.name));
    expect(ponyBones.index).toEqual(horseBones.index);
  });

  it('the horse skeleton is the same with and without the horse profile', () => {
    const plain = createSkeletonBones();
    plain.list.forEach((b, i) => {
      expect(b.position.toArray()).toEqual(horseBones.list[i].position.toArray());
      expect(b.quaternion.toArray()).toEqual(horseBones.list[i].quaternion.toArray());
    });
  });

  it('the rest of the pony bones is place(rest of the horse bones) for the joints of the body', () => {
    const out = { x: 0, y: 0, z: 0 };
    for (const name of [
      'root',
      'spineFront',
      'Lhumerus',
      'Rfcannon',
      'Lfemur',
      'Rhcannon',
      'tail3',
    ]) {
      const h = horseBones.bones[name].userData.rest;
      P.place({ x: h.x, y: h.y, z: h.z }, out);
      const r = ponyBones.bones[name].userData.rest;
      expect([r.x, r.y, r.z]).toEqual([out.x, out.y, out.z]);
    }
    expect(ponyBones.bones.root.userData.rest.y).toBeLessThan(1.1);
  });

  it('the mane bones follow the placed neck: z along the neck, y towards the crest', () => {
    for (let k = 1; k <= 5; k++) {
      const q = ponyBones.bones[`mane${k}`].userData.restQuaternion;
      const z = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const y = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      expect(z.y).toBeGreaterThan(0); // the neck rises
      expect(z.z).toBeGreaterThan(0.3);
      expect(y.y).toBeGreaterThan(0.3); // the crest is up
      expect(y.dot(z)).toBeCloseTo(0, 9);
      const hq = horseBones.bones[`mane${k}`].userData.restQuaternion;
      const hz = new THREE.Vector3(0, 0, 1).applyQuaternion(hq);
      expect(z.angleTo(hz)).toBeLessThan(0.3); // a similar line, not the same
    }
  });

  it('the legs are shorter and the hooves stand on the ground', () => {
    const hoof = (b, name) => b.bones[name].userData.rest;
    expect(hoof(ponyBones, 'Lfpastern').y).toBeLessThan(hoof(horseBones, 'Lfpastern').y);
    expect(P.rest.front.hoof[1]).toBe(0);
    expect(P.rest.hind.hoof[1]).toBe(0);
  });
});

describe('standing length (A6, A7)', () => {
  const lengths = { horse: standingLength('horse'), pony: standingLength('pony') };

  it('is the sum of the part in front of and behind the reference point, frozen', () => {
    for (const size of ['horse', 'pony']) {
      const l = lengths[size];
      expect(l.total).toBeCloseTo(l.front + l.rear, 9);
      expect(l.rearTail).toBeGreaterThanOrEqual(l.rear);
      expect(l.front).toBeGreaterThan(0.5);
      expect(l.rear).toBeGreaterThan(1);
      expect(Object.isFrozen(l)).toBe(true);
    }
  });

  it('is shorter for the pony', () => {
    expect(lengths.pony.total).toBeLessThan(lengths.horse.total);
    expect(lengths.pony.rear).toBeLessThan(lengths.horse.rear);
  });

  it('is measured at the muzzle and the buttock of the real model', () => {
    // a horse is about 2.4-2.8 m from the muzzle to the buttock, a pony about 2.0-2.4 m
    expect(lengths.horse.total).toBeGreaterThan(2.3);
    expect(lengths.horse.total).toBeLessThan(2.9);
    expect(lengths.pony.total).toBeGreaterThan(1.9);
    expect(lengths.pony.total).toBeLessThan(2.5);
  });
});

describe('standing pony (posed, A11)', () => {
  it('plumb line from the point of buttock falls at most 0.10 m behind the hock bone', () => {
    const animal = createHorse({
      quality: 'high',
      rider: false,
      tack: false,
      rng: createRng(4),
      size: 'pony',
    });
    for (let i = 0; i < 90; i++) animal.update(1 / 60, { gait: 'halt', speed: 0 });
    animal.object.updateMatrixWorld(true);
    const mesh = animal.object.getObjectByName('horse-body');
    const n = mesh.geometry.attributes.position.count;
    const pos = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      mesh.getVertexPosition(k, v);
      pos.set([v.x, v.y, v.z], k * 3);
    }
    const posed = withoutHair({
      attributes: { position: { array: pos }, aMat: mesh.geometry.attributes.aMat },
      index: mesh.geometry.index,
    });
    const hock = new THREE.Vector3();
    mesh.skeleton.getBoneByName('Lhcannon').getWorldPosition(hock);
    mesh.worldToLocal(hock);
    const plumb = hock.z - pointOfButtockZ(posed, pony);
    animal.dispose();
    expect(plumb).toBeLessThanOrEqual(0.1);
    expect(plumb).toBeGreaterThanOrEqual(-0.1);
  });
});

describe('hair stays out of the painted leg-wrap band', () => {
  // material.js paints leg wraps on the 'low' level for every vertex with 0.19 < aRest.y < 0.43 that
  // is not a hoof; the lengthened tail of the pony must not reach into that band of the rest space.
  for (const size of ['horse', 'pony']) {
    for (const level of LEVELS) {
      it(`${size} ${level}: no hair vertex has aRest.y inside [0.19, 0.45]`, () => {
        const g = body[size][level];
        const mat = attr(g, 'aMat');
        const rest = attr(g, 'aRest');
        let hair = 0;
        for (let i = 0; i < mat.length / 4; i++) {
          if (mat[i * 4] < 0.5) continue;
          hair++;
          const y = rest[i * 3 + 1];
          expect(y > 0.19 && y < 0.45, `vertex ${i}: aRest.y = ${y.toFixed(3)}`).toBe(false);
        }
        expect(hair).toBeGreaterThan(0);
      });
    }
  }
});
