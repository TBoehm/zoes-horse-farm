// The GLSL text of the care look runs as JavaScript (a small textual translation) and is compared
// with its JS twins on the vertices of the horse and the pony: a change on one side only fails here.
import { describe, expect, it } from 'vitest';
import {
  DIRT_GLSL,
  SPOT_GLSL,
  SWEAT_GLSL,
  dirtShift,
  dirtThreshold,
  foamOpacity,
  lightness,
  spotAt,
  sweatFoam,
  sweatMask,
  WET_GLSL,
} from './care-look.js';
import { buildBodyGeometry } from './geometry.js';
import { clamp, lerp, smoothstep } from './math.js';
import { PROFILES } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

const HEAD = /\b(?:float|int|vec2|vec3|vec4)\s+(hz\w+)\(([^)]*)\)\s*\{/;

/**
 * Takes the named GLSL functions out of a shader text and translates them to JS: a small textual
 * translation (types, vec2, dot, pow, abs, min, max); vectors are objects with x, y, z, w.
 */
function load(glsl, names) {
  const parts = names.map((name) => {
    const start = glsl.search(new RegExp(`\\b(?:float|int|vec2)\\s+${name}\\(`));
    if (start < 0) throw new Error(`No function ${name} in the shader text`);
    return glsl.slice(start, glsl.indexOf('\n}', start) + 2);
  });
  const code = parts
    .join('\n')
    .replace(new RegExp(HEAD, 'g'), (_, name, args) => {
      const list = args.split(',').map((a) => a.trim().split(/\s+/).pop());
      return `function ${name}(${list.join(', ')}){`;
    })
    .replace(/\b(?:float|int)\s+(\w+)\s*=/g, 'let $1 =')
    .replace(
      /dot\((\w+), vec3\(([^,]*), ([^,]*), ([^)]*)\)\)/g,
      '($1.x * $2 + $1.y * $3 + $1.z * $4)',
    )
    .replace(/\bpow\(/g, 'Math.pow(')
    .replace(/\babs\(/g, 'Math.abs(')
    .replace(/\bmax\(/g, 'Math.max(')
    .replace(/\bmin\(/g, 'Math.min(');
  const vec2 = (a, b = a) => [a, b];
  return new Function(
    'smoothstep',
    'clamp',
    'vec2',
    'mix',
    `${code}\nreturn { ${names.join(', ')} };`,
  )(smoothstep, clamp, vec2, lerp);
}

const spotGlsl = load(SPOT_GLSL, ['hzLegTop', 'hzQuarter', 'hzSpot']);
const dirtGlsl = load(DIRT_GLSL, ['hzDirtThreshold', 'hzDirtShift']);
const sweatGlsl = load(`${SPOT_GLSL}${SWEAT_GLSL}`, ['hzBand', 'hzFoamOpacity', 'hzSweatZone']);
const wetGlsl = load(WET_GLSL, ['hzLightness']);

const vec = (a, ...keys) => Object.fromEntries(keys.map((k, i) => [k, a[i]]));

function vertices(size, level) {
  const profile = PROFILES[size];
  const { index } = createSkeletonBones(profile);
  const g = buildBodyGeometry(index, level, profile);
  const { aRest, aMat, aFace } = g.attributes;
  const out = [];
  for (let i = 0; i < aRest.count; i++) {
    out.push({
      rest: [0, 1, 2].map((c) => aRest.getComponent(i, c)),
      mat: [0, 1, 2, 3].map((c) => aMat.getComponent(i, c)),
      face: [0, 1, 2].map((c) => aFace.getComponent(i, c)),
    });
  }
  return out;
}

describe('GLSL twins of the care look', () => {
  for (const size of ['horse', 'pony']) {
    for (const level of ['low', 'high']) {
      it(`gives the same spot, dirt shift and sweat on the ${size} on ${level}`, () => {
        const list = vertices(size, level);
        let spotMismatch = 0;
        for (const { rest, mat, face } of list) {
          const y = rest[1];
          const js = spotAt(rest, mat, face);
          const gl = spotGlsl.hzSpot(
            vec(rest, 'x', 'y', 'z'),
            vec(mat, 'x', 'y', 'z', 'w'),
            vec(face, 'x', 'y', 'z'),
          );
          // the GLSL text rounds its constants to four decimals: a vertex on a limit may differ
          if (gl !== js) spotMismatch += 1;
          if (js < 0) continue;
          expect(dirtGlsl.hzDirtShift(y, js)).toBeCloseTo(dirtShift(y, js), 3);
          const zone = sweatGlsl.hzSweatZone(vec(rest, 'x', 'y', 'z'), js);
          expect(zone[0]).toBeCloseTo(sweatMask(rest, mat, face), 3);
          expect(zone[1]).toBeCloseTo(sweatFoam(rest, mat, face), 3);
        }
        expect(spotMismatch / list.length).toBeLessThan(0.002);
      }, 30000);
    }
  }

  it('gives the same dirt threshold for every amount', () => {
    for (let a = 0; a <= 1.0001; a += 0.05) {
      expect(dirtGlsl.hzDirtThreshold(a)).toBeCloseTo(dirtThreshold(a), 3);
    }
  });

  it('gives the same lather share and the same wet colour', () => {
    for (const ground of [
      [0.01, 0.01, 0.01],
      [0.1, 0.06, 0.03],
      [0.5, 0.4, 0.3],
      [0.8, 0.8, 0.75],
    ]) {
      expect(sweatGlsl.hzFoamOpacity(wetGlsl.hzLightness(vec(ground, 'x', 'y', 'z')))).toBeCloseTo(
        foamOpacity(ground),
        3,
      );
      expect(wetGlsl.hzLightness(vec(ground, 'x', 'y', 'z'))).toBeCloseTo(lightness(ground), 3);
    }
  });
});
