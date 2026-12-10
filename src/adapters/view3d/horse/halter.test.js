// The halter and the two parts of the saddle gear (STA-028): the halter geometry (triangles, skin,
// fit on the head of horse and pony), the vertex attribute `part` of the saddle gear (0 saddle, 1
// bridle), the halter of the stable horse (made on demand, given back at 0) and the saddle gear
// without bridle and reins.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGeometryCache } from './geometry-cache.js';
import {
  buildBodyGeometry,
  buildHalterGeometry,
  buildTackGeometry,
  halterRingPoint,
} from './geometry.js';
import { createHorse } from './index.js';
import { createVertexColorMaterial } from './material.js';
import { PROFILES } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

const LEVELS = ['low', 'medium', 'high'];
const SIZES = ['horse', 'pony'];
const HALTER_TRIANGLES = { low: 300, medium: 600, high: 1000 };
const HEAD_BONES = ['head', 'neck3', 'jaw'];

/** The ring of the halter in the space of the size. */
const ringOf = (profile) => {
  const ref = halterRingPoint();
  const o = profile.place ? profile.place(ref, { x: 0, y: 0, z: 0 }) : ref;
  return new THREE.Vector3(o.x, o.y, o.z);
};

const build = (size) => {
  const profile = PROFILES[size];
  const skeleton = createSkeletonBones(profile);
  return { profile, index: skeleton.index, names: skeleton.list.map((b) => b.name) };
};

/** The bone that carries a vertex most. */
const dominant = (geometry, i, names) => {
  const w = geometry.attributes.skinWeight.array;
  const s = geometry.attributes.skinIndex.array;
  let best = 0;
  for (let k = 1; k < 4; k++) if (w[i * 4 + k] > w[i * 4 + best]) best = k;
  return names[s[i * 4 + best]];
};

describe('vertex attribute part of the saddle gear', () => {
  for (const size of SIZES) {
    for (const level of LEVELS) {
      it(`marks the bridle with 1 and the saddle, girth and wraps with 0 (${size}, ${level})`, () => {
        const { profile, index, names } = build(size);
        const tack = buildTackGeometry(index, level, profile);
        const part = tack.attributes.part;
        expect(part.itemSize).toBe(1);
        expect(part.count).toBe(tack.attributes.position.count);
        let bridle = 0;
        let saddle = 0;
        for (let i = 0; i < part.count; i++) {
          expect([0, 1]).toContain(part.array[i]);
          const onHead = HEAD_BONES.includes(dominant(tack, i, names));
          expect(part.array[i] === 1).toBe(onHead);
          if (part.array[i] === 1) bridle += 1;
          else saddle += 1;
        }
        expect(bridle).toBeGreaterThan(40);
        expect(saddle).toBeGreaterThan(bridle);
        // the bit rings are the last vertices: they belong to the bridle
        expect(part.array[part.count - 1]).toBe(1);
      });
    }
  }
});

describe('material of the saddle gear with two parts', () => {
  const SHADER = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <clipping_planes_fragment>',
  };
  const fade = { uFade: { value: 0.5 }, uBridle: { value: 0.25 } };

  for (const level of ['low', 'medium']) {
    it(`fades the part of a pixel with its own value and keeps one program key (${level})`, () => {
      const material = createVertexColorMaterial(level, 0.55, { fade });
      const shader = { ...SHADER, uniforms: {} };
      material.onBeforeCompile(shader);
      expect(material.customProgramCacheKey()).toBe(
        level === 'low' ? 'zhf-tack-part-low' : 'zhf-tack-part-std',
      );
      expect(shader.uniforms.uFade).toBe(fade.uFade);
      expect(shader.uniforms.uBridle).toBe(fade.uBridle);
      expect(shader.vertexShader).toContain('attribute float part;');
      expect(shader.vertexShader).toContain('vPart = part;');
      expect(shader.fragmentShader).toContain('float hzGear = vPart > 0.5 ? uBridle : uFade;');
      expect(shader.fragmentShader).toContain(
        'if (hzGear < 1.0 && hzBayer(gl_FragCoord.xy) >= hzGear) discard;',
      );
    });
  }
});

