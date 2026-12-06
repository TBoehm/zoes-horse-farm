// The GLSL text of the care look runs as JavaScript (a small textual translation) and is compared
// with its JS twins on the vertices of the horse and the pony: a change on one side only fails here.
import { describe, expect, it } from 'vitest';
import {
  DIRT,
  BAYER_GLSL,
  DIRT_GLSL,
  DIRT_COLOR,
  DUST_COLOR,
  SPOT_GLSL,
  SWEAT_GLSL,
  bayer8,
  dirtColor,
  dirtEdge,
  dirtOpacity,
  dirtThreshold,
  dirtTop,
  dirtUniform,
  dirtVeil,
  dirtWeight,
  foamOpacity,
  lightness,
  spotAt,
  sweatFoam,
  sweatGlossCap,
  sweatMask,
  sweatSheen,
  wetColor,
  WET_GLSL,
} from './care-look.js';
import { COATS } from '../../../domain/horse/appearance.js';
import { coatParams } from './coats.js';
import { buildBodyGeometry } from './geometry.js';
import { clamp, lerp, smoothstep } from './math.js';
import { PROFILES } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

// vec3 values of the shader text: x, y, z; numbers broadcast in the arithmetic
class Vec {
  constructor(x, y, z) {
    Object.assign(this, { x, y, z });
  }
}
const lanes = (a) => (a instanceof Vec ? [a.x, a.y, a.z] : [a, a, a]);
const lift = (f) => (a, b) => {
  if (!(a instanceof Vec) && !(b instanceof Vec)) return f(a, b);
  const [p, q] = [lanes(a), lanes(b)];
  return new Vec(f(p[0], q[0]), f(p[1], q[1]), f(p[2], q[2]));
};
const vecOps = {
  add: lift((a, b) => a + b),
  sub: lift((a, b) => a - b),
  mul: lift((a, b) => a * b),
  vec3: (x, y, z) => (y === undefined ? new Vec(x, x, x) : new Vec(x, y, z)),
  vmax: lift(Math.max),
};

/** Translates an expression of numbers, vec3 values, + - * and calls into calls of `vecOps`. */
function translateVecExpr(text) {
  const tokens = text.match(/[A-Za-z_][\w.]*|\d+\.?\d*|[()+\-*,]/g);
  let at = 0;
  const peek = () => tokens[at];
  const factor = () => {
    const t = tokens[at++];
    if (t === '(') {
      const inner = expr();
      at++;
      return `(${inner})`;
    }
    if (peek() === '(') {
      at++;
      const args = [];
      while (peek() !== ')') {
        args.push(expr());
        if (peek() === ',') at++;
      }
      at++;
      return `${t === 'max' ? 'vmax' : t}(${args.join(', ')})`;
    }
    return t;
  };
  const term = () => {
    let left = factor();
    while (peek() === '*') {
      at++;
      left = `mul(${left}, ${factor()})`;
    }
    return left;
  };
  function expr() {
    let left = term();
    while (peek() === '+' || peek() === '-') {
      left = `${tokens[at++] === '+' ? 'add' : 'sub'}(${left}, ${term()})`;
    }
    return left;
  }
  return expr();
}

