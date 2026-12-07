// Coat colors and head markings as pure data (sRGB 0..1). The shader (material.js) renders them.

import { COATS, DEFAULT_APPEARANCE, MARKINGS } from '../../../domain/horse/appearance.js';

const WHITE = [0.93, 0.92, 0.9];

/**
 * The dorsal stripe of the dun (rest space, metres), used by the shader of material.js: half width
 * at the tail root and at the withers (`width`, blended over `widthZ`), the share of the width that
 * is solid (`solid`), the wandering of the edge (`wobble` metres, `wobbleScale` per metre along the
 * back), the heights and lengths over which the stripe fades in (`y`, `zRear`) and out (`zFront`),
 * and how dark it is (`strength`).
 */
export const DORSAL = Object.freeze({
  width: Object.freeze([0.02, 0.05]),
  widthZ: Object.freeze([-0.8, 0.5]),
  solid: 0.3,
  wobble: 0.004,
  wobbleScale: 7,
  y: Object.freeze([1.4, 1.5]),
  zRear: Object.freeze([-0.8, -0.72]),
  zFront: Object.freeze([0.5, 0.62]),
  strength: 0.9,
});

// base: main coat, dark: topline/dapple net, belly: underside, hair: mane/tail,
// points: amount of dark lower legs (pointColor), muzzle: muzzle/nostril skin, hoof: horn,
// dorsal: dark dorsal stripe in pointColor (1 on the dun, 0 otherwise)
const PALETTE = {
  chestnut: {
    base: [0.52, 0.24, 0.1],
    dark: [0.4, 0.17, 0.07],
    belly: [0.62, 0.33, 0.15],
    hair: [0.72, 0.45, 0.22],
    points: 0,
    pointColor: [0.45, 0.2, 0.08],
    muzzle: [0.36, 0.2, 0.14],
    hoof: [0.2, 0.16, 0.13],
    white: WHITE,
    dapple: 0,
    pinto: 0,
    dorsal: 0,
  },
  bay: {
    base: [0.36, 0.19, 0.09],
    dark: [0.22, 0.11, 0.05],
    belly: [0.45, 0.26, 0.13],
    hair: [0.035, 0.03, 0.028],
    points: 1,
    pointColor: [0.04, 0.035, 0.032],
    muzzle: [0.14, 0.09, 0.07],
    hoof: [0.12, 0.1, 0.09],
    white: WHITE,
    dapple: 0,
    pinto: 0,
    dorsal: 0,
  },
  black: {
    base: [0.075, 0.068, 0.068],
    dark: [0.05, 0.046, 0.046],
    belly: [0.1, 0.085, 0.08],
    hair: [0.03, 0.028, 0.028],
    points: 0.6,
    pointColor: [0.045, 0.042, 0.042],
    muzzle: [0.09, 0.075, 0.07],
    hoof: [0.1, 0.09, 0.085],
    white: WHITE,
    dapple: 0,
    pinto: 0,
    dorsal: 0,
  },
  grey: {
    base: [0.86, 0.86, 0.84],
    dark: [0.6, 0.6, 0.6],
    belly: [0.9, 0.9, 0.88],
    hair: [0.9, 0.89, 0.86],
    points: 0.55,
    pointColor: [0.55, 0.55, 0.55],
    muzzle: [0.22, 0.21, 0.22],
    hoof: [0.25, 0.23, 0.21],
    white: [0.95, 0.95, 0.94],
    dapple: 1,
    pinto: 0,
    dorsal: 0,
  },
  pinto: {
    base: [0.33, 0.17, 0.08],
    dark: [0.24, 0.12, 0.06],
    belly: [0.38, 0.2, 0.1],
    hair: [0.08, 0.06, 0.05],
    points: 0,
    pointColor: [0.3, 0.15, 0.07],
    muzzle: [0.16, 0.1, 0.08],
    hoof: [0.18, 0.15, 0.12],
    white: WHITE,
    dapple: 0,
    pinto: 1,
    dorsal: 0,
  },
  dun: {
    base: [0.66, 0.53, 0.36],
    dark: [0.52, 0.41, 0.27],
    belly: [0.74, 0.62, 0.45],
    hair: [0.05, 0.04, 0.035],
    points: 1,
    pointColor: [0.06, 0.05, 0.045],
    muzzle: [0.16, 0.11, 0.09],
    hoof: [0.13, 0.11, 0.1],
    white: WHITE,
    dapple: 0,
    pinto: 0,
    dorsal: 1,
  },
  palomino: {
    base: [0.78, 0.57, 0.25],
    dark: [0.66, 0.46, 0.19],
    belly: [0.86, 0.68, 0.38],
    hair: [0.93, 0.89, 0.78],
    points: 0,
    pointColor: [0.7, 0.5, 0.22],
    muzzle: [0.3, 0.2, 0.15],
    hoof: [0.24, 0.19, 0.15],
    white: WHITE,
    dapple: 0,
    pinto: 0,
    dorsal: 0,
  },
};

export function normalizeAppearance(a = {}) {
  return {
    coat: COATS.includes(a?.coat) ? a.coat : DEFAULT_APPEARANCE.coat,
    marking: MARKINGS.includes(a?.marking) ? a.marking : DEFAULT_APPEARANCE.marking,
  };
}

export function coatParams(coat) {
  return PALETTE[COATS.includes(coat) ? coat : DEFAULT_APPEARANCE.coat];
}

export function markingIndex(marking) {
  const i = MARKINGS.indexOf(marking);
  return i < 0 ? MARKINGS.indexOf(DEFAULT_APPEARANCE.marking) : i;
}

/** Marking regions in head coordinates (s along the head from the poll, u lateral; meters). */
export const MARKING_REGIONS = {
  star: { s: 0.155, rs: 0.048, ru: 0.038 },
  blaze: { s0: 0.08, s1: 0.615, w0: 0.026, w1: 0.042 },
  snip: { s: 0.575, rs: 0.026, ru: 0.022 },
};
