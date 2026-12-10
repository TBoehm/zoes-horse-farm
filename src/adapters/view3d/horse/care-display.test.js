// The care look on the stable horse (STA-010): materials and shader text, the values of `setLook`,
// shine, blanket, saddle gear, changes of appearance, quality and tier, loss of the 3D context, and
// what stays as it was on the riding horse.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SPOTS } from '../../../domain/stable/grooming.js';
import { sceneStats } from '../../../../tests/support/scene-stats.js';
import { collectGpuObjects, createGpuEpoch } from '../resilience.js';
import { DIRT, SHINE, SPOT, SWEAT, WET, glslFloat, tackFade } from './care-look.js';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import { createGeometryCache } from './geometry-cache.js';
import { createHorse } from './index.js';
import { HORSE_GEOMETRY, gearMetrics, horseTriangles } from './render-metrics.js';
import {
  applyCareLook,
  createCoatMaterial,
  createCoatUniforms,
  createVertexColorMaterial,
} from './material.js';

const SHADER_INCLUDES = {
  vertexShader: '#include <common>\n#include <begin_vertex>',
  fragmentShader:
    '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <clipping_planes_fragment>\n#include <lights_fragment_end>',
};

/** What three.js does with a material: calls onBeforeCompile with the shader sources. */
function compile(material) {
  const shader = { uniforms: {}, ...SHADER_INCLUDES };
  material.onBeforeCompile(shader);
  return shader;
}

describe('material: the riding horse program stays as it was', () => {
  for (const level of ['low', 'medium', 'high']) {
    it(`has no care code and the old program key on ${level}`, () => {
      const uniforms = createCoatUniforms();
      const material = createCoatMaterial(level, uniforms);
      const shader = compile(material);
      expect(material.customProgramCacheKey()).toBe(
        level === 'low' ? 'zhf-horse-coat-low' : 'zhf-horse-coat-std',
      );
      expect(material.defines?.HORSE_CARE).toBeUndefined();
      expect(shader.fragmentShader).not.toMatch(/horseCare|uDirt|uSweat|uWet|uShine|hzGloss/);
      expect(shader.fragmentShader).not.toContain('lights_fragment_end>\n#if');
      expect(Object.keys(shader.uniforms)).not.toContain('uDirt');
      // the new values of every program leave the riding horse as it was
      expect(uniforms.uWraps.value).toBe(1);
      expect(uniforms.uDorsal.value).toBe(0);
      expect(shader.fragmentShader).toContain('uDorsal > 0.5');
      expect(material.defines?.HORSE_LOW).toBe(level === 'low' ? '' : undefined);
    });
  }

  it('leaves the tack material without a program of its own', () => {
    for (const level of ['low', 'medium', 'high']) {
      const material = createVertexColorMaterial(level, 0.55);
      expect(material.onBeforeCompile.toString()).toBe(
        new THREE.MeshBasicMaterial().onBeforeCompile.toString(),
      );
      expect(material.vertexColors).toBe(true);
    }
  });
});

