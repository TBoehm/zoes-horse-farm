// Pure parts of the care look (STA-010): which of the 14 body spots a point of the horse belongs to,
// and the values behind dirt, sweat, wetness, shine, the blanket colours and the gear rules.
import { describe, expect, it } from 'vitest';
import { COATS } from '../../../domain/horse/appearance.js';
import { SPOTS, TOOLS, TOOL_SPOTS, spotDirt } from '../../../domain/stable/grooming.js';
import {
  BLANKET,
  DIRT,
  DIRT_COLOR,
  SHINE,
  SPOT,
  SPOT_ZONES,
  SWEAT,
  WET,
  bayer8,
  createLook,
  createShine,
  dirtShift,
  dirtThreshold,
  foamOpacity,
  gearVisibility,
  legTop,
  lightness,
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
  wetColor,
} from './care-look.js';
import { coatParams } from './coats.js';
import { buildBodyGeometry, torsoSection } from './geometry.js';
import { PROFILES } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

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
  const { skinIndex, skinWeight, aMat, aFace } = geometry.attributes;
  let best = 0;
  let weight = -1;
  for (let k = 0; k < 4; k++) {
    const w = skinWeight.getComponent(i, k);
    if (w > weight) {
      weight = w;
      best = skinIndex.getComponent(i, k);
    }
  }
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

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const linearOf = (srgb) => srgb.map(toLinear);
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

  it('has a threshold that falls with every stroke of every spot, and none without dirt', () => {
    for (const spot of SPOTS) {
      const values = dirtValues(spot);
      expect(values[0]).toBe(0);
      expect(values[values.length - 1]).toBe(1);
      for (let i = 1; i < values.length; i++) {
        expect(dirtThreshold(values[i]), `${spot} ${values[i]}`).toBeLessThan(
          dirtThreshold(values[i - 1]),
        );
      }
    }
    // no noise value (0..1) plus the soft edge reaches the threshold of a clean spot
    expect(dirtThreshold(0)).toBeGreaterThanOrEqual(1 + DIRT.edge);
  });

  it('keeps the opacity and the face factor that leave the coat and the markings visible', () => {
    expect(DIRT.opacity).toBeLessThanOrEqual(0.8);
    expect(DIRT.mottle).toBeGreaterThan(0);
    expect(DIRT.faceFront).toBeLessThanOrEqual(0.2);
  });

  it('puts less dirt on the top line and the head and more on the lower body', () => {
    const back = SPOTS.indexOf('backBelly');
    expect(dirtShift(2.0, back)).toBeGreaterThan(0);
    expect(dirtShift(0.3, back)).toBeLessThan(0);
    expect(dirtShift(1.0, back)).toBeGreaterThan(dirtShift(0.5, back));
    expect(dirtShift(1.9, back)).toBeGreaterThan(dirtShift(1.0, back));
    // the top line stays almost clean at full dirt, the lower body is covered (a child sees dust and
    // mud gather low, not a coat pattern)
    expect(dirtThreshold(1) + dirtShift(1.75, back)).toBeGreaterThanOrEqual(0.72);
    expect(dirtThreshold(1) + dirtShift(0.9, back)).toBeLessThanOrEqual(0.35);
    // the head has no height shift; hair and hooves are small, so they get bigger patches
    const head = SPOTS.indexOf('head');
    expect(dirtShift(2.0, head)).toBe(dirtShift(0.3, head));
    expect(dirtShift(2.0, head)).toBeLessThan(0);
    for (const name of ['head', 'mane', 'tail', 'hoofFL', 'hoofHR', 'legFL']) {
      expect(dirtShift(1.2, SPOTS.indexOf(name)), name).toBeLessThan(0);
    }
    // the shift stays within the range that the steps of the dirt cover, so no spot gets all or nothing
    for (let spot = 0; spot < SPOTS.length; spot++) {
      for (const y of [0, 0.5, 1, 1.5, 2, 2.5]) {
        expect(Math.abs(dirtShift(y, spot))).toBeLessThanOrEqual(DIRT.span * 1.25);
      }
    }
  });

  it('shows on every colour of every coat: one earth colour that stands out from all grounds', () => {
    for (const coat of COATS) {
      const params = coatParams(coat);
      for (const key of COAT_COLOURS) {
        const ground = linearOf(params[key]);
        const dirty = mix(ground, DIRT_COLOR, DIRT.opacity);
        expect(deltaE(ground, dirty), `${coat} ${key}`).toBeGreaterThanOrEqual(15);
      }
    }
    // earth is a brown: lighter than black and darker than white
    expect(luma(DIRT_COLOR)).toBeGreaterThan(0.1);
    expect(luma(DIRT_COLOR)).toBeLessThan(0.2);
    const [r, g, b] = DIRT_COLOR;
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  it('shows less on long hair than on the body', () => {
    expect(DIRT.hairOpacity).toBeLessThanOrEqual(0.6);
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
      rest(0.24, 1.05, 0.34), // girth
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

  it('puts the lather on the girth, the neck and the rims of the saddle area only', () => {
    expect(sweatFoam(rest(0.24, 1.05, 0.34), NONE, NO_FACE)).toBeGreaterThan(0.5); // girth
    expect(sweatFoam(rest(0.1, 1.75, 0.95), NONE, NO_FACE)).toBeGreaterThan(0.5); // neck
    expect(sweatFoam(rest(0, 1.55, 0.1), NONE, NO_FACE)).toBeLessThan(0.1); // middle of the pad
    expect(sweatFoam(rest(0, 1.55, -0.27), NONE, NO_FACE)).toBeGreaterThan(0.3); // rear rim
  });

  it('keeps the lather to narrow bands: the rims, a girth strip, the neck, never the whole pad', () => {
    let covered = 0;
    let samples = 0;
    for (let z = SWEAT.saddle.z0; z <= SWEAT.saddle.z1; z += 0.01) {
      samples += 1;
      if (sweatFoam(rest(0, 1.55, z), NONE, NO_FACE) > 0.3) covered += 1;
    }
    // along the pad (0.85 m): the two rims (0.05 m each) and the girth strip (0.10 m), a third at most
    expect(covered / samples).toBeLessThan(0.35);
    expect(SWEAT.girth.z1 - SWEAT.girth.z0).toBeLessThanOrEqual(0.12);
    expect(SWEAT.saddle.rim).toBeLessThanOrEqual(0.06);
  });

  it('draws the lather as long streaks along the body, not as dashes or dots', () => {
    expect(SWEAT.foamScale[0] / SWEAT.foamScale[2]).toBeGreaterThanOrEqual(15);
    expect(SWEAT.foamScale[0]).toBe(SWEAT.foamScale[1]);
  });

  it('shows the lather faintly on a dark coat and more on a light one', () => {
    const black = linearOf(coatParams('black').base);
    const white = linearOf([0.9, 0.9, 0.88]);
    expect(lightness(black)).toBeLessThan(0.2);
    expect(foamOpacity(black)).toBeLessThanOrEqual(0.1);
    expect(foamOpacity(white)).toBeGreaterThanOrEqual(0.25);
    expect(foamOpacity(white)).toBeLessThanOrEqual(0.5);
  });

  it('makes the damp coat clearly darker where the mask is 1, as the main signal of the sweat', () => {
    expect(SWEAT.darken).toBeGreaterThanOrEqual(0.4);
    expect(SWEAT.darken).toBeLessThan(0.7);
    // the lather is a faint, streaky rim of it, not the main signal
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
    let last = 0;
    for (let t = 0.01; t <= 1.0001; t += 0.01) {
      const v = tackFade(t);
      // the dithered phase is short: nothing before 0.2, complete from 0.8
      if (t > 0.21 && t < 0.79) expect(v).toBeGreaterThan(last);
      else expect(v).toBeGreaterThanOrEqual(last);
      expect(v - last).toBeLessThan(0.05);
      last = v;
    }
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