describe('halter geometry', () => {
  for (const size of SIZES) {
    for (const level of LEVELS) {
      describe(`${size}, ${level}`, () => {
        const { profile, index, names } = build(size);
        const halter = buildHalterGeometry(index, level, profile);

        it('has few triangles, all of them valid', () => {
          const triangles = halter.index.count / 3;
          expect(triangles).toBeGreaterThan(40);
          expect(triangles).toBeLessThanOrEqual(HALTER_TRIANGLES[level]);
          const count = halter.attributes.position.count;
          for (const i of halter.index.array) expect(i).toBeLessThan(count);
        });

        it('is skinned to the head and carries colour and part', () => {
          const count = halter.attributes.position.count;
          expect(halter.attributes.color.itemSize).toBe(3);
          expect(halter.attributes.part.count).toBe(count);
          for (let i = 0; i < count; i++) {
            expect(halter.attributes.part.array[i]).toBe(0);
            expect(HEAD_BONES).toContain(dominant(halter, i, names));
            let sum = 0;
            for (let k = 0; k < 4; k++) sum += halter.attributes.skinWeight.array[i * 4 + k];
            expect(sum).toBeCloseTo(1, 4);
          }
        });

        it('is a strong red', () => {
          const c = halter.attributes.color.array;
          let red = 0;
          for (let i = 0; i < c.length; i += 3) if (c[i] > 2 * c[i + 1] + 0.05) red += 1;
          expect(red / (c.length / 3)).toBeGreaterThan(0.7);
        });

        it('lies on the head: the inner side touches it, the outer side stays within 15 mm', () => {
          const body = buildBodyGeometry(index, 'high', profile);
          const bp = body.attributes.position.array;
          const headTriangles = [];
          const bi = body.index.array;
          for (let t = 0; t < bi.length; t += 3) {
            if (![0, 1, 2].every((k) => HEAD_BONES.includes(dominant(body, bi[t + k], names))))
              continue;
            headTriangles.push(
              new THREE.Triangle(
                new THREE.Vector3(bp[bi[t] * 3], bp[bi[t] * 3 + 1], bp[bi[t] * 3 + 2]),
                new THREE.Vector3(bp[bi[t + 1] * 3], bp[bi[t + 1] * 3 + 1], bp[bi[t + 1] * 3 + 2]),
                new THREE.Vector3(bp[bi[t + 2] * 3], bp[bi[t + 2] * 3 + 1], bp[bi[t + 2] * 3 + 2]),
              ),
            );
          }
          const ring = ringOf(profile);
          const hp = halter.attributes.position.array;
          const p = new THREE.Vector3();
          const q = new THREE.Vector3();
          const distances = [];
          for (let i = 0; i < hp.length; i += 3) {
            p.set(hp[i], hp[i + 1], hp[i + 2]);
            if (p.distanceTo(ring) < 0.045) continue; // the ring itself
            let d = Infinity;
            for (const tri of headTriangles)
              d = Math.min(d, tri.closestPointToPoint(p, q).distanceTo(p));
            distances.push(d);
          }
          expect(distances.length).toBeGreaterThan(30);
          // the inner side of the shell rests on the skin (2 mm under it, the chord of the low
          // mesh included), the outer side is as thick as the strap and no more
          const touching = distances.filter((d) => d <= 0.004).length / distances.length;
          expect(touching).toBeGreaterThanOrEqual(0.3);
          expect(Math.max(...distances)).toBeGreaterThanOrEqual(0.005);
          expect(Math.max(...distances)).toBeLessThanOrEqual(0.015);
        });

        it('has its ring under the chin, in front of the noseband and below the jaw line', () => {
          const ring = ringOf(profile);
          const hp = halter.attributes.position.array;
          let reach = Infinity;
          for (let i = 0; i < hp.length; i += 3) {
            reach = Math.min(
              reach,
              Math.hypot(hp[i] - ring.x, hp[i + 1] - ring.y, hp[i + 2] - ring.z),
            );
          }
          expect(reach).toBeLessThan(0.03);
        });
      });
    }
  }
});