describe('material: the care program', () => {
  for (const level of ['low', 'medium', 'high']) {
    it(`is its own program with HORSE_CARE on ${level}`, () => {
      const uniforms = createCoatUniforms({ care: true });
      const material = createCoatMaterial(level, uniforms, { care: true });
      const shader = compile(material);
      expect(material.customProgramCacheKey()).toBe(
        level === 'low' ? 'zhf-horse-coat-low-care' : 'zhf-horse-coat-std-care',
      );
      expect(material.defines.HORSE_CARE).toBe('');
      expect(material.defines.HORSE_LOW).toBe(level === 'low' ? '' : undefined);
      const text = shader.fragmentShader;
      expect(text).toContain('horseCare(horseCoat())');
      expect(text).toContain('uniform float uDirt[14]');
      expect(text).toContain('int hzSpot(');
      // the highlight is added after the lights, on every level
      expect(text).toMatch(/lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0/);
      // the line is inserted after the roughness chunk; the Lambert material (low) has no such chunk,
      // so there the replacement is a no-op in three.js
      expect(text).toContain('if (hzGloss > 0.0) roughnessFactor');
      // every care path is switched off by its value
      for (const guard of [
        'if (uWet > 0.0)',
        'if (uSweat > 0.0)',
        'if (a > 0.0)',
        'if (s > 0.0)',
      ]) {
        expect(text, guard).toContain(guard);
      }
      for (const key of ['uDirt', 'uSweat', 'uWet', 'uShine', 'uWraps', 'uDorsal']) {
        expect(Object.keys(shader.uniforms), key).toContain(key);
      }
    });
  }

  it('keeps the wet gloss off the eyes and the inner ears, like the shine, so the eye glint stays sharp', () => {
    const text = compile(
      createCoatMaterial('high', createCoatUniforms({ care: true }), { care: true }),
    ).fragmentShader;
    expect(text).toContain('float noEye = clamp(1.0 - vMat.z - vMat.w, 0.0, 1.0);');
    expect(text).toContain('shine = uShine * noEye;');
    expect(text).toContain('gloss *= noEye;');
    // the eye mask is applied before the gloss reaches the roughness
    expect(text.indexOf('gloss *= noEye;')).toBeLessThan(text.indexOf('hzGloss = lit'));
  });

  it('caps the light that the shine adds with a soft limit and scales it linearly with the gloss', () => {
    const text = compile(
      createCoatMaterial('high', createCoatUniforms({ care: true }), { care: true }),
    ).fragmentShader;
    expect(text).toContain(
      `hzShineAdd = ${glslFloat(WET.specCap)} * (vec3(1.0) - exp(-hzShineAdd / ${glslFloat(WET.specCap)})) * hzLit;`,
    );
    expect(text).toContain('totalEmissiveRadiance += hzShineAdd');
  });

  it('applies the face strip factor to the dust of the head only, with the front-ness first', () => {
    const material = createCoatMaterial('high', createCoatUniforms({ care: true }), { care: true });
    const text = compile(material).fragmentShader;
    expect(text).toContain(
      `if (spot == ${SPOT.head}) dust *= mix(1.0, ${glslFloat(DIRT.faceFront)}, hzFaceStrip(vFace.z, vFace.y));`,
    );
    expect(text.match(/hzFaceStrip\(/g)).toHaveLength(2); // the definition and this one call
    // the dust is mixed first and the mud on top of it, and both take the gloss away together
    const dust = text.indexOf('col = mix(col, hzDustColor, dust);');
    const mud = text.indexOf('col = mix(col, hzDirtColor, mud);');
    expect(dust).toBeGreaterThan(0);
    expect(mud).toBeGreaterThan(dust);
  });

  it('writes the dust opacity of mane and tail into the shader text', () => {
    const material = createCoatMaterial('high', createCoatUniforms({ care: true }), { care: true });
    const text = compile(material).fragmentShader;
    expect(text).toContain(`spot == ${SPOT.mane}) return ${glslFloat(DIRT.opacity.hair)} * veil;`);
  });

  it('has one low-frequency noise octave for the dirt, the same on low and on the other levels', () => {
    for (const level of ['low', 'medium', 'high']) {
      const material = createCoatMaterial(level, createCoatUniforms({ care: true }), {
        care: true,
      });
      const text = compile(material).fragmentShader;
      const dirtNoise = text.match(
        /float n01 = hzNoise\(p \* ([\d.]+) \+ vec3\(5\.1, 2\.3, 9\.7\)\)/,
      );
      expect(dirtNoise?.[1], level).toBe(glslFloat(DIRT.scale));
      // the care function calls the noise three times in all (wet strands, lather, dirt): the dirt
      // has this one octave and no other, whatever the level
      const care = text.slice(text.indexOf('vec3 horseCare(vec3 col)'));
      expect(care.match(/hzNoise\(/g), level).toHaveLength(3);
      expect(care.match(/n01/g)?.length, level).toBeGreaterThan(0);
      // and the define that decides which part is compiled belongs to low only
      expect(material.defines.HORSE_LOW, level).toBe(level === 'low' ? '' : undefined);
    }
  });

  it('takes the gloss away under dirt and keeps every gloss path behind its value', () => {
    const text = compile(
      createCoatMaterial('high', createCoatUniforms({ care: true }), { care: true }),
    ).fragmentShader;
    expect(text).toContain('if (uShine > 0.0 || gloss > 0.0 || glossSweat > 0.0)');
    expect(text).toContain('matte = hzDirtMatte(mud, dust);');
    expect(text).toContain('gloss *= keep;');
    expect(text).toContain('glossSweat *= matte;');
  });

  it('fades the painted leg wraps of low with the dither of the saddle gear (care program only)', () => {
    const wraps = (care) =>
      compile(createCoatMaterial('low', createCoatUniforms({ care }), { care })).fragmentShader;
    const care = wraps(true);
    expect(care).toContain('#ifdef HORSE_CARE\n    // the stable horse fades the wraps in');
    expect(care).toContain('float wrapOn = step(hzBayer(gl_FragCoord.xy), uWraps);');
    expect(care).toContain('cannon * step(p.y, 0.45) * wrapOn');
    // the riding horse takes the value as it is (the branch that is compiled has no dither)
    expect(wraps(false)).toContain('#else\n    float wrapOn = uWraps;');
  });

  it('gives the sweat sheen no light-coat boost and a cap, so sweat never bleaches a grey', () => {
    for (const level of ['low', 'medium', 'high']) {
      const text = compile(
        createCoatMaterial(level, createCoatUniforms({ care: true }), { care: true }),
      ).fragmentShader;
      // the boost multiplies the wet and shine part only; the sweat part is added capped
      expect(text).toMatch(/hzSpec \* \(1\.0 \+ mix\([\d.]+, [\d.]+, hzShineShare\) \* hzLight\)/);
      // only the narrow lobe, capped by a cap that follows the coat (small on all but black)
      expect(text).toContain(
        `min(hzSpecNarrow * ${glslFloat(SWEAT.specGain)} * hzGlossSweat, vec3(hzSweatCapV))`,
      );
      expect(text).toMatch(/float hzSweatCap\(vec3 ground\)/);
      expect(text).not.toMatch(/hzGlossSweat[^;]*hzLight/);
    }
  });

  it('declares no variable with a reserved word of GLSL ES 3.0 (a shader that does not compile)', () => {
    const reserved =
      'patch|sample|common|partition|active|asm|class|union|enum|typedef|template|this|resource|goto|inline|noinline|public|static|extern|external|interface|long|short|half|fixed|unsigned|superp|input|output|filter|sizeof|cast|namespace|using';
    const declaration = new RegExp(`\\b(?:float|int|bool|vec[234]|mat[234])\\s+(?:${reserved})\\b`);
    for (const level of ['low', 'medium', 'high']) {
      const text = compile(
        createCoatMaterial(level, createCoatUniforms({ care: true }), { care: true }),
      ).fragmentShader;
      expect(text).not.toMatch(declaration);
    }
  });

  it('starts with the leg wraps off and clean values', () => {
    const uniforms = createCoatUniforms({ care: true });
    expect(uniforms.uWraps.value).toBe(0);
    expect(uniforms.uDirt.value).toBeInstanceOf(Float32Array);
    expect(uniforms.uDirt.value).toHaveLength(14);
    expect([uniforms.uSweat.value, uniforms.uWet.value, uniforms.uShine.value]).toEqual([0, 0, 0]);
  });

  it('writes a look into the uniforms in the order of the spots', () => {
    const uniforms = createCoatUniforms({ care: true });
    const dirt = Object.fromEntries(SPOTS.map((name, i) => [name, (i + 1) / 20]));
    applyCareLook(uniforms, { dirt, sweat: 0.3, wet: 0.6 });
    expect([...uniforms.uDirt.value]).toEqual(SPOTS.map((_, i) => Math.fround((i + 1) / 20)));
    expect(uniforms.uSweat.value).toBe(0.3);
    expect(uniforms.uWet.value).toBe(0.6);
  });

  it('fades the saddle gear in with a dither and keeps the plain material without a fade', () => {
    const fade = { uFade: { value: 0.5 }, uBridle: { value: 0.5 } };
    for (const level of ['low', 'medium']) {
      const material = createVertexColorMaterial(level, 0.55, { fade });
      const shader = compile(material);
      expect(material.customProgramCacheKey()).toBe(
        level === 'low' ? 'zhf-tack-part-low' : 'zhf-tack-part-std',
      );
      expect(shader.uniforms.uFade).toBe(fade.uFade);
      expect(shader.fragmentShader).toContain(
        'if (hzGear < 1.0 && hzBayer(gl_FragCoord.xy) >= hzGear) discard;',
      );
      expect(material.transparent).toBe(false);
    }
  });
});

// --- the stable horse -----------------------------------------------------------------------------

const DT = 1 / 60;
const HALT = { gait: 'halt', speed: 0, turnRate: 0, y: 0 };
const BARE = { rider: false, tack: false, care: true };

function stable(extra = {}) {
  const cache = createGeometryCache();
  const horse = createHorse({ ...BARE, geometryCache: cache, quality: 'medium', ...extra });
  return { horse, cache };
}

const run = (horse, seconds) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) horse.update(DT, HALT);
};
const named = (horse, name) => horse.object.getObjectByName(name);
const visibleNames = (horse) => {
  const names = [];
  horse.object.traverseVisible((o) => o.isMesh && o.name && names.push(o.name));
  return names;
};
const parts = (cache) => cache.entries().map((e) => `${e.size}/${e.part}/${e.detail}`);
const uniformsOf = (horse) => {
  // the uniforms are shared by body and calm mesh: read them from the compiled body program
  return compile(named(horse, 'horse-body').material).uniforms;
};