const HEAD = /\b(?:float|int|vec2|vec3|vec4)\s+(hz\w+)\(([^)]*)\)\s*\{/;

/**
 * Takes the named GLSL functions out of a shader text and translates them to JS: a small textual
 * translation (types, vec2, dot, pow, abs, min, max); vectors are objects with x, y, z, w.
 */
function load(glsl, names, vectorNames = []) {
  const parts = names.map((name) => {
    const start = glsl.search(new RegExp(`\\b(?:float|int|vec2|vec3)\\s+${name}\\(`));
    if (start < 0) throw new Error(`No function ${name} in the shader text`);
    const text = glsl.slice(start, glsl.indexOf('\n}', start) + 2);
    if (!vectorNames.includes(name)) return text;
    // the statements of a vec3 function: `type name = expression;` and `return expression;`
    return text
      .replace(
        /^(\s*)(?:vec3|float)\s+(\w+)\s*=\s*(.*);$/gm,
        (_, i, n, e) => `${i}let ${n} = ${translateVecExpr(e)};`,
      )
      .replace(/^(\s*)return\s+(.*);$/gm, (_, i, e) => `${i}return ${translateVecExpr(e)};`);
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
    .replace(
      /ivec2 (\w+) = ivec2\(mod\(floor\((\w+)\), 8\.0\)\);/,
      'let $1 = { x: ((Math.floor($2.x) % 8) + 8) % 8, y: ((Math.floor($2.y) % 8) + 8) % 8 };',
    )
    .replace(/\bfloat\(/g, 'Number(')
    .replace(/\bpow\(/g, 'Math.pow(')
    .replace(/\bexp\(/g, 'Math.exp(')
    .replace(/\babs\(/g, 'Math.abs(')
    .replace(/\bmax\(/g, 'Math.max(')
    .replace(/\bmin\(/g, 'Math.min(');
  const vec2 = (a, b = a) => [a, b];
  const { add, sub, mul, vec3, vmax } = vecOps;
  return new Function(
    'smoothstep',
    'clamp',
    'vec2',
    'mix',
    'add',
    'sub',
    'mul',
    'vec3',
    'vmax',
    `${code}\nreturn { ${names.join(', ')} };`,
  )(smoothstep, clamp, vec2, lerp, add, sub, mul, vec3, vmax);
}

const spotGlsl = load(SPOT_GLSL, ['hzLegTop', 'hzQuarter', 'hzSpot']);
const dirtGlsl = load(DIRT_GLSL, [
  'hzDirtUniform',
  'hzDirtThreshold',
  'hzDirtEdge',
  'hzDirtTop',
  'hzDirtVeil',
  'hzDirtWeight',
  'hzDirtOpacity',
]);
const sweatGlsl = load(`${SPOT_GLSL}${SWEAT_GLSL}`, [
  'hzLegTop',
  'hzBand',
  'hzCrest',
  'hzSweatCap',
  'hzFoamOpacity',
  'hzSweatZone',
]);
const wetGlsl = load(WET_GLSL, ['hzLightness', 'hzSoaked'], ['hzSoaked']);
const bayerGlsl = load(BAYER_GLSL, ['hzBayer']);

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
      it(`gives the same spot, dirt weight and sweat on the ${size} on ${level}`, () => {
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
          expect(dirtGlsl.hzDirtTop(y, js)).toBeCloseTo(dirtTop(y, js), 3);
          expect(dirtGlsl.hzDirtWeight(y, js)).toBeCloseTo(dirtWeight(y, js), 3);
          expect(dirtGlsl.hzDirtOpacity(y, js)).toBeCloseTo(dirtOpacity(y, js), 3);
          expect(dirtGlsl.hzDirtEdge(js)).toBeCloseTo(dirtEdge(js), 3);
          const zone = sweatGlsl.hzSweatZone(vec(rest, 'x', 'y', 'z'), js);
          expect(zone.x).toBeCloseTo(sweatMask(rest, mat, face), 3);
          expect(zone.y).toBeCloseTo(sweatFoam(rest, mat, face), 3);
          expect(zone.z).toBeCloseTo(sweatSheen(rest, mat, face), 3);
        }
        expect(spotMismatch / list.length).toBeLessThan(0.002);
      }, 30000);
    }
  }

  it('gives the same dirt threshold for every amount and weight', () => {
    for (let a = 0; a <= 1.0001; a += 0.05) {
      for (const weight of [0.1, 0.6, 1, 1.35, 1.5, 3]) {
        for (const edge of [DIRT.edge, DIRT.edgeSoft]) {
          expect(dirtGlsl.hzDirtThreshold(a, weight, edge)).toBeCloseTo(
            dirtThreshold(a, weight, edge),
            3,
          );
        }
      }
    }
  });

  it('gives the same uniform number for the noise on low and on the other levels', () => {
    for (let n = 0; n <= 1.0001; n += 0.05) {
      for (const low of [true, false]) {
        const sd = low ? DIRT.noiseSd.low : DIRT.noiseSd.std;
        expect(dirtGlsl.hzDirtUniform(n, sd)).toBeCloseTo(dirtUniform(n, low), 3);
      }
    }
  });

  it('gives the same dust film for every amount and noise value', () => {
    for (let a = 0; a <= 1.0001; a += 0.1) {
      for (let n = -0.2; n <= 1.2; n += 0.1) {
        expect(dirtGlsl.hzDirtVeil(a, n)).toBeCloseTo(dirtVeil(a, n), 3);
      }
    }
  });

  it('writes the colours of the earth and of the dust into the text, as dirtColor has them', () => {
    const asText = (c) => c.map((v) => v.toFixed(4)).join(', ');
    expect(DIRT_GLSL).toContain(`hzDirtColor = vec3(${asText(DIRT_COLOR)})`);
    expect(DIRT_GLSL).toContain(`hzDustColor = vec3(${asText(DUST_COLOR)})`);
    expect(dirtColor(0.5, 0)).toEqual([...DIRT_COLOR]);
    expect(dirtColor(2.2, 0)).toEqual([...DUST_COLOR]);
  });

  it('gives the same sheen cap of the sweat as sweatGlossCap, for every coat and at the edges', () => {
    const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const grounds = COATS.map((coat) => coatParams(coat).base.map(toLinear));
    for (const ground of [
      ...grounds,
      [0.012, 0.012, 0.012],
      [0.03, 0.03, 0.03],
      [0.0, 0.0, 0.0],
      [0.5, 0.4, 0.3],
    ]) {
      expect(sweatGlsl.hzSweatCap(vec(ground, 'x', 'y', 'z'))).toBeCloseTo(
        sweatGlossCap(ground),
        3,
      );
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

  it('gives the same wet colour as wetColor, for the ground colours of every coat', () => {
    const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const grounds = COATS.map((coat) => coatParams(coat).base.map(toLinear));
    for (const ground of [...grounds, [0.01, 0.01, 0.01], [0.8, 0.8, 0.75], [0.5, 0.4, 0.3]]) {
      const soaked = wetGlsl.hzSoaked(vecOps.vec3(...ground));
      const twin = wetColor(ground, 1);
      expect([soaked.x, soaked.y, soaked.z]).toEqual(twin.map((v) => expect.closeTo(v, 3)));
    }
  });

  it('gives the same dither threshold for all 64 pixels of the pattern', () => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        expect(bayerGlsl.hzBayer({ x: x + 0.5, y: y + 0.5 })).toBeCloseTo(bayer8(x, y), 6);
      }
    }
  });
});
