// Pure parts of the care look (STA-010): which of the 14 body spots a point of the horse belongs to,
// and the values behind dirt, sweat, wetness, shine, the blanket colours and the gear rules.
import { describe, expect, it } from 'vitest';
import { COATS } from '../../../domain/horse/appearance.js';
import { SPOTS, TOOLS, TOOL_SPOTS, spotDirt } from '../../../domain/stable/grooming.js';
import {
  BLANKET,
  DIRT,
  DIRT_COLOR,
  DUST_COLOR,
  SHINE,
  SPOT,
  SPOT_ZONES,
  SWEAT,
  TACK_FADE,
  WET,
  bayer8,
  createLook,
  crestY,
  createShine,
  dirtGrow,
  dirtMatte,
  blendDirt,
  dirtVeil,
  dustAlpha,
  faceStrip,
  foamOpacity,
  foamShare,
  gearVisibility,
  legTop,
  lightness,
  linearOf,
  mudAlpha,
  mudTop,
  sanitizeLook,
  shineLevel,
  spotAt,
  startShine,
  stepShine,
  stopShine,
  sweatFoam,
  sweatGlossCap,
  sweatMask,
  sweatSheen,
  tackFade,
  unit,
  wetColor,
} from './care-look.js';
import { dominantBone } from './blanket-check.js';
import { coatParams } from './coats.js';
import { buildBodyGeometry, torsoSection } from './geometry.js';
import { PROFILES } from './profile.js';
import { createSkeletonBones } from './skeleton.js';
import { simplexNoise } from './noise-reference.js';

// Which spots touch each other on the animal: a vertex may only ever be put into its own spot or a
// neighbour (never left for right, front for hind, mane for tail, hoof for a non-leg).
const NEIGHBOURS = {
  neckShoulder: ['backBelly', 'head', 'mane', 'legFL', 'legFR'],
  backBelly: ['neckShoulder', 'croup', 'legFL', 'legFR', 'legHL', 'legHR'],
  croup: ['backBelly', 'tail', 'legHL', 'legHR'],
  legFL: ['neckShoulder', 'backBelly', 'hoofFL'],
  legFR: ['neckShoulder', 'backBelly', 'hoofFR'],
  legHL: ['croup', 'backBelly', 'hoofHL'],
  legHR: ['croup', 'backBelly', 'hoofHR'],
  head: ['neckShoulder', 'mane'],
  mane: ['neckShoulder', 'head'],
  tail: ['croup'],
  hoofFL: ['legFL'],
  hoofFR: ['legFR'],
  hoofHL: ['legHL'],
  hoofHR: ['legHR'],
};

/**
 * The spot of a vertex by its bones (the oracle): the family of the bone with the largest weight.
 * Eyes and inner ears have no spot (-1). Vertices at a joint (largest weight below 0.75) are
 * skinned to two families at once and have no oracle (null).
 */
function oracleSpot(geometry, names, i) {
  const { aMat, aFace } = geometry.attributes;
  const { best, weight } = dominantBone(geometry, i);
  const mat = [0, 1, 2, 3].map((c) => aMat.getComponent(i, c));
  if (mat[2] > 0.5 || mat[3] > 0.5) return -1;
  if (weight < 0.75) return null;
  const bone = names[best];
  const left = bone.startsWith('L');
  const side = left ? 0 : 1;
  const part = bone.replace(
    /^[LR](?=(scapula|humerus|forearm|fcannon|fpastern|femur|tibia|hcannon|hpastern|ear)$)/,
    '',
  );
  if (mat[0] > 0.5) return /^(tail|spineRear)/.test(bone) ? SPOT.tail : SPOT.mane;
  if (mat[1] > 0.5) return SPOT.hoofFL + side + (/^[LR]f/.test(bone) ? 0 : 2);
  if (part === 'ear' || bone === 'head' || bone.endsWith('lid') || aFace.getComponent(i, 0) > -0.5)
    return SPOT.head;
  if (/^(neck|scapula|humerus|spineFront)/.test(part)) return SPOT.neckShoulder;
  if (/^(femur|spineRear)/.test(part)) return SPOT.croup;
  if (/^(root|belly)/.test(part)) return SPOT.backBelly;
  if (/forearm|fcannon|fpastern/.test(part)) return SPOT.legFL + side;
  if (/tibia|hcannon|hpastern/.test(part)) return SPOT.legHL + side;
  throw new Error(`No spot for bone ${bone}`);
}

function classify(geometry, names) {
  const { aRest, aMat, aFace } = geometry.attributes;
  const rows = [];
  for (let i = 0; i < aRest.count; i++) {
    const oracle = oracleSpot(geometry, names, i);
    if (oracle === null) continue;
    const spot = spotAt(
      [0, 1, 2].map((c) => aRest.getComponent(i, c)),
      [0, 1, 2, 3].map((c) => aMat.getComponent(i, c)),
      [0, 1, 2].map((c) => aFace.getComponent(i, c)),
    );
    rows.push({ oracle, spot });
  }
  return rows;
}

describe('spotAt', () => {
  for (const size of ['horse', 'pony']) {
    for (const level of ['low', 'medium', 'high']) {
      it(`puts the vertices of the ${size} on ${level} into their spots`, () => {
        const profile = PROFILES[size];
        const { index, list } = createSkeletonBones(profile);
        const names = list.map((bone) => bone.name);
        const rows = classify(buildBodyGeometry(index, level, profile), names);
        for (const [name, i] of Object.entries(SPOT)) {
          const mine = rows.filter((r) => r.oracle === i);
          expect(mine.length, `${name} has vertices`).toBeGreaterThan(10);
          const hit = mine.filter((r) => r.spot === i).length;
          expect(hit / mine.length, `${name} on ${level}`).toBeGreaterThanOrEqual(0.97);
          for (const r of mine) {
            const allowed = [name, ...NEIGHBOURS[name]].map((n) => SPOT[n]);
            expect(allowed, `${name} vertex put in ${SPOTS[r.spot]}`).toContain(r.spot);
          }
        }
        // eyes and the inside of the ears never get dirt
        expect(rows.filter((r) => r.oracle === -1).every((r) => r.spot === -1)).toBe(true);
      }, 20000);
    }
  }

  const REST_POINT = [0.1, 1.2, 0.1];
  const NO_MAT = [0, 0, 0, 0];
  const NO_FACE = [-1, 0, 0];

  it('gives no spot to an eye or the inside of an ear', () => {
    expect(spotAt(REST_POINT, [0, 0, 1, 0], NO_FACE)).toBe(-1);
    expect(spotAt(REST_POINT, [0, 0, 0, 0.6], NO_FACE)).toBe(-1);
    expect(spotAt([0.05, 2.1, 1.7], [0, 0, 1, 0], [0.2, 0.1, 0.5])).toBe(-1);
  });

  it('sends long hair to the mane in front of z = 0 and to the tail behind it', () => {
    expect(spotAt([0.02, 1.7, 0.8], [1, 0, 0, 0], NO_FACE)).toBe(SPOT.mane);
    expect(spotAt([0, 2.05, 1.52], [1, 0, 0, 0], NO_FACE)).toBe(SPOT.mane); // forelock
    expect(spotAt([0, 1.0, -0.99], [1, 0, 0, 0], NO_FACE)).toBe(SPOT.tail);
  });

  it('puts a hoof in its quarter: left is +x, front is in front of the middle of the hooves', () => {
    expect(spotAt([0.16, 0.02, 0.7], [0, 1, 0, 0], NO_FACE)).toBe(SPOT.hoofFL);
    expect(spotAt([-0.16, 0.02, 0.7], [0, 1, 0, 0], NO_FACE)).toBe(SPOT.hoofFR);
    expect(spotAt([0.12, 0.02, -0.6], [0, 1, 0, 0], NO_FACE)).toBe(SPOT.hoofHL);
    expect(spotAt([-0.12, 0.02, -0.6], [0, 1, 0, 0], NO_FACE)).toBe(SPOT.hoofHR);
  });

  it('puts the lower leg in its quarter and the body above the belly line into three zones', () => {
    expect(spotAt([0.16, 0.5, 0.6], NO_MAT, NO_FACE)).toBe(SPOT.legFL);
    expect(spotAt([-0.16, 0.5, 0.6], NO_MAT, NO_FACE)).toBe(SPOT.legFR);
    expect(spotAt([0.12, 0.6, -0.7], NO_MAT, NO_FACE)).toBe(SPOT.legHL);
    expect(spotAt([-0.12, 0.6, -0.7], NO_MAT, NO_FACE)).toBe(SPOT.legHR);
    expect(spotAt([0.1, 1.4, 0.7], NO_MAT, NO_FACE)).toBe(SPOT.neckShoulder);
    expect(spotAt([0.1, 1.3, 0.0], NO_MAT, NO_FACE)).toBe(SPOT.backBelly);
    expect(spotAt([0.1, 1.4, -0.6], NO_MAT, NO_FACE)).toBe(SPOT.croup);
    expect(spotAt([0.0, 1.9, 1.2], NO_MAT, NO_FACE)).toBe(SPOT.neckShoulder); // the neck
  });

  it('puts the head loft and the ears into the head', () => {
    expect(spotAt([0.05, 1.9, 1.7], NO_MAT, [0.3, 0.04, 0.2])).toBe(SPOT.head);
    expect(spotAt([0.06, 2.15, 1.5], NO_MAT, NO_FACE)).toBe(SPOT.head); // an ear
  });

  it('has its zone limits inside the animal', () => {
    expect(SPOT_ZONES.zCroup).toBeLessThan(0);
    expect(SPOT_ZONES.zShoulder).toBeGreaterThan(0);
  });

  it('draws the belly line of the leg zone where the torso table has its underline', () => {
    for (const z of [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 0.88]) {
      const s = torsoSection(z);
      expect(Math.abs(legTop(z) - (s.cy - s.down)), `z = ${z}`).toBeLessThan(0.015);
    }
  });
});