/** The pose of every bone of the body, so that a change of the pose shows. */
const poseOf = (horse) =>
  named(horse, 'horse-body').skeleton.bones.map((bone) => [
    ...bone.position.toArray(),
    ...bone.quaternion.toArray(),
  ]);

/** Everything that tells what is on the screen: look values, uniforms, meshes and counts. */
function snapshot(horse) {
  const uniforms = uniformsOf(horse);
  return {
    care: horse.careState(),
    uniforms: {
      dirt: [...uniforms.uDirt.value],
      sweat: uniforms.uSweat.value,
      wet: uniforms.uWet.value,
      shine: uniforms.uShine.value,
      wraps: uniforms.uWraps.value,
      marking: uniforms.uMarking.value,
    },
    visible: visibleNames(horse),
    stats: sceneStats(horse.object),
  };
}

describe('look', () => {
  it('only a horse with the option care has a care look', () => {
    const { horse } = stable();
    expect(horse.careState()).toEqual({
      dirt: Object.fromEntries(SPOTS.map((name) => [name, 0])),
      sweat: 0,
      wet: 0,
      shine: 0,
      blanket: false,
      tack: 0,
      blanketVisible: false,
      tackVisible: false,
    });
    const riding = createHorse({ rider: false, tack: false, quality: 'medium' });
    riding.setLook({ dirt: { head: 1 }, sweat: 1, wet: 1 });
    riding.setBlanket(true);
    riding.setTack(1);
    riding.shine();
    run(riding, 1);
    expect(riding.careState()).toEqual(horse.careState());
    expect(named(riding, 'horse-blanket')).toBeUndefined();
    expect(named(riding, 'horse-tack')).toBeUndefined();
    expect(named(riding, 'horse-body').material.defines?.HORSE_CARE).toBeUndefined();
  });

  it('reports the saddle gear of a riding horse as drawn, not as the care state of a stable horse', () => {
    const riding = createHorse({ rider: false, tack: true, quality: 'medium' });
    expect(riding.careState()).toMatchObject({ tack: 1, tackVisible: true, blanketVisible: false });
    const bare = createHorse({ rider: false, tack: false, quality: 'medium' });
    expect(bare.careState()).toMatchObject({ tack: 0, tackVisible: false });
  });

  it('sets dirt per spot, sweat and wet fur and keeps what is not given', () => {
    const { horse } = stable();
    horse.setLook({ dirt: { head: 0.5, tail: 2, mane: 'x', other: 1 }, sweat: 0.4 });
    let state = horse.careState();
    expect(state.dirt.head).toBe(0.5);
    expect(state.dirt.tail).toBe(1);
    expect(state.dirt.mane).toBe(0);
    expect(Object.keys(state.dirt)).toEqual([...SPOTS]);
    expect([state.sweat, state.wet]).toEqual([0.4, 0]);
    horse.setLook({ wet: 0.7 });
    state = horse.careState();
    expect([state.dirt.head, state.sweat, state.wet]).toEqual([0.5, 0.4, 0.7]);
    horse.setLook({ dirt: null });
    expect(Object.values(horse.careState().dirt).every((v) => v === 0)).toBe(true);
    horse.setLook('nonsense');
    horse.setLook();
    expect(horse.careState().wet).toBe(0.7);
    // the state is a copy
    const copy = horse.careState();
    copy.dirt.head = 1;
    copy.wet = 1;
    expect(horse.careState().dirt.head).toBe(0);
    expect(horse.careState().wet).toBe(0.7);
  });

  it('writes the values into the uniforms of the body program', () => {
    const { horse } = stable();
    const uniforms = uniformsOf(horse);
    horse.setLook({ dirt: { legFL: 0.25 }, sweat: 0.5, wet: 0.75 });
    expect(uniforms.uDirt.value[SPOTS.indexOf('legFL')]).toBe(0.25);
    expect([uniforms.uSweat.value, uniforms.uWet.value]).toEqual([0.5, 0.75]);
  });

  it('runs the care program for the body and the plain low program when calm', () => {
    const { horse } = stable({ tier: 'calm' });
    const calm = named(horse, 'horse-calm');
    expect(calm.material.customProgramCacheKey()).toBe('zhf-horse-coat-low');
    expect(calm.material.defines.HORSE_CARE).toBeUndefined();
    expect(named(horse, 'horse-body').material.customProgramCacheKey()).toBe(
      'zhf-horse-coat-std-care',
    );
  });

  it('holds a wet value while time passes and dries on from it', () => {
    const { horse } = stable();
    const uniforms = uniformsOf(horse);
    horse.setLook({ wet: 0.4 });
    for (let i = 0; i < 600; i++) {
      horse.update(DT, HALT);
      expect(horse.careState().wet).toBe(0.4);
      expect(uniforms.uWet.value).toBe(0.4);
    }
    horse.setLook({ wet: 0.2 });
    run(horse, 1);
    expect(uniforms.uWet.value).toBe(0.2);
    horse.setLook({ wet: 0 });
    run(horse, 1);
    expect(horse.careState().wet).toBe(0);
    expect(uniforms.uWet.value).toBe(0);
  });

  it('changes only fur, hair and hooves: bones, meshes and counts stay as they are', () => {
    for (const quality of ['low', 'high']) {
      const { horse } = stable({ quality, seed: 3 });
      horse.setBlanket(true);
      run(horse, 0.5);
      const names = visibleNames(horse);
      const tree = [];
      horse.object.traverse((o) => tree.push([o.name, o.type, o.children.length]));
      const stats = sceneStats(horse.object);
      const pose = poseOf(horse);
      horse.setLook({ dirt: Object.fromEntries(SPOTS.map((name) => [name, 1])), sweat: 1, wet: 1 });
      // nothing moved by the look itself (no time has passed)
      expect(poseOf(horse)).toEqual(pose);
      expect(visibleNames(horse)).toEqual(names);
      const after = [];
      horse.object.traverse((o) => after.push([o.name, o.type, o.children.length]));
      expect(after).toEqual(tree);
      expect(sceneStats(horse.object)).toEqual(stats);
      horse.setLook({ dirt: {}, sweat: 0, wet: 0 });
      expect(poseOf(horse)).toEqual(pose);
      expect(sceneStats(horse.object)).toEqual(stats);
    }
  });

  it('moves exactly like a horse without values: every bone and every vertex, frame for frame', () => {
    // the same seed, the same updates (a halt with gestures and breathing, then a walk with turns);
    // one horse has every care value at 1 for all of it, the other none: no pose may differ
    const bare = stable({ quality: 'low', seed: 11 }).horse;
    const cared = stable({ quality: 'low', seed: 11 }).horse;
    cared.setLook({ dirt: Object.fromEntries(SPOTS.map((name) => [name, 1])), sweat: 1, wet: 1 });
    cared.shine();
    cared.setBlanket(true);
    bare.setBlanket(true);
    const WALK = { gait: 'walk', speed: 1.5, turnRate: 0.6, y: 0 };
    const frames = [
      ...Array.from({ length: 240 }, () => HALT),
      ...Array.from({ length: 180 }, () => WALK),
      ...Array.from({ length: 120 }, () => ({ ...WALK, turnRate: -0.6 })),
    ];
    const bakedOf = (horse) => {
      const body = named(horse, 'horse-body');
      horse.object.updateMatrixWorld(true);
      return bakeSkinnedGeometry(body.geometry, body).attributes.position.array;
    };
    frames.forEach((state, i) => {
      bare.update(DT, state);
      cared.update(DT, state);
      expect(poseOf(cared), `frame ${i}`).toEqual(poseOf(bare));
      if (i % 30 === 0) expect(bakedOf(cared), `baked ${i}`).toEqual(bakedOf(bare));
    });
  }, 30000);

  it('keeps the look across calm, quality, size and appearance changes', () => {
    const { horse } = stable();
    const look = { dirt: { hoofHL: 0.9, croup: 0.3 }, sweat: 0.2, wet: 0.6 };
    horse.setLook(look);
    const before = horse.careState();
    horse.setTier('calm');
    run(horse, 1);
    horse.setQuality('high');
    horse.setAppearance({ coat: 'grey' });
    horse.setAppearance({ size: 'pony' });
    expect(horse.careState()).toEqual(before);
    horse.setTier('full');
    horse.setQuality('low');
    expect(horse.careState()).toEqual(before);
    expect(uniformsOf(horse).uDirt.value[SPOTS.indexOf('hoofHL')]).toBeCloseTo(0.9, 5);
  });
});

