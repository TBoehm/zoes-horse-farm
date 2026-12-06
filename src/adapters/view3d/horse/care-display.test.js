// The care look on the stable horse (STA-010): materials and shader text, the values of `setLook`,
// shine, blanket, saddle gear, changes of appearance, quality and tier, loss of the 3D context, and
// what stays as it was on the riding horse.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SPOTS } from '../../../domain/stable/grooming.js';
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
      // the roughness of the shine only exists where there is a roughness chunk (all but low)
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

  it('has one noise octave on low and two plus fine crumbs on medium and high', () => {
    const text = (level) =>
      compile(createCoatMaterial(level, createCoatUniforms({ care: true }), { care: true }))
        .fragmentShader;
    // the second octave and the crumbs sit inside "#ifndef HORSE_LOW", which low does not compile
    expect(text('low')).toMatch(/#ifndef HORSE_LOW\n\s+n = n \* 0\.65/);
    expect(text('low')).toMatch(/#ifndef HORSE_LOW\n\s+float crumb/);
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
    const fade = { uFade: { value: 0.5 } };
    for (const level of ['low', 'medium']) {
      const material = createVertexColorMaterial(level, 0.55, { fade });
      const shader = compile(material);
      expect(material.customProgramCacheKey()).toBe(
        level === 'low' ? 'zhf-tack-fade-low' : 'zhf-tack-fade-std',
      );
      expect(shader.uniforms.uFade).toBe(fade.uFade);
      expect(shader.fragmentShader).toContain(
        'if (uFade < 1.0 && hzBayer(gl_FragCoord.xy) >= uFade) discard;',
      );
      expect(material.transparent).toBe(false);
    }
  });
});