// --- colours ---------------------------------------------------------------------------------

/** CIE L*a*b* (D65) of a linear rgb colour. */
function lab([r, g, b]) {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const deltaE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const COAT_COLOURS = ['base', 'belly', 'hair', 'pointColor', 'hoof'];

describe('dirt', () => {
  /** Every dirt value that a spot can have with the strokes of the real grooming rules. */
  function dirtValues(spot) {
    const tools = TOOLS.filter((tool) => TOOL_SPOTS[tool].includes(spot));
    const values = new Set();
    const walk = (index, grooming) => {
      if (index === tools.length) {
        values.add(spotDirt(grooming, spot));
        return;
      }
      for (let strokes = 0; strokes <= 3; strokes++) {
        walk(index + 1, {
          ...grooming,
          [tools[index]]: { ...grooming[tools[index]], [spot]: strokes },
        });
      }
    };
    walk(0, {});
    return [...values].sort((a, b) => a - b);
  }

  const index = (name) => SPOTS.indexOf(name);
  const LEGS = ['legFL', 'legFR', 'legHL', 'legHR'];
  const BODY = ['neckShoulder', 'backBelly', 'croup'];
  const NOISE = [0, 0.25, 0.5, 0.75, 1];
  // the heights where dirt of a spot can sit (rest space): the legs from the hoof, the body from
  // below the belly to above the withers, everything else at one height (the head, the hair)
  const HEIGHTS = {
    leg: Array.from({ length: 36 }, (_, i) => i * 0.025),
    body: Array.from({ length: 44 }, (_, i) => 0.8 + i * 0.025),
    other: [0.1, 0.4, 0.7, 1.0, 1.4, 1.8, 2.1],
  };
  const heightsOf = (name) =>
    LEGS.includes(name) ? HEIGHTS.leg : BODY.includes(name) ? HEIGHTS.body : HEIGHTS.other;
  /** The area that dirt covers at amount a: mud plus dust, summed over the heights of the spot. */
  function covered(name, a) {
    const spot = index(name);
    let sum = 0;
    for (const y of heightsOf(name)) sum += mudAlpha(y, spot, a, 0.5) + dustAlpha(y, spot, a, 0.5);
    return sum / heightsOf(name).length;
  }

  it('keeps the order of the spots that the shader relies on (body first, legs in a row, hooves last)', () => {
    expect([SPOT.neckShoulder, SPOT.backBelly, SPOT.croup]).toEqual([0, 1, 2]);
    expect([SPOT.legFL, SPOT.legFR, SPOT.legHL, SPOT.legHR]).toEqual([3, 4, 5, 6]);
    expect([SPOT.hoofFL, SPOT.hoofFR, SPOT.hoofHL, SPOT.hoofHR]).toEqual([10, 11, 12, 13]);
    expect(SPOTS.length).toBe(14);
    // head, mane and tail sit between the legs and the hooves
    for (const name of ['head', 'mane', 'tail']) {
      expect(SPOT[name]).toBeGreaterThan(SPOT.legHR);
      expect(SPOT[name]).toBeLessThan(SPOT.hoofFL);
    }
  });

  it('shows nothing without dirt, and a little more with every stroke on every spot', () => {
    for (const name of SPOTS) {
      const spot = index(name);
      const values = dirtValues(name);
      expect(values[0]).toBe(0);
      expect(values[values.length - 1]).toBe(1);
      for (const y of heightsOf(name)) {
        for (const n of NOISE) {
          expect(mudAlpha(y, spot, 0, n), `${name} ${y}`).toBe(0);
          expect(dustAlpha(y, spot, 0, n), `${name} ${y}`).toBe(0);
        }
      }
      for (let i = 1; i < values.length; i++) {
        expect(covered(name, values[i]), `${name} ${values[i]}`).toBeGreaterThan(
          covered(name, values[i - 1]),
        );
        // the amount never takes dirt away at any height
        for (const y of heightsOf(name)) {
          const was =
            mudAlpha(y, spot, values[i - 1], 0.4) + dustAlpha(y, spot, values[i - 1], 0.4);
          const is = mudAlpha(y, spot, values[i], 0.4) + dustAlpha(y, spot, values[i], 0.4);
          expect(is, `${name} ${values[i]} ${y}`).toBeGreaterThanOrEqual(was - 1e-12);
        }
      }
    }
  });

  it('makes every stroke show: each adds a tenth of the full dirt, the first one a quarter', () => {
    for (const name of SPOTS) {
      const values = dirtValues(name);
      const full = covered(name, 1);
      expect(full, name).toBeGreaterThan(0.02);
      expect(covered(name, values[1]), `${name} first`).toBeGreaterThanOrEqual(0.25 * full);
      for (let i = 1; i < values.length; i++) {
        const step = covered(name, values[i]) - covered(name, values[i - 1]);
        expect(step, `${name} ${values[i]}`).toBeGreaterThanOrEqual(0.1 * full);
      }
    }
  });

  it('keeps the opacity and the face factor that leave the coat and the markings visible', () => {
    for (const value of Object.values(DIRT.opacity)) expect(value).toBeLessThanOrEqual(0.85);
    expect(DIRT.faceFront).toBeLessThanOrEqual(0.2);
    expect(DIRT.growMin).toBeGreaterThan(0);
    expect(dirtGrow(0)).toBe(DIRT.growMin);
    expect(dirtGrow(1)).toBe(1);
  });

  it('makes mud stockings: solid at the hoof, fading upwards to about knee height, a soft wavy edge', () => {
    for (const name of LEGS) {
      const leg = index(name);
      // full dirt: solid mud from the hoof; above the knee only the soft tint of the lower body
      // (the leg and the belly meet without an edge), which is far weaker than the stocking
      for (const n of NOISE) {
        expect(mudAlpha(0, leg, 1, n), name).toBeCloseTo(DIRT.opacity.leg, 9);
        expect(mudAlpha(0.7, leg, 1, n), name).toBeLessThanOrEqual(DIRT.opacity.body + 1e-12);
        expect(mudAlpha(0.7, leg, 1, n), name).toBeLessThan(0.7 * DIRT.opacity.leg);
        expect(mudAlpha(1.2, leg, 1, n), name).toBeCloseTo(DIRT.opacity.body, 9);
      }
      // strongest at the hoof, weaker the higher it goes (no hole and no island on the way up)
      for (const n of NOISE) {
        let last = Infinity;
        for (let yi = 0; yi <= 80; yi++) {
          const y = yi / 100;
          const alpha = mudAlpha(y, leg, 1, n);
          expect(alpha, `${name} ${n} ${y}`).toBeLessThanOrEqual(last + 1e-12);
          last = alpha;
        }
      }
      // the inside of the stocking is solid whatever the noise does
      for (const n of NOISE) {
        for (let y = 0; y <= DIRT.leg.reach * DIRT.leg.solid - DIRT.leg.wobble; y += 0.02) {
          expect(mudAlpha(y, leg, 1, n), `${name} ${n} ${y}`).toBeCloseTo(DIRT.opacity.leg, 9);
        }
      }
      // the stocking is as high as the amount: height and opacity grow with it
      expect(mudTop(1, leg)).toBeCloseTo(DIRT.leg.reach, 9);
      expect(mudTop(1, leg)).toBeLessThanOrEqual(0.7);
      expect(mudTop(1 / 3, leg)).toBeLessThan(mudTop(2 / 3, leg));
      expect(mudTop(2 / 3, leg)).toBeLessThan(mudTop(1, leg));
      expect(mudAlpha(0, leg, 1 / 3, 0.5)).toBeLessThan(mudAlpha(0, leg, 2 / 3, 0.5));
      // where the leg meets the body (the belly line) it has the tint of the body at the same amount
      for (const a of [1 / 3, 2 / 3, 1]) {
        expect(mudAlpha(1.1, leg, a, 0.5), `${name} ${a}`).toBeCloseTo(mudAlpha(1.1, 0, a, 0.5), 9);
      }
      expect(mudAlpha(0, leg, 2 / 3, 0.5)).toBeLessThan(mudAlpha(0, leg, 1, 0.5));
      // the upper edge wanders with the noise by a few centimetres, and is wide (not a line)
      const edgeAt = (n) => {
        let y = 0;
        while (y < 1 && mudAlpha(y, leg, 1, n) > 0.75 * DIRT.opacity.leg) y += 0.001;
        return y;
      };
      expect(edgeAt(0) - edgeAt(1)).toBeGreaterThan(0.05);
      expect(edgeAt(0) - edgeAt(1)).toBeLessThanOrEqual(2 * DIRT.leg.wobble + 1e-9);
      expect(DIRT.leg.solid).toBeLessThanOrEqual(0.5);
    }
  });

  it('lets the real noise move the soft top of the mud, but never cut a hole or leave an island', () => {
    // along vertical lines through the horse, the noise changes with the height (the real values of
    // the shader): the mud may only fade out going up, on a leg and on the body, at every amount
    let seed = 99;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const noiseAt = (x, y, z) =>
      simplexNoise(x * DIRT.scale + 5.1, y * DIRT.scale + 2.3, z * DIRT.scale + 9.7) * 0.5 + 0.5;
    const rises = [];
    let samples = 0;
    for (const [name, top] of [
      ['legFL', 0.9],
      ['legHR', 0.9],
      ['backBelly', 1.9],
      ['neckShoulder', 1.9],
    ]) {
      const spot = index(name);
      for (const a of [1 / 6, 1 / 3, 2 / 3, 1]) {
        for (let k = 0; k < 100; k++) {
          const x = (random() - 0.5) * 0.8;
          const z = random() * 2.4 - 1;
          let last = Infinity;
          for (let y = 0; y <= top; y += 0.01) {
            const alpha = mudAlpha(y, spot, a, noiseAt(x, y, z));
            samples++;
            if (alpha > last + 1e-9) {
              rises.push(
                `${name} ${a} x ${x.toFixed(2)} z ${z.toFixed(2)} y ${y.toFixed(3)}: ${alpha} > ${last}`,
              );
            }
            last = alpha;
          }
        }
      }
    }
    // one assertion at the end (an expect per sample costs seconds): every sample is still checked
    expect(samples).toBeGreaterThan(100000);
    expect(rises.slice(0, 5)).toEqual([]);
  });

  it('makes the hooves solid mud that grows with the amount', () => {
    for (const name of ['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR']) {
      const hoof = index(name);
      const full = mudAlpha(0.05, hoof, 1, 0.5);
      expect(full).toBeCloseTo(DIRT.opacity.hoof, 9);
      expect(mudAlpha(0.05, hoof, 1 / 3, 0.5)).toBeLessThan(mudAlpha(0.05, hoof, 2 / 3, 0.5));
      expect(mudAlpha(0.05, hoof, 2 / 3, 0.5)).toBeLessThan(full);
      expect(dustAlpha(0.05, hoof, 1, 0.5)).toBe(0);
    }
  });

  it('tints the belly and the lower flank softly: low contrast, fading upwards, no sharp edge, no island', () => {
    expect(DIRT.opacity.body).toBeLessThanOrEqual(0.6);
    expect(DIRT.opacity.body).toBeLessThan(DIRT.opacity.leg);
    // a wide soft edge and a wobble that is only a fraction of the height of the tint
    expect(DIRT.body.edge).toBeGreaterThanOrEqual(0.15);
    expect(DIRT.body.wobble).toBeLessThan(DIRT.body.edge);
    for (const name of BODY) {
      const spot = index(name);
      for (const a of [1 / 6, 0.5, 1]) {
        for (const n of NOISE) {
          // it only fades upwards (a clean island inside the tint would need a rise)
          let last = Infinity;
          for (const y of HEIGHTS.body) {
            const alpha = mudAlpha(y, spot, a, n);
            expect(alpha, `${name} ${a} ${n} ${y}`).toBeLessThanOrEqual(last + 1e-12);
            last = alpha;
          }
          // full under the edge, nothing above it
          expect(mudAlpha(0.8, spot, a, n)).toBeCloseTo(DIRT.opacity.body * dirtGrow(a), 9);
          expect(mudAlpha(2.0, spot, a, n)).toBe(0);
        }
        // neighbouring noise values give neighbouring tints (clouds, not blotches)
        for (const y of HEIGHTS.body) {
          for (let i = 1; i < 21; i++) {
            const step = Math.abs(
              mudAlpha(y, spot, a, i / 20) - mudAlpha(y, spot, a, (i - 1) / 20),
            );
            expect(step, `${name} ${a} ${y}`).toBeLessThan(0.06);
          }
        }
      }
      // the three body spots share their tint heights, so no edge shows where two of them meet
      expect(mudTop(0.5, spot)).toBe(mudTop(0.5, 0));
    }
    expect(mudTop(1 / 6, 0)).toBeLessThan(mudTop(1, 0));
    expect(mudTop(1, 0)).toBeLessThanOrEqual(1.6);
  });

  it('lays a thin dust film on the top line, the neck, the head and the hair, and mud nowhere there', () => {
    for (const name of BODY) {
      const spot = index(name);
      // the film comes in with the height (the lower body has mud) and is thin
      expect(dustAlpha(0.9, spot, 1, 1)).toBe(0);
      expect(dustAlpha(2.0, spot, 1, 1)).toBeCloseTo(DIRT.opacity.dust, 9);
      expect(dustAlpha(1.25, spot, 1, 1)).toBeGreaterThan(0);
      expect(dustAlpha(1.25, spot, 1, 1)).toBeLessThan(dustAlpha(2.0, spot, 1, 1));
    }
    expect(DIRT.opacity.dust).toBeLessThanOrEqual(0.4);
    // the head gets a slightly stronger film than the top line, the hair a dusty one, the tail more at its tip than at its root
    const head = index('head');
    expect(mudAlpha(1.9, head, 1, 0.5)).toBe(0);
    expect(dustAlpha(1.9, head, 1, 1)).toBeCloseTo(DIRT.opacity.head, 9);
    expect(DIRT.opacity.head).toBeLessThanOrEqual(0.5);
    const mane = index('mane');
    expect(mudAlpha(1.9, mane, 1, 0.5)).toBe(0);
    expect(dustAlpha(1.9, mane, 1, 1)).toBeCloseTo(DIRT.opacity.hair, 9);
    const tail = index('tail');
    expect(mudAlpha(0.6, tail, 1, 0.5)).toBe(0);
    expect(dustAlpha(0.6, tail, 1, 1)).toBeCloseTo(DIRT.opacity.hair, 9);
    expect(dustAlpha(1.5, tail, 1, 1)).toBeCloseTo(DIRT.opacity.hair * DIRT.tailRoot, 9);
    expect(dustAlpha(0.6, tail, 1, 0.5)).toBeGreaterThan(2 * dustAlpha(1.5, tail, 1, 0.5));
    // legs and hooves carry no dust
    for (const name of [...LEGS, 'hoofFL']) expect(dustAlpha(0.2, index(name), 1, 1)).toBe(0);
    expect(DIRT.opacity.hair).toBeLessThanOrEqual(0.5);
  });

  it('lays a smooth dust film: it grows with the amount from the first stroke, has no edges', () => {
    expect(dirtVeil(0, 0.7)).toBe(0);
    for (const n of [0, 0.3, 0.5, 0.8, 1]) {
      let last = 0;
      for (const a of [0.2, 0.4, 0.6, 0.8, 1]) {
        const v = dirtVeil(a, n);
        expect(v).toBeGreaterThan(last);
        expect(v).toBeLessThanOrEqual(1);
        last = v;
      }
    }
    // the noise only thins the film (down to 1 - veilMottle), it does not make holes
    expect(dirtVeil(1, 0)).toBeCloseTo(1 - DIRT.veilMottle, 9);
    expect(dirtVeil(1, 1)).toBe(1);
    expect(dirtVeil(0.01, 1)).toBeGreaterThan(0.5);
    expect(dirtVeil(1, -5)).toBeCloseTo(1 - DIRT.veilMottle, 9);
  });

  it('takes the gloss away under mud and dust', () => {
    expect(dirtMatte(0, 0)).toBe(1);
    expect(dirtMatte(0.4, 0)).toBeLessThan(dirtMatte(0.2, 0));
    expect(dirtMatte(0.8, 0.3)).toBeCloseTo(1 - DIRT.matte, 9);
    expect(dirtMatte(DIRT.opacity.leg, 0)).toBeLessThanOrEqual(0.4);
    expect(dirtMatte(0, DIRT.opacity.dust)).toBeLessThan(0.8);
  });

  it('blends the dirt of the body spots over their borders, so a clean spot has no hard edge (STA-019)', () => {
    const body = [0.1, 1, 0]; // neck and shoulder, back and belly, croup
    const at = (z) => blendDirt(SPOT.backBelly, z, 1, body);
    // far from the borders every spot has its own amount; legs and the rest keep theirs
    expect(blendDirt(SPOT.neckShoulder, 0.9, 0.1, body)).toBeCloseTo(0.1, 9);
    expect(blendDirt(SPOT.croup, -0.9, 0, body)).toBeCloseTo(0, 9);
    expect(blendDirt(SPOT.backBelly, 0, 1, body)).toBeCloseTo(1, 9);
    expect(blendDirt(SPOT.legFL, 0.3, 0.77, body)).toBe(0.77);
    // across a border the amount changes in small steps (no jump) and monotonically
    let last = at(-0.5);
    for (let zi = -49; zi <= 49; zi++) {
      const v = at(zi / 100);
      expect(Math.abs(v - last), `z ${zi / 100}`).toBeLessThanOrEqual(0.12);
      last = v;
    }
    // both borders are soft on the spot that lies next to them, whichever spot a vertex belongs to
    const z = SPOT_ZONES.zShoulder;
    expect(blendDirt(SPOT.neckShoulder, z, 0.1, body)).toBeCloseTo(
      blendDirt(SPOT.backBelly, z, 1, body),
      9,
    );
    expect(blendDirt(SPOT.backBelly, z, 1, body)).toBeGreaterThan(0.1);
    expect(blendDirt(SPOT.backBelly, z, 1, body)).toBeLessThan(1);
  });

  it('shows on every colour of every coat: mud at full opacity, tint, and the thinnest dust at every stroke', () => {
    for (const coat of COATS) {
      const params = coatParams(coat);
      for (const key of COAT_COLOURS) {
        const ground = linearOf(params[key]);
        const dirty = mix(ground, DIRT_COLOR, DIRT.opacity.leg);
        expect(deltaE(ground, dirty), `${coat} ${key}`).toBeGreaterThanOrEqual(15);
      }
      // the soft tint of the belly still shows on the body of every coat (delta E 8 or more)
      for (const key of ['base', 'belly']) {
        const ground = linearOf(params[key]);
        const tint = mix(ground, DIRT_COLOR, DIRT.opacity.body);
        expect(deltaE(ground, tint), `${coat} ${key} tint`).toBeGreaterThanOrEqual(8);
      }
      // the dust at its weakest: the noise has thinned the film to the most (n01 = 0), away from the
      // markings; at full dirt on the top line (delta E 6 or more), on the head and on the hair (8 or
      // more, they are small spots), and at the first real stroke of each spot (3 or more: visible)
      const base = linearOf(params.base);
      const hair = linearOf(params.hair);
      const cases = [
        ['backBelly', base, 2.0, 6],
        ['head', base, 1.9, 8],
        ['mane', hair, 1.9, 8],
      ];
      for (const [name, ground, y, full] of cases) {
        const spot = index(name);
        const at = (a) => dustAlpha(y, spot, a, 0);
        expect(
          deltaE(ground, mix(ground, DUST_COLOR, at(1))),
          `${coat} ${name} full`,
        ).toBeGreaterThanOrEqual(full);
        const first = dirtValues(name)[1];
        expect(
          deltaE(ground, mix(ground, DUST_COLOR, at(first))),
          `${coat} ${name} first`,
        ).toBeGreaterThanOrEqual(3);
      }
      // the first stroke of mud on a leg shows well
      const leg = index('legFL');
      for (const key of ['pointColor', 'hoof']) {
        const ground = linearOf(params[key]);
        const first = dirtValues('legFL')[1];
        expect(
          deltaE(ground, mix(ground, DIRT_COLOR, mudAlpha(0, leg, first, 0.5))),
          `${coat} ${key} first`,
        ).toBeGreaterThanOrEqual(8);
      }
    }
    // the mud is a mid warm brown-grey, the dust a lighter neutral grey and matte
    expect(luma(DIRT_COLOR)).toBeGreaterThan(0.08);
    expect(luma(DIRT_COLOR)).toBeLessThan(0.2);
    expect(luma(DUST_COLOR)).toBeGreaterThan(luma(DIRT_COLOR));
  });

  it('keeps the markings free: the face front fades the dust out only on the strip of the markings', () => {
    // on the middle line of the front of the face (where star, blaze and snip are) it is the factor
    // faceStrip = 1, beside it and on the sides of the head 0
    expect(faceStrip(1, 0)).toBe(1);
    expect(faceStrip(0.5, 0.01)).toBe(1);
    expect(faceStrip(1, DIRT.faceStrip[1])).toBe(0);
    expect(faceStrip(1, -0.2)).toBe(0);
    expect(faceStrip(0, 0)).toBe(0);
    expect(faceStrip(-1, 0)).toBe(0);
    expect(faceStrip(0.3, 0.06)).toBeGreaterThan(0);
    expect(faceStrip(0.3, 0.06)).toBeLessThan(faceStrip(0.3, 0.04));
    // the strip covers the widest marking (blaze) and the markings of the horse sit inside it
    expect(DIRT.faceStrip[0]).toBeGreaterThanOrEqual(0.045);
    expect(DIRT.faceStrip[1]).toBeLessThanOrEqual(0.1);
  });

  it('keeps the mud a warm grey-brown, not khaki or olive', () => {
    const [r, g, b] = DIRT.earth;
    const max = Math.max(r, g, b);
    const hue = (60 * (g - b)) / (max - Math.min(r, g, b)); // red is the largest: 0 ... 60 degrees
    expect(r).toBe(max);
    expect(hue).toBeGreaterThan(20);
    expect(hue).toBeLessThanOrEqual(36); // khaki [0.40, 0.37, 0.27] was 46 degrees
    // red leads green by at least 0.06 (khaki: 0.03)
    expect(r - g).toBeGreaterThanOrEqual(0.06);
  });

  it('keeps mud and dust muted, clearly apart from chestnut, bay, dun and palomino', () => {
    const saturation = ([r, g, b]) => (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b);
    expect(saturation(DIRT.earth)).toBeLessThanOrEqual(0.35);
    expect(saturation(DIRT.dust)).toBeLessThanOrEqual(0.1);
    for (const coat of ['chestnut', 'bay', 'dun', 'palomino']) {
      const base = coatParams(coat).base;
      expect(saturation(base), coat).toBeGreaterThanOrEqual(1.3 * saturation(DIRT.earth));
    }
  });

  it('keeps the noise of the dirt coarse: features of 20 cm or more cannot make a pattern', () => {
    expect(DIRT.scale).toBeLessThanOrEqual(5);
  });
});

describe('sweat', () => {
  const rest = (x, y, z) => [x, y, z];
  const NONE = [0, 0, 0, 0];
  const NO_FACE = [-1, 0, 0];

  it('covers the saddle area, the girth, the sides of the neck and the chest', () => {
    for (const p of [
      rest(0, 1.55, 0.1), // under the saddle
      rest(0.22, 1.35, 0.2), // flank under the saddle
      rest(0.24, 1.2, 0.34), // girth
      rest(0.1, 1.75, 0.95), // side of the neck
      rest(0, 1.3, 0.8), // chest
    ]) {
      expect(sweatMask(p, NONE, NO_FACE), p.join()).toBeGreaterThan(0.5);
    }
  });

  it('leaves head, legs, hooves, hair, eyes and the croup alone', () => {
    expect(sweatMask(rest(0.05, 1.9, 1.7), NONE, [0.3, 0.04, 0.2])).toBe(0);
    expect(sweatMask(rest(0.16, 0.5, 0.6), NONE, NO_FACE)).toBe(0);
    expect(sweatMask(rest(0.16, 0.03, 0.7), [0, 1, 0, 0], NO_FACE)).toBe(0);
    expect(sweatMask(rest(0.0, 1.7, 0.1), [1, 0, 0, 0], NO_FACE)).toBe(0);
    expect(sweatMask(rest(0.0, 1.5, 0.1), [0, 0, 1, 0], NO_FACE)).toBe(0);
    expect(sweatMask(rest(0.1, 1.45, -0.7), NONE, NO_FACE)).toBe(0);
  });

  it('fades out towards the top of the legs and leaves the point of shoulder alone', () => {
    // just above the leg limit under the girth and the chest: no hard edge
    expect(sweatMask(rest(0.24, legTop(0.34) - 0.02, 0.34), NONE, NO_FACE)).toBeLessThan(0.1);
    expect(sweatMask(rest(0.2, legTop(0.8) + 0.01, 0.8), NONE, NO_FACE)).toBeLessThan(0.1);
    // the point of shoulder and the elbow
    expect(sweatMask(rest(0.2, 1.1, 0.88), NONE, NO_FACE)).toBeLessThan(0.05);
    expect(sweatMask(rest(0.2, 1.05, 0.85), NONE, NO_FACE)).toBeLessThan(0.05);
    // the mask rises smoothly along the height (no jump larger than 0.15 per centimetre)
    let last = 0;
    for (let y = legTop(0.34) - 0.03; y < legTop(0.34) + 0.2; y += 0.01) {
      const m = sweatMask(rest(0.24, y, 0.34), NONE, NO_FACE);
      expect(m - last).toBeLessThan(0.15);
      last = m;
    }
  });

  it('lets the chest darken but not shine (the point of shoulder would blink white)', () => {
    const chest = rest(0, 1.3, 0.8);
    expect(sweatMask(chest, NONE, NO_FACE)).toBeGreaterThan(0.5);
    expect(sweatSheen(chest, NONE, NO_FACE)).toBe(0);
    expect(sweatSheen(rest(0, 1.55, 0.1), NONE, NO_FACE)).toBeGreaterThan(0.5);
  });

  it('joins overlapping fields into one connected damp area (a soft union, not a max)', () => {
    const smooth = (a, b, x) => {
      const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
      return t * t * (3 - 2 * t);
    };
    const C = SWEAT.chest;
    const chestAt = (y, z) =>
      1 - smooth(C.inner, 1, ((z - C.z) / C.rz) ** 2 + ((y - C.y) / C.ry) ** 2);
    // at the front rim of the saddle area the pad and the chest ellipse are both partly there; the
    // sheen is the union of the pad, girth and neck (no chest), and there the pad is all of it
    let checked = 0;
    for (let i = 0; i <= 7; i++) {
      const z = 0.6 + i * 0.02; // 0.6 ... 0.74
      const y = 1.5;
      const pad = sweatSheen(rest(0, y, z), NONE, NO_FACE);
      const chest = chestAt(y, z);
      if (pad < 0.2 || pad > 0.8 || chest < 0.2 || chest > 0.8) continue;
      checked += 1;
      const mask = sweatMask(rest(0, y, z), NONE, NO_FACE);
      expect(mask, `z ${z}`).toBeCloseTo(1 - (1 - pad) * (1 - chest), 6);
      expect(mask, `z ${z}`).toBeGreaterThan(Math.max(pad, chest) + 0.05);
    }
    expect(checked).toBeGreaterThanOrEqual(5);
  });

  it('closes the shoulder: no dry wedge between the neck, the saddle area and the chest', () => {
    // the shoulder, from the withers down to just above the elbow, is as damp as its surroundings
    for (const x of [0.05, 0.14, 0.22, 0.3]) {
      for (let i = 0; i <= 10; i++) {
        const y = 1.2 + i * 0.025; // 1.2 ... 1.45
        for (let j = 0; j <= 8; j++) {
          const z = 0.55 + j * 0.025; // 0.55 ... 0.75
          expect(sweatMask(rest(x, y, z), NONE, NO_FACE), `${x} ${y} ${z}`).toBeGreaterThanOrEqual(
            0.85,
          );
        }
      }
    }
  });

  it('fades the girth in high above the belly line, so the barrel under it stays dry', () => {
    const top = legTop(0.34);
    expect(SWEAT.girth.low).toEqual([0.12, 0.4]);
    // a hand above the belly line: the old, steeper fade-in (0.04 to 0.2 m) gave 0.28 here
    expect(sweatMask(rest(0.24, top + 0.1, 0.34), NONE, NO_FACE)).toBeLessThan(0.1);
    expect(sweatMask(rest(0.24, top + 0.4, 0.34), NONE, NO_FACE)).toBeGreaterThan(0.9);
  });

  it('shapes the chest as a wide soft ellipse that starts to fall off at its centre', () => {
    const C = SWEAT.chest;
    expect(C.inner).toBe(0);
    expect(C.rz).toBeGreaterThanOrEqual(0.26);
    expect(C.ry).toBeGreaterThanOrEqual(0.3);
    // half way out along z the mask is already below 0.9 (a flat core with inner > 0 stays at 1)
    const half = sweatMask(rest(0, C.y, C.z + 0.5 * C.rz), NONE, NO_FACE);
    expect(half).toBeLessThan(0.9);
    expect(half).toBeGreaterThan(0.7);
  });

  it('keeps the sweat sheen faint: the dark damp coat is the main sign', () => {
    expect(SWEAT.gloss).toBeLessThanOrEqual(0.3);
    expect(SWEAT.glossCap).toBeLessThanOrEqual(0.06);
  });

  it('keeps the sheen cap of the sweat small on every coat except black, so the damp coat stays darker', () => {
    const cap = (coat) => sweatGlossCap(linearOf(coatParams(coat).base));
    expect(cap('black')).toBeCloseTo(SWEAT.glossCap, 6);
    for (const coat of COATS.filter((c) => c !== 'black')) {
      expect(cap(coat), coat).toBeLessThanOrEqual(SWEAT.glossCapCoat + 1e-6);
    }
    expect(SWEAT.glossCapCoat).toBeLessThan(SWEAT.glossCap / 4);
  });

  it('puts the lather on the girth, the neck and the front rim of the saddle area only', () => {
    expect(sweatFoam(rest(0.24, 1.2, 0.34), NONE, NO_FACE)).toBeGreaterThan(0.5); // girth
    expect(sweatFoam(rest(0.1, 1.75, 0.95), NONE, NO_FACE)).toBeGreaterThan(0.5); // neck
    expect(sweatFoam(rest(0, 1.55, 0.1), NONE, NO_FACE)).toBeLessThan(0.1); // middle of the pad
    expect(sweatFoam(rest(0, 1.55, SWEAT.saddle.z1 - 0.03), NONE, NO_FACE)).toBeGreaterThan(0.3); // front rim
    // no row of dots at the rear edge of the saddle area (from above it would read as a seam)
    expect(sweatFoam(rest(0, 1.55, -0.27), NONE, NO_FACE)).toBeLessThan(0.1);
  });

  it('puts the girth lather in a soft band where the strap rubs, not up to the withers', () => {
    const G = SWEAT.girth;
    const z = (G.z0 + G.z1) / 2;
    const foamAt = (h) => sweatFoam(rest(0.24, legTop(z) + h, z), NONE, NO_FACE);
    const mid = (G.foamBand[0] + G.foamBand[1]) / 2;
    expect(foamAt(mid)).toBeGreaterThan(0.5);
    // above the band the lather is gone, although the girth field itself reaches higher (it
    // fades out only at y 1.2 ... 1.45)
    const above = G.foamBand[1] + G.foamEdge + 0.02;
    expect(legTop(z) + above).toBeLessThan(G.high[1] - 0.05);
    expect(foamAt(above)).toBeLessThan(0.02);
    // its edges are soft: no step of more than 0.15 between two heights 1 cm apart
    for (let hi = 0; hi < 70; hi++) {
      const h = hi / 100;
      expect(Math.abs(foamAt(h + 0.01) - foamAt(h)), `h ${h}`).toBeLessThan(0.15);
    }
  });

  it('keeps the lather to narrow bands: the front rim, a girth strip, the neck, never the whole pad', () => {
    let covered = 0;
    let samples = 0;
    for (let z = SWEAT.saddle.z0; z <= SWEAT.saddle.z1; z += 0.01) {
      samples += 1;
      if (sweatFoam(rest(0, 1.55, z), NONE, NO_FACE) > 0.3) covered += 1;
    }
    // along the pad (z0 to z1, 0.96 m): the front rim (0.05 m) and the girth strip (0.10 m), a third at most
    expect(covered / samples).toBeLessThan(0.35);
    expect(SWEAT.girth.z1 - SWEAT.girth.z0).toBeLessThanOrEqual(0.12);
    expect(SWEAT.saddle.rim).toBeLessThanOrEqual(0.06);
  });

  it('thins the lather softly with one coarse noise octave, and never cuts it up into spots', () => {
    // features of at least 10 cm (the noise has at most 8 per metre), far above the size of a pixel
    expect(SWEAT.foamScale).toBeLessThanOrEqual(8);
    expect(SWEAT.foamScale).toBeGreaterThanOrEqual(4);
    // the noise only thins the band: even at its weakest (n01 = 0) most of the lather is left, and
    // the share rises smoothly with the noise (no threshold, so no separate islands can form)
    expect(foamShare(0)).toBeCloseTo(1 - SWEAT.foamMottle, 9);
    expect(foamShare(0)).toBeGreaterThanOrEqual(0.5);
    expect(foamShare(1)).toBe(1);
    expect(foamShare(-3)).toBe(foamShare(0));
    expect(foamShare(3)).toBe(1);
    let last = foamShare(0);
    for (let i = 1; i <= 100; i++) {
      const share = foamShare(i / 100);
      expect(share).toBeGreaterThanOrEqual(last);
      expect(share - last).toBeLessThan(0.01);
      last = share;
    }
  });

  it('keeps the lather in narrow connected bands where the tack rubs, never in the open neck', () => {
    // the crest line follows the top of the neck; the lather is a strip below it
    expect(crestY(0.5)).toBeCloseTo(SWEAT.crest.y0, 9);
    expect(crestY(1.3)).toBeGreaterThan(crestY(0.9));
    const crest = crestY(1.0);
    expect(sweatFoam(rest(0.1, crest - 0.08, 1.0), NONE, NO_FACE)).toBeGreaterThan(0.5);
    // the open middle of the neck and its lower half carry none
    for (const depth of [0.2, 0.3, 0.45]) {
      expect(sweatFoam(rest(0.12, crest - depth, 1.0), NONE, NO_FACE), String(depth)).toBe(0);
    }
    // everywhere on the body that the lather reaches lies in one of the bands: the strip below the
    // crest (at most 17 cm deep), the girth, or the rim of the saddle area (a 6 cm margin included)
    const N = SWEAT.neck;
    for (let z = -0.4; z <= 1.5; z += 0.02) {
      for (let y = 0.8; y <= 2.2; y += 0.02) {
        const foam = sweatFoam(rest(0.12, y, z), NONE, NO_FACE);
        if (foam < 0.05) continue;
        const inNeck =
          crestY(z) - y >= N.foamDepth[0] - 0.06 && crestY(z) - y <= N.foamDepth[1] + 0.06;
        const inGirth = z >= SWEAT.girth.z0 - 0.1 && z <= SWEAT.girth.z1 + 0.1;
        const inRim = Math.abs(z - SWEAT.saddle.z1) <= SWEAT.saddle.rim + 0.06;
        expect(inNeck || inGirth || inRim, `${z.toFixed(2)} ${y.toFixed(2)}`).toBe(true);
      }
    }
  });

  it('shapes the sweat from smooth fields: no box edge, no corner, no near-black blob at the belly', () => {
    // no step larger than 0.2 between two points a centimetre apart, over the whole side of the horse
    for (const along of ['y', 'z']) {
      for (let a = -0.4; a <= 2.2; a += 0.05) {
        let last = null;
        for (let b = 0.7; b <= 2.2; b += 0.01) {
          const p = along === 'y' ? rest(0.15, b, a) : rest(0.15, a, b - 0.4);
          if (spotAt(p, NONE, NO_FACE) > SPOT.croup) {
            last = null; // the head and the legs are separate spots: they carry no sweat at all
            continue;
          }
          const m = sweatMask(p, NONE, NO_FACE);
          if (last !== null) expect(Math.abs(m - last), `${along} ${a} ${b}`).toBeLessThan(0.2);
          last = m;
        }
      }
    }
    // the girth fades out before the belly line, the chest is an ellipse that fades out radially
    const top = legTop(0.34);
    expect(sweatMask(rest(0.24, top + 0.03, 0.34), NONE, NO_FACE)).toBeLessThan(0.1);
    expect(sweatMask(rest(0.12, 1.33 + 0.2, 0.8 + 0.15), NONE, NO_FACE)).toBeLessThan(0.1);
    expect(SWEAT.girth.edge).toBeGreaterThanOrEqual(0.08);
    expect(SWEAT.neck.edge).toBeGreaterThanOrEqual(0.08);
    expect(SWEAT.neck.depth[1] - SWEAT.neck.depth[0]).toBeGreaterThanOrEqual(0.15);
  });

  it('shows the lather faintly on a dark coat and more on a light one', () => {
    const black = linearOf(coatParams('black').base);
    const white = linearOf([0.9, 0.9, 0.88]);
    expect(lightness(black)).toBeLessThan(0.2);
    expect(foamOpacity(black)).toBeLessThanOrEqual(0.1);
    expect(foamOpacity(white)).toBeGreaterThanOrEqual(0.25);
    expect(foamOpacity(white)).toBeLessThanOrEqual(0.5);
    // pinned shares (the earlier 0.28 / 0.03 left the dark coat without a visible lather)
    expect(SWEAT.foamOpacity).toBeGreaterThanOrEqual(0.36);
    expect(SWEAT.foamOpacity).toBeLessThanOrEqual(0.42);
    expect(SWEAT.foamOpacityDark).toBeGreaterThanOrEqual(0.035);
    expect(SWEAT.foamOpacityDark).toBeLessThanOrEqual(0.05);
  });

  it('shows the thinnest lather on the damp coat of every coat (the palomino and grey too, STA-010)', () => {
    for (const coat of COATS) {
      const dry = linearOf(coatParams(coat).base);
      const damp = dry.map((v) => v * (1 - SWEAT.darken));
      const lather = mix(damp, SWEAT.foam, foamOpacity(dry) * foamShare(0));
      expect(deltaE(damp, lather), coat).toBeGreaterThanOrEqual(10);
    }
  });

  it('makes the damp coat clearly darker where the mask is 1, as the main signal of the sweat', () => {
    expect(SWEAT.darken).toBeGreaterThanOrEqual(0.4);
    expect(SWEAT.darken).toBeLessThan(0.7);
    // the lather is a faint, soft rim of it, not the main signal
    expect(SWEAT.foamOpacity).toBeLessThanOrEqual(0.5);
  });
});

describe('wet fur', () => {
  it('darkens every colour of every coat except black at full wetness, and is linear in wet', () => {
    for (const coat of COATS) {
      const params = coatParams(coat);
      for (const key of COAT_COLOURS) {
        const dry = linearOf(params[key]);
        if (luma(dry) < 0.02) continue; // black stays nearly black
        expect(luma(wetColor(dry, 1)), `${coat} ${key}`).toBeLessThanOrEqual(luma(dry) * 0.8);
        const half = wetColor(dry, 0.5);
        const mid = mix(wetColor(dry, 0), wetColor(dry, 1), 0.5);
        half.forEach((v, i) => expect(v).toBeCloseTo(mid[i], 10));
        expect(wetColor(dry, 0)).toEqual(dry);
      }
    }
    expect(WET.gloss).toBeGreaterThan(0.5);
  });

  it('darkens a light coat a good deal at full wetness (the shine must not make it look like metal)', () => {
    for (const coat of ['grey', 'palomino', 'dun']) {
      const dry = linearOf(coatParams(coat).base);
      expect(luma(wetColor(dry, 1)), coat).toBeLessThanOrEqual(luma(dry) * 0.55);
    }
  });

  it('gives wet fur only small sharp glints: no broad lobe, no boost on light coats, a soft cap', () => {
    // a wet grey must read as a darker blue-grey, not pewter, a wet palomino not as varnished wood:
    // the darkening carries the look, the glints are narrow and weak
    expect(WET.broadGain).toBe(0);
    expect(WET.lightGain).toBe(0);
    // no lacquer streak: wet fur stays fairly rough (0.18 made a varnished stripe on a flank)
    expect(WET.roughness).toBeGreaterThanOrEqual(0.4);
    expect(WET.specGain).toBeLessThanOrEqual(0.2);
    expect(WET.specPower).toBeGreaterThanOrEqual(60);
    expect(WET.specCap).toBeLessThanOrEqual(0.5);
    expect(WET.specCap).toBeGreaterThan(0);
    // long hair shines less than the coat (a sharp hair corner must not flash white)
    expect(WET.longHair).toBeLessThan(1);
    expect(WET.longHair).toBeGreaterThan(0);
  });

  it('keeps the stronger lobes for the happy shine, which has to show on a light coat', () => {
    expect(WET.specGainShine).toBeGreaterThanOrEqual(2 * WET.specGain);
    expect(WET.broadGainShine).toBeGreaterThan(WET.broadGain);
    expect(WET.lightGainShine).toBeGreaterThan(WET.lightGain);
  });
});

describe('shine', () => {
  const FRAME = 1 / 60;

  it('rises to the top in 0.4 s, holds until 2.5 s and has faded out at 5 s', () => {
    expect(SHINE).toEqual({ riseS: 0.4, holdUntilS: 2.5, endS: 5.0 });
    expect(shineLevel(0)).toBe(0);
    expect(shineLevel(0.4)).toBeGreaterThanOrEqual(0.95);
    expect(shineLevel(1.2)).toBe(1);
    expect(shineLevel(2.5)).toBe(1);
    expect(shineLevel(3.75)).toBeGreaterThan(0);
    expect(shineLevel(3.75)).toBeLessThan(1);
    expect(shineLevel(5)).toBe(0);
    expect(shineLevel(9)).toBe(0);
    expect(shineLevel(-1)).toBe(0);
  });

  it('rises by less than 0.046 per frame of 1/60 s (the shading is a little steeper than the level)', () => {
    // 0.85 linear and 0.15 smoothstep give 0.0448; 0.7 / 0.3 would give 0.0479
    let steepest = 0;
    for (let t = 0; t < SHINE.riseS + FRAME; t += FRAME / 4) {
      steepest = Math.max(steepest, Math.abs(shineLevel(t + FRAME) - shineLevel(t)));
    }
    expect(steepest).toBeLessThanOrEqual(0.046);
    expect(steepest).toBeGreaterThan(0.04);
  });

  it('never jumps by more than 0.05 between two frames of 1/60 s', () => {
    let last = shineLevel(0);
    for (let t = FRAME; t < 6; t += FRAME) {
      const level = shineLevel(t);
      expect(Math.abs(level - last)).toBeLessThanOrEqual(0.05);
      last = level;
    }
  });

  it('runs on its own and ends at 5 s', () => {
    const shine = createShine();
    expect(shine.level).toBe(0);
    startShine(shine);
    let peak = 0;
    for (let i = 0; i < 60 * 6; i++) {
      stepShine(shine, FRAME);
      peak = Math.max(peak, shine.level);
    }
    expect(peak).toBe(1);
    expect(shine.level).toBe(0);
    expect(shine.active).toBe(false);
  });

  it('starts again from the current level, without a jump, also during the decay', () => {
    for (const stopAt of [0.1, 0.25, 1.5, 3.2, 4.4]) {
      const shine = createShine();
      startShine(shine);
      let before = 0;
      for (let t = 0; t < stopAt; t += FRAME) {
        stepShine(shine, FRAME);
        before = shine.level;
      }
      startShine(shine);
      expect(Math.abs(shine.level - before), `at ${stopAt}`).toBeLessThan(0.01);
      stepShine(shine, FRAME);
      expect(Math.abs(shine.level - before)).toBeLessThanOrEqual(0.05);
      // from here it rises to the top again and fades out
      let after = 0;
      for (let i = 0; i < 60 * 6; i++) {
        stepShine(shine, FRAME);
        after = Math.max(after, shine.level);
      }
      expect(after).toBe(1);
      expect(shine.level).toBe(0);
    }
  });

  it('does nothing when it is not started, and stops on request', () => {
    const shine = createShine();
    stepShine(shine, 1);
    expect(shine.level).toBe(0);
    startShine(shine);
    stepShine(shine, 1);
    expect(shine.level).toBe(1);
    stopShine(shine);
    expect(shine).toEqual(createShine());
    stepShine(shine, 1);
    expect(shine.level).toBe(0);
  });
});

describe('sanitizeLook', () => {
  const prev = () => ({ ...createLook(), wet: 0.7 });

  it('starts clean', () => {
    const look = createLook();
    expect(Object.keys(look.dirt)).toEqual([...SPOTS]);
    expect(Object.values(look.dirt).every((v) => v === 0)).toBe(true);
    expect([look.sweat, look.wet]).toEqual([0, 0]);
  });

  it('takes the fields that are there and keeps the others', () => {
    const next = sanitizeLook(prev(), { dirt: { head: 0.5 } });
    expect(next.wet).toBe(0.7);
    expect(next.dirt.head).toBe(0.5);
    const sweaty = sanitizeLook(next, { sweat: 0.4 });
    expect(sweaty.dirt.head).toBe(0.5);
    expect(sweaty.sweat).toBe(0.4);
    expect(sweaty.wet).toBe(0.7);
    const dry = sanitizeLook(sweaty, { wet: 0 });
    expect(dry).toEqual({ ...sweaty, wet: 0 });
  });

  it('replaces the whole dirt map: missing or invalid spots are 0 and foreign keys are ignored', () => {
    const start = sanitizeLook(prev(), { dirt: { head: 1, tail: 1 } });
    const next = sanitizeLook(start, { dirt: { mane: 0.5, tail: 'x', croup: NaN, bogus: 1 } });
    expect(next.dirt.mane).toBe(0.5);
    expect(next.dirt.head).toBe(0);
    expect(next.dirt.tail).toBe(0);
    expect(next.dirt.croup).toBe(0);
    expect('bogus' in next.dirt).toBe(false);
    expect(Object.keys(next.dirt)).toEqual([...SPOTS]);
  });

  it('clears all dirt when the dirt is not an object', () => {
    const start = sanitizeLook(prev(), { dirt: { head: 1 } });
    for (const dirt of [null, 0.5, 'x', true]) {
      expect(Object.values(sanitizeLook(start, { dirt }).dirt).every((v) => v === 0)).toBe(true);
    }
  });

  it('limits numbers to 0..1 and takes anything that is not a finite number as 0', () => {
    const next = sanitizeLook(prev(), {
      dirt: { head: 3, mane: -2, tail: Infinity },
      sweat: 7,
      wet: -1,
    });
    expect([next.dirt.head, next.dirt.mane, next.dirt.tail]).toEqual([1, 0, 0]);
    expect([next.sweat, next.wet]).toEqual([1, 0]);
    for (const bad of [NaN, 'x', null, {}, Infinity]) {
      expect(sanitizeLook(prev(), { sweat: bad, wet: bad }).sweat).toBe(0);
      expect(sanitizeLook(prev(), { wet: bad }).wet).toBe(0);
    }
  });

  it('keeps everything for input that is not an object', () => {
    for (const bad of [undefined, null, 5, 'x', true]) {
      expect(sanitizeLook(prev(), bad)).toEqual(prev());
    }
  });

  it('does not change its input and does not hand out its own objects', () => {
    const start = prev();
    const next = sanitizeLook(start, { sweat: 1 });
    expect(start).toEqual(prev());
    expect(next.dirt).not.toBe(start.dirt);
  });
});

describe('gear', () => {
  it('shows the blanket only at t = 0 and the saddle gear only from t > 0 on a full horse', () => {
    for (const blanket of [true, false]) {
      for (const t of [0, 0.001, 0.5, 1]) {
        for (const tier of ['full', 'calm']) {
          expect(gearVisibility({ blanket, t, tier }), `${blanket} ${t} ${tier}`).toEqual({
            blanket: blanket && t === 0,
            tack: t > 0 && tier !== 'calm',
          });
        }
      }
    }
  });

  it('never shows the blanket and the saddle gear together', () => {
    for (const blanket of [true, false]) {
      for (const t of [0, 1e-9, 0.3, 1]) {
        for (const tier of ['full', 'calm']) {
          const v = gearVisibility({ blanket, t, tier });
          expect(v.blanket && v.tack).toBe(false);
        }
      }
    }
  });

  it('fades the saddle gear in steadily inside a short dithered phase: 0 at t = 0, 1 at t = 1', () => {
    expect(tackFade(0)).toBe(0);
    expect(tackFade(1)).toBe(1);
    // the phase is a third of the saddling at most
    expect(TACK_FADE[1] - TACK_FADE[0]).toBeLessThanOrEqual(0.4);
    let last = 0;
    for (let t = 0.01; t <= 1.0001; t += 0.01) {
      const v = tackFade(t);
      if (t > TACK_FADE[0] + 0.011 && t < TACK_FADE[1] - 0.011) expect(v).toBeGreaterThan(last);
      else expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
    expect(tackFade(TACK_FADE[0])).toBe(0);
    expect(tackFade(TACK_FADE[1])).toBe(1);
  });

  it('changes the fade by at most 1/20 in one frame of 1/60 of the saddling (the pattern has 64 levels)', () => {
    let worst = 0;
    for (let t = 0; t <= 1; t += 1 / 600) {
      const step = tackFade(Math.min(t + 1 / 60, 1)) - tackFade(t);
      worst = Math.max(worst, step);
    }
    expect(worst).toBeLessThanOrEqual(0.05);
    // a frame crosses three levels of the 8 x 8 pattern at most
    expect(worst * 64).toBeLessThanOrEqual(3 + 1e-9);
  });

  it('limits a number to 0..1 and makes everything that is not a finite number 0', () => {
    for (const bad of [NaN, 'x', null, undefined, Infinity, -Infinity, {}, [], '0.5']) {
      expect(unit(bad), String(bad)).toBe(0);
    }
    expect(unit(-1)).toBe(0);
    expect(unit(7)).toBe(1);
    expect(unit(0.25)).toBe(0.25);
    expect(tackFade(NaN)).toBe(0);
  });

  it('draws every pixel at fade 1 and a growing share of them as the fade grows (Bayer 8 x 8)', () => {
    const seen = new Set();
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) seen.add(Math.round(bayer8(x, y) * 64 - 0.5));
    expect(seen.size).toBe(64); // every threshold once
    expect(bayer8(8, 8)).toBe(bayer8(0, 0)); // repeats every 8 pixels
    for (const fade of [0.25, 0.5, 0.75]) {
      let drawn = 0;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (bayer8(x, y) < fade) drawn += 1;
      expect(drawn).toBe(fade * 64);
    }
    // neighbours are far apart in the order: no clumps of pixels at a low fade
    expect(bayer8(0, 0)).toBeLessThan(bayer8(1, 0));
    expect(Math.abs(bayer8(0, 0) - bayer8(1, 0))).toBeGreaterThan(0.3);
  });

  it('has a blanket body colour that stands out from every coat, mane and tail', () => {
    for (const coat of COATS) {
      const params = coatParams(coat);
      for (const key of ['base', 'hair']) {
        expect(
          deltaE(linearOf(BLANKET.body), linearOf(params[key])),
          `${coat} ${key}`,
        ).toBeGreaterThanOrEqual(25);
      }
    }
    expect(BLANKET.trim).toHaveLength(3);
  });
});