describe('shine', () => {
  it('rises, holds and ends within five seconds, driven by update(dt)', () => {
    const { horse } = stable();
    const uniforms = uniformsOf(horse);
    expect(uniforms.uShine.value).toBe(0);
    horse.shine();
    const levels = [];
    for (let i = 0; i < 6 * 60; i++) {
      horse.update(DT, HALT);
      levels.push(uniforms.uShine.value);
    }
    expect(levels[0]).toBeGreaterThan(0);
    expect(Math.max(...levels)).toBe(1);
    expect(levels[Math.round(1 * 60)]).toBe(1);
    expect(levels[Math.round((SHINE.endS + 0.1) * 60)]).toBe(0);
    for (let i = 1; i < levels.length; i++) {
      expect(Math.abs(levels[i] - levels[i - 1])).toBeLessThan(0.05);
    }
    expect(horse.careState().shine).toBe(0);
  });

  it('starts again from the level it has, without a jump', () => {
    const { horse } = stable();
    const uniforms = uniformsOf(horse);
    horse.shine();
    run(horse, 3.5);
    const mid = uniforms.uShine.value;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    horse.shine();
    horse.update(DT, HALT);
    expect(Math.abs(uniforms.uShine.value - mid)).toBeLessThan(0.05);
  });

  it('ends when the horse becomes calm and does not start when calm', () => {
    const { horse } = stable();
    const uniforms = uniformsOf(horse);
    horse.shine();
    run(horse, 1);
    horse.setTier('calm');
    run(horse, 1);
    expect(uniforms.uShine.value).toBe(0);
    horse.shine();
    run(horse, 1);
    expect(horse.careState().shine).toBe(0);
    horse.setTier('full');
    run(horse, 1);
    expect(uniforms.uShine.value).toBe(0);
  });

  it('on wet fur keeps the wetness and moves in small steps', () => {
    const { horse } = stable();
    const uniforms = uniformsOf(horse);
    horse.setLook({ wet: 0.8 });
    horse.shine();
    let previous = uniforms.uShine.value;
    let top = 0;
    for (let i = 0; i < 6 * 60; i++) {
      horse.update(DT, HALT);
      expect(uniforms.uWet.value).toBe(0.8);
      expect(horse.careState().wet).toBe(0.8);
      expect(Math.abs(uniforms.uShine.value - previous)).toBeLessThanOrEqual(0.05);
      previous = uniforms.uShine.value;
      top = Math.max(top, previous);
    }
    expect(top).toBe(1);
    expect(previous).toBe(0);
    expect(uniforms.uWet.value).toBe(0.8);
  });

  it('does nothing without care', () => {
    const riding = createHorse({ rider: false, tack: false });
    riding.shine();
    run(riding, 1);
    expect(riding.careState().shine).toBe(0);
  });
});