const DT = 1 / 60;
const HALT = { gait: 'halt', speed: 0, turnRate: 0, y: 0 };
const named = (horse, name) => horse.object.getObjectByName(name);

function stable(extra = {}) {
  const cache = createGeometryCache();
  const horse = createHorse({
    rider: false,
    tack: false,
    care: true,
    quality: 'medium',
    geometryCache: cache,
    ...extra,
  });
  return { horse, cache };
}
const parts = (cache) => cache.entries().map((e) => `${e.part}/${e.detail}`);
const run = (horse, seconds) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) horse.update(DT, HALT);
};

describe('halter of the stable horse', () => {
  it('is made when it is first shown and given back at 0', () => {
    const { horse, cache } = stable();
    expect(named(horse, 'horse-halter')).toBeUndefined();
    expect(horse.gearState()).toMatchObject({ bridle: true, halter: 0 });
    horse.setHalter(1);
    run(horse, 0.1);
    const mesh = named(horse, 'horse-halter');
    expect(mesh.visible).toBe(true);
    expect(mesh.isSkinnedMesh).toBe(true);
    expect(mesh.geometry.index.count / 3).toBeLessThanOrEqual(HALTER_TRIANGLES.medium);
    expect(parts(cache)).toContain('halter/medium');
    expect(horse.gearState().halter).toBe(1);
    horse.setHalter(0);
    expect(mesh.visible).toBe(false);
    expect(parts(cache)).not.toContain('halter/medium');
    expect(horse.gearState().halter).toBe(0);
  });

  it('is one draw call with the same program as the saddle gear, and follows the quality', () => {
    const { horse, cache } = stable();
    horse.setHalter(1);
    horse.setTack(1);
    run(horse, 0.1);
    const mesh = named(horse, 'horse-halter');
    expect(mesh.material.customProgramCacheKey()).toBe(
      named(horse, 'horse-tack').material.customProgramCacheKey(),
    );
    horse.setQuality('high');
    run(horse, 0.1);
    expect(parts(cache)).toContain('halter/high');
    expect(parts(cache)).not.toContain('halter/medium');
    horse.setHalter(0);
    expect(parts(cache).some((p) => p.startsWith('halter'))).toBe(false);
  });

  it('is a stable-horse feature: a horse without care ignores it', () => {
    const riding = createHorse({ rider: false, tack: false, quality: 'medium' });
    riding.setHalter(1);
    expect(named(riding, 'horse-halter')).toBeUndefined();
  });

  it('gives the geometry back with the horse', () => {
    const { horse, cache } = stable();
    horse.setHalter(1);
    horse.dispose();
    expect(cache.entries()).toEqual([]);
  });
});

describe('saddle gear without bridle', () => {
  it('shows the saddle without bridle and reins, and brings them back', () => {
    const { horse } = stable();
    horse.setTack(1, { bridle: false });
    run(horse, 0.1);
    const tack = named(horse, 'horse-tack');
    expect(tack.visible).toBe(true);
    expect(named(horse, 'horse-reins').visible).toBe(false);
    expect(horse.gearState().bridle).toBe(false);
    expect(horse.gearState().bridleFade).toBe(0);
    horse.setTack(1);
    run(horse, 0.1);
    expect(named(horse, 'horse-reins').visible).toBe(true);
    expect(horse.gearState().bridle).toBe(true);
    expect(horse.gearState().bridleFade).toBe(1);
  });

  it('fades the bridle with the saddle gear', () => {
    const { horse } = stable();
    horse.setTack(0.5);
    const { fade, bridleFade } = horse.gearState();
    expect(fade).toBeGreaterThan(0);
    expect(fade).toBeLessThan(1);
    expect(bridleFade).toBe(fade);
    horse.setTack(0.5, { bridle: false });
    expect(horse.gearState().bridleFade).toBe(0);
    expect(horse.gearState().fade).toBe(fade);
  });
});