describe('blanket', () => {
  it('shows one skinned mesh in the full tier and holds the geometry only while it shows', () => {
    const { horse, cache } = stable();
    expect(visibleNames(horse)).toEqual(['horse-body']);
    expect(parts(cache)).toEqual(['horse/body/medium']);
    horse.setBlanket(true);
    const blanket = named(horse, 'horse-blanket');
    expect(blanket.isSkinnedMesh).toBe(true);
    expect(visibleNames(horse)).toEqual(['horse-body', 'horse-blanket']);
    expect(parts(cache)).toEqual(['horse/body/medium', 'horse/blanket/medium']);
    expect(blanket.geometry.index.count / 3).toBe(HORSE_GEOMETRY.horse.blanket.medium.triangles);
    expect(horse.careState()).toMatchObject({ blanket: true, blanketVisible: true });
    horse.setBlanket(false);
    expect(visibleNames(horse)).toEqual(['horse-body']);
    expect(parts(cache)).toEqual(['horse/body/medium']);
    expect(horse.careState().blanketVisible).toBe(false);
  });

  it('counts as the render metrics say', () => {
    for (const detail of ['low', 'medium', 'high']) {
      for (const size of ['horse', 'pony']) {
        const { horse } = stable({ quality: detail, size });
        const bare = sceneStats(horse.object);
        horse.setBlanket(true);
        const stats = sceneStats(horse.object);
        expect(stats.calls - bare.calls).toBe(1);
        expect(stats.triangles).toBe(horseTriangles({ size, detail, blanket: true }));
        expect(stats.triangles - bare.triangles).toBe(
          gearMetrics({ size, detail }).blanket.triangles,
        );
      }
    }
  });

  it('gives a calm horse the baked blanket and nothing else of the gear', () => {
    const { horse, cache } = stable();
    horse.setBlanket(true);
    horse.setTier('calm');
    run(horse, 0.2);
    // the glide: still the skinned blanket
    expect(visibleNames(horse)).toContain('horse-blanket');
    run(horse, 0.5);
    expect(visibleNames(horse)).toEqual(['horse-calm', 'horse-calm-blanket']);
    expect(parts(cache)).toEqual(['horse/calmBody/low', 'horse/calmBlanket/low']);
    const baked = named(horse, 'horse-calm-blanket');
    expect(baked.isSkinnedMesh).toBeUndefined();
    expect(baked.geometry.attributes.skinIndex).toBeUndefined();
    expect(baked.geometry.index.count / 3).toBe(HORSE_GEOMETRY.horse.calmBlanket.low.triangles);
    expect(sceneStats(horse.object).calls).toBe(2);
    // removal and return
    horse.setBlanket(false);
    expect(visibleNames(horse)).toEqual(['horse-calm']);
    expect(parts(cache)).toEqual(['horse/calmBody/low']);
    horse.setBlanket(true);
    horse.setTier('full');
    expect(visibleNames(horse)).toEqual(['horse-body', 'horse-blanket']);
    expect(parts(cache)).toEqual(['horse/body/medium', 'horse/blanket/medium']);
  });

  it('sets the blanket on a horse that is already calm and follows quality and size', () => {
    const { horse, cache } = stable({ tier: 'calm' });
    horse.setBlanket(true);
    expect(visibleNames(horse)).toEqual(['horse-calm', 'horse-calm-blanket']);
    horse.setAppearance({ size: 'pony' });
    expect(parts(cache)).toEqual(['pony/calmBody/low', 'pony/calmBlanket/low']);
    horse.setQuality('high');
    horse.setTier('full');
    expect(parts(cache)).toEqual(['pony/body/high', 'pony/blanket/high']);
    horse.setQuality('low');
    expect(parts(cache)).toEqual(['pony/body/low', 'pony/blanket/low']);
    horse.setAppearance({ size: 'horse' });
    expect(parts(cache)).toEqual(['horse/body/low', 'horse/blanket/low']);
  });
});

describe('saddling', () => {
  it('fades the saddle gear in from nothing, takes and gives back its geometry', () => {
    const { horse, cache } = stable();
    expect(named(horse, 'horse-tack')).toBeUndefined();
    horse.setTack(0.4);
    const tack = named(horse, 'horse-tack');
    expect(tack.visible).toBe(true);
    expect(parts(cache)).toEqual(['horse/body/medium', 'horse/tack/medium']);
    expect(horse.careState()).toMatchObject({ tack: 0.4, tackVisible: true });
    horse.setTack(1);
    horse.setTack(0);
    expect(tack.visible).toBe(false);
    expect(parts(cache)).toEqual(['horse/body/medium']);
    expect(visibleNames(horse)).toEqual(['horse-body']);
    horse.setTack(Number.NaN);
    expect(horse.careState().tack).toBe(0);
    horse.setTack(7);
    expect(horse.careState().tack).toBe(1);
  });

  it('takes the saddle gear back from the middle of the fade: nothing is left of it', () => {
    const { horse, cache } = stable({ quality: 'low' });
    const uniforms = uniformsOf(horse);
    const before = {
      visible: visibleNames(horse),
      parts: parts(cache),
      wraps: uniforms.uWraps.value,
      state: horse.careState(),
    };
    horse.setTack(0.5);
    expect(visibleNames(horse)).toContain('horse-tack');
    expect(uniforms.uWraps.value).toBeGreaterThan(0);
    horse.setTack(0);
    expect(visibleNames(horse)).toEqual(before.visible);
    expect(parts(cache)).toEqual(before.parts);
    expect(uniforms.uWraps.value).toBe(before.wraps);
    expect(horse.careState()).toEqual(before.state);
    // the dither of a gear that comes back starts from nothing again
    horse.setTack(0.3);
    expect(compile(named(horse, 'horse-tack').material).uniforms.uFade.value).toBe(0);
  });

  it('drives the leg wraps and the dither with t and keeps the wraps off without gear', () => {
    const { horse } = stable({ quality: 'low' });
    const uniforms = uniformsOf(horse);
    expect(uniforms.uWraps.value).toBe(0);
    horse.setTack(0.5);
    const fade = named(horse, 'horse-tack').material;
    const shader = compile(fade);
    expect(shader.uniforms.uFade.value).toBeCloseTo(tackFade(0.5), 5);
    expect(uniforms.uWraps.value).toBeCloseTo(tackFade(0.5), 5);
    expect(tackFade(0.5)).toBeGreaterThan(0);
    expect(tackFade(0.5)).toBeLessThan(1);
    horse.setTack(1);
    expect(uniforms.uWraps.value).toBe(1);
    horse.setTack(0);
    expect(uniforms.uWraps.value).toBe(0);
  });

  it('hides the blanket while the saddle gear is there and brings it back', () => {
    const { horse, cache } = stable();
    horse.setBlanket(true);
    horse.setTack(0.01);
    expect(visibleNames(horse)).toEqual(['horse-body', 'horse-tack', 'horse-reins']);
    expect(horse.careState()).toMatchObject({ blanket: true, blanketVisible: false });
    expect(parts(cache)).toEqual(['horse/body/medium', 'horse/tack/medium']);
    horse.setTack(0);
    expect(visibleNames(horse)).toEqual(['horse-body', 'horse-blanket']);
    expect(horse.careState().blanketVisible).toBe(true);
  });

  it('shows no saddle gear when calm, and takes it up again with the full tier', () => {
    const { horse, cache } = stable();
    horse.setTack(1);
    horse.setTier('calm');
    run(horse, 1);
    expect(visibleNames(horse)).toEqual(['horse-calm']);
    expect(parts(cache)).toEqual(['horse/calmBody/low']);
    expect(horse.careState()).toMatchObject({ tack: 1, tackVisible: false });
    expect(uniformsOf(horse).uWraps.value).toBe(0);
    horse.setTier('full');
    expect(visibleNames(horse)).toEqual(['horse-body', 'horse-tack', 'horse-reins']);
    expect(uniformsOf(horse).uWraps.value).toBe(1);
  });

  it('looks like the riding horse without a rider at t = 1', () => {
    for (const detail of ['low', 'medium', 'high']) {
      for (const size of ['horse', 'pony']) {
        const riding = createHorse({ rider: false, quality: detail, size });
        const { horse } = stable({ quality: detail, size });
        horse.setTack(1);
        expect(sceneStats(horse.object)).toEqual(sceneStats(riding.object));
        expect(visibleNames(horse)).toEqual(visibleNames(riding));
        expect(horse.careState().tackVisible).toBe(true);
        // the gear of the riding horse has the same triangles as gearMetrics says
        const gear = gearMetrics({ size, detail }).saddle;
        const bare = createHorse({ rider: false, tack: false, quality: detail, size });
        expect(sceneStats(riding.object).triangles - sceneStats(bare.object).triangles).toBe(
          gear.triangles,
        );
        expect(sceneStats(riding.object).calls - sceneStats(bare.object).calls).toBe(
          gear.drawCalls,
        );
      }
    }
  });

  it('starts with saddle gear when the option tack says so', () => {
    const { horse } = stable({ tack: true });
    expect(horse.careState().tack).toBe(1);
    expect(visibleNames(horse)).toEqual(['horse-body', 'horse-tack', 'horse-reins']);
  });
});

describe('changes', () => {
  it('follows quality, tier, size and coat with every part of the gear', () => {
    const { horse, cache } = stable();
    horse.setBlanket(true);
    horse.setQuality('high');
    expect(parts(cache)).toEqual(['horse/body/high', 'horse/blanket/high']);
    horse.setTack(1);
    horse.setQuality('low');
    expect(parts(cache)).toEqual(['horse/body/low', 'horse/tack/low']);
    horse.setAppearance({ size: 'pony', coat: 'dun' });
    expect(parts(cache)).toEqual(['pony/body/low', 'pony/tack/low']);
    expect(named(horse, 'horse-tack').material.customProgramCacheKey()).toBe('zhf-tack-part-low');
    horse.setTack(0);
    expect(parts(cache)).toEqual(['pony/body/low', 'pony/blanket/low']);
    expect(sceneStats(horse.object).triangles).toBe(
      horseTriangles({ size: 'pony', detail: 'low', blanket: true }),
    );
  });

  it('keeps the care look and the gear as they are when the coat, the marking or the size changes', () => {
    for (const gear of ['blanket', 'tack']) {
      const { horse } = stable();
      horse.setLook({ dirt: { head: 0.7, hoofFR: 0.3 }, sweat: 0.4, wet: 0.5 });
      if (gear === 'blanket') horse.setBlanket(true);
      else horse.setTack(1);
      run(horse, 0.2);
      const before = snapshot(horse);
      for (const marking of ['none', 'star', 'blaze', 'snip']) {
        horse.setAppearance({ marking });
        const now = snapshot(horse);
        expect(now.care, `${gear} ${marking}`).toEqual(before.care);
        expect(now.uniforms.dirt).toEqual(before.uniforms.dirt);
        expect([now.uniforms.sweat, now.uniforms.wet, now.uniforms.wraps]).toEqual([
          before.uniforms.sweat,
          before.uniforms.wet,
          before.uniforms.wraps,
        ]);
        expect(now.visible).toEqual(before.visible);
        expect(now.stats).toEqual(before.stats);
      }
      horse.setAppearance({ coat: 'palomino' });
      expect(horse.careState()).toEqual(before.care);
      expect(visibleNames(horse)).toEqual(before.visible);
      horse.setAppearance({ size: 'pony' });
      expect(horse.careState()).toEqual(before.care);
      expect(visibleNames(horse)).toEqual(before.visible);
    }
  });

  it('shows the same after every change of quality: values, uniforms, meshes and counts', () => {
    const qualities = ['low', 'medium', 'high'];
    for (const gear of ['blanket', 'tack']) {
      const { horse } = stable();
      horse.setLook({ dirt: { croup: 0.6, legHL: 1 }, sweat: 0.3, wet: 0.7 });
      if (gear === 'blanket') horse.setBlanket(true);
      else horse.setTack(1);
      run(horse, 0.2);
      for (const from of qualities) {
        for (const to of qualities) {
          horse.setQuality(from);
          const start = snapshot(horse);
          horse.setQuality(to);
          const mid = snapshot(horse);
          expect(mid.care).toEqual(start.care);
          expect(mid.uniforms).toEqual(start.uniforms);
          expect(mid.visible).toEqual(start.visible);
          horse.setQuality(from);
          expect(snapshot(horse), `${gear} ${from} ${to} ${from}`).toEqual(start);
        }
      }
    }
  });

  it('shows the same after a round trip through the calm tier', () => {
    for (const gear of ['blanket', 'tack']) {
      const { horse } = stable();
      horse.setLook({ dirt: { head: 0.9 }, sweat: 0.5, wet: 0.2 });
      if (gear === 'blanket') horse.setBlanket(true);
      else horse.setTack(1);
      run(horse, 0.2);
      const before = snapshot(horse);
      horse.setTier('calm');
      run(horse, 1);
      horse.setTier('full');
      run(horse, 1);
      const after = snapshot(horse);
      expect(after.care).toEqual(before.care);
      expect(after.visible).toEqual(before.visible);
      expect(after.stats).toEqual(before.stats);
      expect(after.uniforms.dirt).toEqual(before.uniforms.dirt);
      expect(after.uniforms.wet).toBe(before.uniforms.wet);
      expect(after.uniforms.wraps).toBe(before.uniforms.wraps);
    }
  });

  it('uses no textures and gives everything back on dispose', () => {
    const { horse, cache } = stable();
    horse.setBlanket(true);
    horse.setTack(0.5);
    horse.setTack(0);
    horse.setTier('calm');
    run(horse, 1);
    horse.setTier('full');
    horse.setTack(1);
    const materials = [];
    horse.object.traverse((o) => o.material && materials.push(o.material));
    for (const material of materials) {
      for (const value of Object.values(material)) expect(value?.isTexture).not.toBe(true);
      // the shader uniforms that the program is given: no texture among them either
      const shader = compile(material);
      for (const value of Object.values(shader.uniforms)) {
        expect(value?.value?.isTexture, material.type).not.toBe(true);
      }
    }
    // everything of the horse that can hold GPU resources: besides geometry and materials, the
    // only texture is the bone texture of the skeleton (made at the first draw: none here yet)
    const textures = collectGpuObjects(horse.object).filter((o) => o.isTexture);
    const skeletons = new Set();
    horse.object.traverse((o) => o.skeleton && skeletons.add(o.skeleton));
    const bones = new Set([...skeletons].map((skeleton) => skeleton.boneTexture));
    for (const texture of textures) expect(bones.has(texture)).toBe(true);
    horse.dispose();
    expect(cache.entries()).toEqual([]);
  });

  it('lets the saddle gear cast its shadow only when it is complete (the shadow pass has no dither)', () => {
    const { horse } = stable({ quality: 'high' });
    const casts = () => [
      named(horse, 'horse-tack').castShadow,
      named(horse, 'horse-reins').castShadow,
    ];
    horse.setTack(0.3);
    expect(casts()).toEqual([false, false]);
    horse.setTack(0.6);
    expect(casts()).toEqual([false, false]);
    horse.setTack(1);
    expect(casts()).toEqual([true, true]);
    horse.setTack(0.5);
    expect(casts()).toEqual([false, false]);
    // low has no shadows at all
    horse.setQuality('low');
    horse.setTack(1);
    expect(casts()).toEqual([false, false]);
    horse.setQuality('high');
    expect(casts()).toEqual([true, true]);
  });

  it('keeps the look and gives geometry back through the epoch when the 3D context is lost', () => {
    const epoch = createGpuEpoch();
    const cache = createGeometryCache({ release: epoch.release });
    const horse = createHorse({ ...BARE, geometryCache: cache, release: epoch.release });
    horse.setLook({ dirt: { head: 0.8 }, wet: 0.5 });
    horse.setBlanket(true);
    run(horse, 0.2);
    const before = snapshot(horse);
    // what the horse has on the GPU now: nothing of it is disposed while the context is lost
    const objects = [];
    horse.object.traverse((o) => {
      if (o.geometry) objects.push(o.geometry);
      if (o.material) objects.push(o.material);
    });
    const disposed = objects.map((object) => vi.spyOn(object, 'dispose'));
    epoch.contextLost();
    horse.setTier('calm');
    run(horse, 1);
    horse.setBlanket(false);
    horse.setTack(1);
    horse.setTack(0);
    // the objects of a lost context are not disposed
    expect(disposed.length).toBeGreaterThan(2);
    for (const spy of disposed) expect(spy).not.toHaveBeenCalled();
    epoch.contextRestored();
    for (const spy of disposed) spy.mockRestore();
    horse.setTier('full');
    horse.setBlanket(true);
    run(horse, 1);
    expect(horse.careState()).toEqual(before.care);
    const after = snapshot(horse);
    expect(after.uniforms).toEqual(before.uniforms);
    expect(after.visible).toEqual(before.visible);
    expect(after.stats).toEqual(before.stats);
    expect(parts(cache)).toEqual(['horse/body/medium', 'horse/blanket/medium']);
    horse.dispose();
    expect(cache.entries()).toEqual([]);
  });
});
