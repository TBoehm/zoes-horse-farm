// The care look of a stable horse as pure data and functions (STA-010): which of the 14 body spots a
// point of the horse belongs to, and the values behind dirt, sweat, wetness, shine, the blanket and
// the saddle gear. No three.js, no DOM, no state at module level, no clock: time only comes in as a
// number. The shader text of material.js is built from the same constants (SPOT_GLSL, the numbers of
// DIRT, SWEAT, WET); the branches of the GLSL functions are written out a second time next to their
// JS twins (spotAt, sweatMask / sweatFoam / sweatSheen, sweatGlossCap, foamOpacity, dirtUniform,
// dirtThreshold, dirtWeight, dirtOpacity, dirtColor, lightness, wetColor, bayer8).
// care-look-glsl.test.js runs the GLSL text as JS and compares it with the twins on the vertices of
// the horse and the pony, so a change on one side only fails a test. All numbers are display
// constants, not game values.
import { SPOTS } from '../../../domain/stable/grooming.js';
import { REST } from './anatomy.js';
import { clamp, lerp, smoothstep } from './math.js';

export const SPOT = Object.freeze(Object.fromEntries(SPOTS.map((name, i) => [name, i])));

// ---------------------------------------------------------------------------------------------
// Body spots: a point of the rest space (aRest, the reference space of the horse at every size)
// with its material weights (aMat: long hair, hoof, eye, inner ear) and head coordinates (aFace)

/** Belly line of the torso (z, y): the underline of the torso table in geometry.js (measured). */
const LEG_TOP = Object.freeze(
  [
    [-0.82, 1.22],
    [-0.78, 1.16],
    [-0.7, 1.06],
    [-0.59, 1.0],
    [-0.44, 0.96],
    [-0.3, 0.94],
    [-0.14, 0.865],
    [0.02, 0.84],
    [0.17, 0.85],
    [0.31, 0.885],
    [0.44, 0.91],
    [0.57, 0.94],
    [0.655, 0.97],
    [0.745, 1.0],
    [0.82, 1.04],
    [0.87, 1.08],
    [0.9, 1.12],
  ].map((p) => Object.freeze(p)),
);

/**
 * Limits of the zones, measured on the reference geometry (the bones with the largest weight):
 * `zShoulder` and `zCroup` separate neck and shoulder, back and belly, croup (where the skin weights
 * of the front and rear spine bones are equal); `zSplit` is the middle between front and hind hooves;
 * a point is a leg when it lies `legMargin` below the belly line (and in front of `legMaxZ`); the
 * head begins at a plane through the poll (`head`: point and normal in the sagittal plane, `d`).
 */
export const SPOT_ZONES = Object.freeze({
  zShoulder: 0.26,
  zCroup: -0.26,
  zSplit: (REST.front.hoof[2] + REST.hind.hoof[2]) / 2,
  legMargin: 0.03,
  legMaxZ: 0.92,
  head: Object.freeze({ y: 2.05, z: 1.41, ny: 0.69, nz: 0.72, d: -0.02 }),
  legTop: LEG_TOP,
});

/** y of the belly line at z (the legs hang below it); constant beyond the ends of the table. */
export function legTop(z) {
  if (z <= LEG_TOP[0][0]) return LEG_TOP[0][1];
  for (let i = 1; i < LEG_TOP.length; i++) {
    if (z <= LEG_TOP[i][0]) {
      const [z0, y0] = LEG_TOP[i - 1];
      const [z1, y1] = LEG_TOP[i];
      return y0 + ((z - z0) / (z1 - z0)) * (y1 - y0);
    }
  }
  return LEG_TOP[LEG_TOP.length - 1][1];
}

/** 0 left front, 1 right front, 2 left hind, 3 right hind (left is +x, front is in front of zSplit). */
const quarter = (x, z) => (x >= 0 ? 0 : 1) + (z >= SPOT_ZONES.zSplit ? 0 : 2);

/**
 * The index in SPOTS (domain/stable/grooming.js) of the spot that the point belongs to, or -1 for
 * eyes and the inside of the ears (they never get dirt).
 * @param {number[]} rest  x, y, z in the rest space
 * @param {number[]} mat   long hair, hoof, eye, inner ear (0..1)
 * @param {number[]} face  s along the head (-1 outside the head loft), lateral, front-ness
 */
export function spotAt(rest, mat, face) {
  const [x, y, z] = rest;
  if (mat[2] > 0.5 || mat[3] > 0.5) return -1;
  if (mat[0] > 0.5) return z >= 0 ? SPOT.mane : SPOT.tail;
  if (mat[1] > 0.5) return SPOT.hoofFL + quarter(x, z);
  const h = SPOT_ZONES.head;
  if (face[0] >= 0 || h.ny * (y - h.y) + h.nz * (z - h.z) >= h.d) return SPOT.head;
  if (z <= SPOT_ZONES.legMaxZ && y < legTop(z) - SPOT_ZONES.legMargin) {
    return SPOT.legFL + quarter(x, z);
  }
  if (z >= SPOT_ZONES.zShoulder) return SPOT.neckShoulder;
  if (z <= SPOT_ZONES.zCroup) return SPOT.croup;
  return SPOT.backBelly;
}

/** A number as GLSL text (four decimals): the one formatter of every shader text of the horse. */
export const glslFloat = (value) => value.toFixed(4);
const g = glslFloat;

/** The luminance weights (linear rgb): the JS `luminance` and the GLSL texts use these. */
const LUMA = Object.freeze([0.2126, 0.7152, 0.0722]);
const LUMA_GLSL = `vec3(${LUMA.map(g).join(', ')})`;

function legTopGlsl() {
  const terms = [];
  for (let i = 1; i < LEG_TOP.length; i++) {
    const [z0, y0] = LEG_TOP[i - 1];
    const [z1, y1] = LEG_TOP[i];
    terms.push(`  y += ${g((y1 - y0) / (z1 - z0))} * clamp(z - (${g(z0)}), 0.0, ${g(z1 - z0)});`);
  }
  return `float hzLegTop(float z){
  float y = ${g(LEG_TOP[0][1])};
${terms.join('\n')}
  return y;
}`;
}

/**
 * GLSL text of `spotAt`: `int hzSpot(vec3 p, vec4 m, vec3 f)` (the index in SPOTS or -1) and
 * `float hzLegTop(float z)`, made from the constants above. It needs no other function.
 */
export const SPOT_GLSL = /* glsl */ `
${legTopGlsl()}
int hzQuarter(float x, float z){
  return (x >= 0.0 ? 0 : 1) + (z >= ${g(SPOT_ZONES.zSplit)} ? 0 : 2);
}
int hzSpot(vec3 p, vec4 m, vec3 f){
  if (m.z > 0.5 || m.w > 0.5) return -1;
  if (m.x > 0.5) return p.z >= 0.0 ? ${SPOT.mane} : ${SPOT.tail};
  if (m.y > 0.5) return ${SPOT.hoofFL} + hzQuarter(p.x, p.z);
  if (f.x >= 0.0 || ${g(SPOT_ZONES.head.ny)} * (p.y - ${g(SPOT_ZONES.head.y)}) + ${g(SPOT_ZONES.head.nz)} * (p.z - ${g(SPOT_ZONES.head.z)}) >= ${g(SPOT_ZONES.head.d)}) return ${SPOT.head};
  if (p.z <= ${g(SPOT_ZONES.legMaxZ)} && p.y < hzLegTop(p.z) - ${g(SPOT_ZONES.legMargin)}) return ${SPOT.legFL} + hzQuarter(p.x, p.z);
  if (p.z >= ${g(SPOT_ZONES.zShoulder)}) return ${SPOT.neckShoulder};
  if (p.z <= ${g(SPOT_ZONES.zCroup)}) return ${SPOT.croup};
  return ${SPOT.backBelly};
}
`;

// ---------------------------------------------------------------------------------------------
// Dirt: patches of noise in the rest space. The noise value is first turned into an almost uniform
// number `u` (0..1) with a logistic curve, so the area that a patch covers is the number that the
// amount asks for: every stroke takes away a visible share, the last stroke is no exception.

/**
 * `cover` / `exponent` / `cap`: the share of a spot that dirt covers at amount `a` and weight 1 is
 * cover · a^exponent (a root: the first strokes already show), never more than `cap`; `edge`: width
 * of the soft rim of a patch in `u` (`edgeSoft` on the legs and the tail, so their patch borders
 * are not crisp); `none`: threshold of a clean spot (above every `u` and its widest rim);
 * `noiseSd`: spread of the noise on low (two octaves) and on medium and high (three); `logistic`:
 * steepness of the curve that makes `u` uniform; `opacity`: the most a patch covers the coat;
 * `mottle`: the share of the opacity that the fine noise takes away at its weakest (a patch is
 * mottled, not a flat shape). `lowWeight` / `topWeight` / `heightWeight`: on the three body spots
 * the dirt gathers low (belly, lower flank) and thins out towards the top line, as a weight on the
 * area between two heights (y in the rest space, the same on all three, so no edge shows where two
 * spots meet); the top line carries a thin dust film instead of patches (`opacityTop`, the `dust`
 * colour, `veilMottle`: the share of the film that its noise takes away at its weakest).
 * `spotWeight`: more area for small spots and hair, so their patches read; `legRamp`: mud socks,
 * the weight on a leg falls from the hoof (solid mud) to the knee (a few splashes) between the two
 * heights; `tailRamp`: the weight on the tail is largest at its tip (heights of the tail, in the
 * rest space); `faceFront`: factor on the dirt at the front of the face, so the markings stay free.
 */
/**
 * The face front (dirt, wet fur and the happy shine show less there, so the markings stay as they
 * are): the effect fades in over this range of the face coordinate (front-ness, `aFace.z`).
 */
export const FACE_FADE = Object.freeze([0.1, 0.5]);

export const DIRT = Object.freeze({
  cover: 0.5,
  exponent: 0.6,
  cap: 0.92,
  none: 1.4,
  edge: 0.12,
  edgeSoft: 0.3,
  noiseSd: Object.freeze({ low: 0.135, std: 0.109 }),
  logistic: 1.7,
  opacity: 0.8,
  opacityTop: 0.36,
  mottle: 0.45,
  lowWeight: 1.5,
  topWeight: 0.6,
  heightWeight: Object.freeze([1.0, 1.5]),
  veilMottle: 0.5,
  spotWeight: Object.freeze({
    head: 1.3,
    mane: 1.5,
    hoofFL: 1.5,
    hoofFR: 1.5,
    hoofHL: 1.5,
    hoofHR: 1.5,
  }),
  legRamp: Object.freeze({ weight: Object.freeze([1.8, 0.6]), height: Object.freeze([0.25, 0.7]) }),
  tailRamp: Object.freeze({ weight: Object.freeze([1.7, 0.6]), height: Object.freeze([0.7, 1.4]) }),
  faceFront: 0.2,
  // one earth colour (sRGB) for every coat: it stands out from the darkest and the lightest ground;
  // the dust film of the top line is a greyer, darker tan
  earth: Object.freeze([0.43, 0.355, 0.27]),
  dust: Object.freeze([0.5, 0.45, 0.38]),
  // long hair (mane, tail) shows less contrast, so the dirt does not read as a camouflage print
  hairOpacity: 0.55,
  // noise scales (per metre): the patches; `scaleBroad` (a fraction of `scale`) adds a second,
  // broader octave on every level, so patches differ in size; medium and high add a fine octave
  // (`fineShare` of the sum) and crumbs
  scale: 7,
  scaleBroad: 0.4,
  broadShare: 0.4,
  scaleFine: 15,
  fineShare: 0.35,
  // small spots get finer patches: the noise scale factor of a hoof and of a leg (1 elsewhere)
  patchScale: Object.freeze({ hoof: 3.2, leg: 2.0 }),
  // the crumbs are a band of a third noise; they join a patch from `crumbReach` (in `u`) below
  // its threshold, and reach further on the lower body (`crumbLow` times more): the dirt there is
  // splashed
  crumbBand: Object.freeze([0.76, 0.88]),
  crumbReach: 0.1,
  crumbLow: 1.0,
  crumbs: 70,
  // the mottle noise has this fraction of the crumb scale
  mottleScale: 0.5,
});

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const linearOf = (srgb) => srgb.map(toLinear);
const luminance = (c) => LUMA[0] * c[0] + LUMA[1] * c[1] + LUMA[2] * c[2];
/** The colour of the dirt (linear rgb). */
export const DIRT_COLOR = Object.freeze(linearOf(DIRT.earth));
/** The colour of the dust film on the top line (linear rgb). */
export const DUST_COLOR = Object.freeze(linearOf(DIRT.dust));

/** The noise value (0..1) as an almost uniform number (0..1); `low` has fewer octaves. */
export function dirtUniform(n01, low) {
  const sd = low ? DIRT.noiseSd.low : DIRT.noiseSd.std;
  return 1 / (1 + Math.exp((-DIRT.logistic * (n01 - 0.5)) / sd));
}

/** The share of a spot (0..1) that dirt covers at amount a (0..1) and a weight on the area. */
export function dirtCover(a, weight = 1) {
  if (!(a > 0)) return 0;
  return Math.min(DIRT.cover * clamp(a, 0, 1) ** DIRT.exponent * Math.max(weight, 0), DIRT.cap);
}

/**
 * The threshold in `u` above which a patch begins, for a dirt amount a (0..1) and a weight on the
 * area: with it the soft patches cover `dirtCover(a, weight)` of the spot on average. Falls with
 * every stroke; a = 0 shows nothing.
 */
export function dirtThreshold(a, weight = 1, edge = DIRT.edge) {
  if (!(a > 0)) return DIRT.none;
  return 1 - dirtCover(a, weight) - edge / 2;
}

const isLeg = (spot) => spot >= SPOT.legFL && spot <= SPOT.legHR;

/** The width of the soft rim of a patch (in `u`) on a spot: wider on the legs and the hair. */
export function dirtEdge(spot) {
  return isLeg(spot) || spot === SPOT.tail ? DIRT.edgeSoft : DIRT.edge;
}

const BODY_SPOT_COUNT = 3; // neckShoulder, backBelly, croup: the first spots of SPOTS

/** How much of the top line a point is (0 low on the body, 1 on the top line); 0 off the body spots. */
export function dirtTop(y, spot) {
  if (spot >= BODY_SPOT_COUNT) return 0;
  return smoothstep(DIRT.heightWeight[0], DIRT.heightWeight[1], y);
}

/**
 * The weight on the area of dirt for a spot (an index in SPOTS) at height y (rest space): the three
 * body spots get most of it on the lower body and little on the top line; the other spots have
 * their own weight (`DIRT.spotWeight`).
 */
export function dirtWeight(y, spot) {
  const body = lerp(DIRT.lowWeight, DIRT.topWeight, dirtTop(y, spot));
  const leg = lerp(
    DIRT.legRamp.weight[0],
    DIRT.legRamp.weight[1],
    smoothstep(DIRT.legRamp.height[0], DIRT.legRamp.height[1], y),
  );
  const tail = lerp(
    DIRT.tailRamp.weight[0],
    DIRT.tailRamp.weight[1],
    smoothstep(DIRT.tailRamp.height[0], DIRT.tailRamp.height[1], y),
  );
  const ramp = isLeg(spot) ? leg : spot === SPOT.tail ? tail : 1;
  return (spot < BODY_SPOT_COUNT ? body : 1) * ramp * (DIRT.spotWeight[SPOTS[spot]] ?? 1);
}

/** The most a patch covers the coat at this point: full below, a thin film on the top line. */
export function dirtOpacity(y, spot) {
  return lerp(DIRT.opacity, DIRT.opacityTop, dirtTop(y, spot));
}

/** The colour of the dirt (linear rgb) at this point: earth, turning to the dust of the top line. */
export function dirtColor(y, spot) {
  return DIRT_COLOR.map((v, i) => lerp(v, DUST_COLOR[i], dirtTop(y, spot)));
}

/** The dust film (0..1) of the top line at amount a and noise value n01: smooth, no patch edges. */
export function dirtVeil(a, n01) {
  return clamp(a, 0, 1) * lerp(1 - DIRT.veilMottle, 1, clamp(n01, 0, 1));
}

const vec3 = (c) => `vec3(${c.map(g).join(', ')})`;

/** GLSL text of the dirt functions above, and the colours of the dirt. */
export const DIRT_GLSL = /* glsl */ `
float hzDirtUniform(float n01, float sd){
  return 1.0 / (1.0 + exp(-${g(DIRT.logistic)} * (n01 - 0.5) / sd));
}
float hzDirtThreshold(float a, float w, float e){
  if (!(a > 0.0)) return ${g(DIRT.none)};
  return 1.0 - min(${g(DIRT.cover)} * pow(clamp(a, 0.0, 1.0), ${g(DIRT.exponent)}) * max(w, 0.0), ${g(DIRT.cap)}) - e / 2.0;
}
float hzDirtEdge(int spot){
  return (spot >= ${SPOT.legFL} && spot <= ${SPOT.legHR}) || spot == ${SPOT.tail} ? ${g(DIRT.edgeSoft)} : ${g(DIRT.edge)};
}
float hzDirtTop(float y, int spot){
  return spot < ${BODY_SPOT_COUNT} ? smoothstep(${g(DIRT.heightWeight[0])}, ${g(DIRT.heightWeight[1])}, y) : 0.0;
}
float hzDirtVeil(float a, float n01){
  return clamp(a, 0.0, 1.0) * mix(${g(1 - DIRT.veilMottle)}, 1.0, clamp(n01, 0.0, 1.0));
}
float hzDirtWeight(float y, int spot){
  float w = spot < ${BODY_SPOT_COUNT} ? mix(${g(DIRT.lowWeight)}, ${g(DIRT.topWeight)}, hzDirtTop(y, spot)) : 1.0;
  if (spot >= ${SPOT.legFL} && spot <= ${SPOT.legHR}) w *= mix(${g(DIRT.legRamp.weight[0])}, ${g(DIRT.legRamp.weight[1])}, smoothstep(${g(DIRT.legRamp.height[0])}, ${g(DIRT.legRamp.height[1])}, y));
  if (spot == ${SPOT.tail}) w *= mix(${g(DIRT.tailRamp.weight[0])}, ${g(DIRT.tailRamp.weight[1])}, smoothstep(${g(DIRT.tailRamp.height[0])}, ${g(DIRT.tailRamp.height[1])}, y));
${SPOTS.filter((name) => DIRT.spotWeight[name])
  .map((name) => `  if (spot == ${SPOT[name]}) w *= ${g(DIRT.spotWeight[name])};`)
  .join('\n')}
  return w;
}
float hzDirtOpacity(float y, int spot){
  return mix(${g(DIRT.opacity)}, ${g(DIRT.opacityTop)}, hzDirtTop(y, spot));
}
const vec3 hzDirtColor = ${vec3(DIRT_COLOR)};
const vec3 hzDustColor = ${vec3(DUST_COLOR)};
`;

// ---------------------------------------------------------------------------------------------
// Sweat: saddle area, girth, the sides of the neck along the reins and the chest; the lather
// (latherin) is cream white and sits where leather rubs: girth, neck, the front rim of the saddle
// area; it forms a few soft patches that hang together, not streaks

const band = (v, lo, hi, e) => smoothstep(lo - e, lo + e, v) * (1 - smoothstep(hi - e, hi + e, v));

export const SWEAT = Object.freeze({
  darken: 0.58,
  gloss: 0.25,
  foam: Object.freeze([0.93, 0.9, 0.8]),
  // the share of the lather on a light and on a dark coat (cream white shows far more on black)
  foamOpacity: 0.28,
  foamOpacityDark: 0.03,
  // the lather is streaks along its band, not round spots: noise that is stretched along the band
  // (scale per metre along, across and over the width of the horse), a soft edge; `foamRamp`: the
  // sweat amount over which the lather comes in
  foamAlong: 5,
  foamAcross: 30,
  foamWide: 6,
  foamEdge: Object.freeze([0.42, 0.66]),
  foamRamp: Object.freeze([0, 0.4]),
  // the sweat shine is a faint sheen (the dark, damp coat is the main sign): only the narrow lobe, no
  // light-coat boost, and a cap so a convex joint cannot blow out
  glossCap: 0.06,
  // on every coat but black the cap is far smaller: a flat sheen added to a mid-dark damp coat
  // lifts it above the clean coat (a pale grey "saddle pad"); black has no other sign. The cap
  // falls between the two luminances (linear) of the ground colour.
  glossCapCoat: 0.006,
  glossCapLuma: Object.freeze([0.012, 0.03]),
  // the crest line of the neck (y of the top of the neck at z, measured on the geometry): the reins
  // rub below it; `slope` is the rise per metre in front of `z0`
  crest: Object.freeze({ y0: 1.66, z0: 0.7, slope: 0.72 }),
  saddle: Object.freeze({
    z0: -0.3,
    z1: 0.55,
    edge: 0.12,
    y0: 1.0,
    y1: 1.25,
    rim: 0.05,
    rimEdge: 0.03,
  }),
  // the girth: a wide soft band, fading in above the belly line (`low`, heights above it) and out
  // towards the withers (`high`); its lather sits on the lower part (`foamLow`)
  girth: Object.freeze({
    z0: 0.29,
    z1: 0.39,
    edge: 0.08,
    low: Object.freeze([0.04, 0.2]),
    high: Object.freeze([1.2, 1.45]),
    foamLow: Object.freeze([0.2, 0.4]),
  }),
  // the sides of the neck: from the crest down (`depth`: where the sweat fades out, metres below the
  // crest); the lather is a strip of `foamDepth` below the crest, where the reins rub
  neck: Object.freeze({
    z0: 0.62,
    z1: 1.28,
    edge: 0.1,
    x0: 0.02,
    x1: 0.06,
    depth: Object.freeze([0.14, 0.34]),
    foamDepth: Object.freeze([0.03, 0.13]),
    foamEdge: 0.03,
  }),
  // the chest is a soft ellipse above the point of shoulder and the elbow (a convex joint, lit hard):
  // no corner can show; `inner` / 1 are the limits of the fall-off in the squared, scaled distance
  chest: Object.freeze({ z: 0.8, y: 1.33, rz: 0.16, ry: 0.22, inner: 0.25 }),
  // the sweat fades out towards the top of the legs (heights above the belly line, in metres): the
  // leg spots carry none, so without the fade the mask would end in a hard edge
  legFade: Object.freeze([-0.03, 0.12]),
});

/** The y of the crest line of the neck at z. */
export function crestY(z) {
  return SWEAT.crest.y0 + SWEAT.crest.slope * Math.max(z - SWEAT.crest.z0, 0);
}

function sweatParts(rest, mat, face) {
  const spot = spotAt(rest, mat, face);
  if (spot < 0 || spot > SPOT.croup) return null;
  const [x, y, z] = rest;
  const top = legTop(z);
  const S = SWEAT.saddle;
  const pad = band(z, S.z0, S.z1, S.edge) * smoothstep(S.y0, S.y1, y);
  const G = SWEAT.girth;
  const girth =
    band(z, G.z0, G.z1, G.edge) *
    smoothstep(top + G.low[0], top + G.low[1], y) *
    (1 - smoothstep(G.high[0], G.high[1], y));
  const N = SWEAT.neck;
  const depth = crestY(z) - y;
  const neckZ = band(z, N.z0, N.z1, N.edge) * smoothstep(N.x0, N.x1, Math.abs(x));
  const neck = neckZ * (1 - smoothstep(N.depth[0], N.depth[1], depth));
  const neckFoam = neckZ * band(depth, N.foamDepth[0], N.foamDepth[1], N.foamEdge);
  const C = SWEAT.chest;
  const cz = (z - C.z) / C.rz;
  const cy = (y - C.y) / C.ry;
  const chest = 1 - smoothstep(C.inner, 1, cz * cz + cy * cy);
  // the front rim of the area under the saddle (towards the withers): the last S.rim metres
  const rim = pad * smoothstep(S.z1 - S.rim - S.rimEdge, S.z1 - S.rim + S.rimEdge, z);
  const girthFoam = girth * (1 - smoothstep(top + G.foamLow[0], top + G.foamLow[1], y));
  const fade = smoothstep(top + SWEAT.legFade[0], top + SWEAT.legFade[1], y);
  return {
    mask: Math.max(pad, girth, neck, chest) * fade,
    foam: Math.max(girthFoam, neckFoam, rim) * fade,
    // the chest only darkens: the sheen on the convex point of shoulder reads as a white blob
    sheen: Math.max(pad, girth, neck) * fade,
  };
}

/** How much sweat a point carries at full sweat (0..1); 0 on head, legs, hooves, hair and eyes. */
export function sweatMask(rest, mat, face) {
  return sweatParts(rest, mat, face)?.mask ?? 0;
}

/** How much of that is lather (0..1): girth, neck and the front rim of the saddle area. */
export function sweatFoam(rest, mat, face) {
  const parts = sweatParts(rest, mat, face);
  return parts ? Math.min(parts.foam, parts.mask) : 0;
}

/** How much of the sweat shines (0..1): the same as `sweatMask`, without the chest. */
export function sweatSheen(rest, mat, face) {
  return sweatParts(rest, mat, face)?.sheen ?? 0;
}

/** The share of the lather (0..1) on a ground colour (linear rgb): faint on a dark coat. */
export function foamOpacity(ground) {
  return lerp(SWEAT.foamOpacityDark, SWEAT.foamOpacity, lightness(ground));
}

/** The cap of the sweat sheen on a ground colour (linear rgb): full on black, small on every other coat. */
export function sweatGlossCap(ground) {
  return lerp(
    SWEAT.glossCap,
    SWEAT.glossCapCoat,
    smoothstep(SWEAT.glossCapLuma[0], SWEAT.glossCapLuma[1], luminance(ground)),
  );
}

/** GLSL text: `vec3 hzSweatZone(vec3 p, int spot)` is (sweat, lather, sheen); it needs SPOT_GLSL's spot. */
export const SWEAT_GLSL = /* glsl */ `
float hzBand(float v, float lo, float hi, float e){
  return smoothstep(lo - e, lo + e, v) * (1.0 - smoothstep(hi - e, hi + e, v));
}
float hzSweatCap(vec3 ground){
  return mix(${g(SWEAT.glossCap)}, ${g(SWEAT.glossCapCoat)}, smoothstep(${g(SWEAT.glossCapLuma[0])}, ${g(SWEAT.glossCapLuma[1])}, dot(ground, ${LUMA_GLSL})));
}
float hzFoamOpacity(float light){
  return mix(${g(SWEAT.foamOpacityDark)}, ${g(SWEAT.foamOpacity)}, light);
}
float hzCrest(float z){
  return ${g(SWEAT.crest.y0)} + ${g(SWEAT.crest.slope)} * max(z - ${g(SWEAT.crest.z0)}, 0.0);
}
vec3 hzSweatZone(vec3 p, int spot){
  if (spot < 0 || spot > ${SPOT.croup}) return vec3(0.0);
  float top = hzLegTop(p.z);
  float pad = hzBand(p.z, ${g(SWEAT.saddle.z0)}, ${g(SWEAT.saddle.z1)}, ${g(SWEAT.saddle.edge)}) * smoothstep(${g(SWEAT.saddle.y0)}, ${g(SWEAT.saddle.y1)}, p.y);
  float girth = hzBand(p.z, ${g(SWEAT.girth.z0)}, ${g(SWEAT.girth.z1)}, ${g(SWEAT.girth.edge)}) * smoothstep(top + ${g(SWEAT.girth.low[0])}, top + ${g(SWEAT.girth.low[1])}, p.y) * (1.0 - smoothstep(${g(SWEAT.girth.high[0])}, ${g(SWEAT.girth.high[1])}, p.y));
  float depth = hzCrest(p.z) - p.y;
  float neckZ = hzBand(p.z, ${g(SWEAT.neck.z0)}, ${g(SWEAT.neck.z1)}, ${g(SWEAT.neck.edge)}) * smoothstep(${g(SWEAT.neck.x0)}, ${g(SWEAT.neck.x1)}, abs(p.x));
  float neck = neckZ * (1.0 - smoothstep(${g(SWEAT.neck.depth[0])}, ${g(SWEAT.neck.depth[1])}, depth));
  float neckFoam = neckZ * hzBand(depth, ${g(SWEAT.neck.foamDepth[0])}, ${g(SWEAT.neck.foamDepth[1])}, ${g(SWEAT.neck.foamEdge)});
  float cz = (p.z - ${g(SWEAT.chest.z)}) / ${g(SWEAT.chest.rz)};
  float cy = (p.y - ${g(SWEAT.chest.y)}) / ${g(SWEAT.chest.ry)};
  float chest = 1.0 - smoothstep(${g(SWEAT.chest.inner)}, 1.0, cz * cz + cy * cy);
  float rim = pad * smoothstep(${g(SWEAT.saddle.z1 - SWEAT.saddle.rim - SWEAT.saddle.rimEdge)}, ${g(SWEAT.saddle.z1 - SWEAT.saddle.rim + SWEAT.saddle.rimEdge)}, p.z);
  float girthFoam = girth * (1.0 - smoothstep(top + ${g(SWEAT.girth.foamLow[0])}, top + ${g(SWEAT.girth.foamLow[1])}, p.y));
  float fade = smoothstep(top + ${g(SWEAT.legFade[0])}, top + ${g(SWEAT.legFade[1])}, p.y);
  float mask = max(max(pad, girth), max(neck, chest)) * fade;
  return vec3(mask, min(max(max(girthFoam, neckFoam), rim) * fade, mask), max(max(pad, girth), neck) * fade);
}
`;

// ---------------------------------------------------------------------------------------------
// Wet fur: darker, the hue stays (rough surfaces get darker when wet), strands clump together, a wet
// shine; everything is linear in the wetness

export const WET = Object.freeze({
  // the colour is scaled by one factor (the hue stays): dark coats keep more, light coats get darker
  scale: Object.freeze([0.5, 0.33]),
  scaleLuma: Object.freeze([0.1, 0.6]),
  gloss: 0.9,
  clump: 0.25,
  // the shine: roughness of a fully glossy surface; a sharp and a broad highlight of the lights. Wet
  // fur keeps the broad one small (a wet grey must not look like polished metal: the darkening and
  // small sharp glints carry the look); the happy shine gets a stronger, broader one on light coats
  // (their ground is bright, so a highlight shows only when it is strong). `faceFront`: factor on
  // the shine at the front of the face, so no stripe forms along the nose bridge and the markings
  // stay as they are.
  roughness: 0.18,
  specPower: 42,
  specGain: 0.45,
  broadPower: 16,
  broadGain: 0.08,
  broadGainShine: 0.5,
  lightGain: 4,
  lightGainShine: 5,
  specCap: 0.4,
  faceFront: 0.25,
});

/** How light a ground colour is for the shine (0 dark .. 1 light), from its luminance. */
export function lightness(ground) {
  return smoothstep(WET.scaleLuma[0], WET.scaleLuma[1], luminance(ground));
}

/** The colour (linear rgb) of a ground colour at wetness 0..1. */
export function wetColor(dry, wet) {
  const factor = lerp(WET.scale[0], WET.scale[1], lightness(dry));
  const soaked = dry.map((v) => Math.max(v, 0) * factor);
  return dry.map((v, i) => lerp(v, soaked[i], clamp(wet, 0, 1)));
}

/** GLSL text: wetColor at wetness 1 (the caller mixes by uWet) and the lightness for the shine. */
export const WET_GLSL = /* glsl */ `
float hzLightness(vec3 ground){
  return smoothstep(${g(WET.scaleLuma[0])}, ${g(WET.scaleLuma[1])}, dot(ground, ${LUMA_GLSL}));
}
vec3 hzSoaked(vec3 dry){
  return max(dry, vec3(0.0)) * mix(${g(WET.scale[0])}, ${g(WET.scale[1])}, hzLightness(dry));
}
`;

// ---------------------------------------------------------------------------------------------
// Shine: it rises, holds and fades on its own (the caller adds the time that has passed)

export const SHINE = Object.freeze({ riseS: 0.4, holdUntilS: 2.5, endS: 5.0 });

// The rise is mostly linear (a pure smoothstep over 0.4 s changes by more than 0.05 in one frame at
// 60 fps): 70 percent linear, 30 percent smoothstep, steepest 2.9 per second.
const rise = (x) => 0.7 * x + 0.3 * smoothstep(0, 1, x);

/** The shine (0..1) `t` seconds after it was started. */
export function shineLevel(t) {
  if (!(t > 0) || t >= SHINE.endS) return 0;
  if (t < SHINE.riseS) return rise(t / SHINE.riseS);
  if (t <= SHINE.holdUntilS) return 1;
  return 1 - smoothstep(0, 1, (t - SHINE.holdUntilS) / (SHINE.endS - SHINE.holdUntilS));
}

/** The time on the rising branch at which the shine has the given level (0..1). */
function riseTime(level) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (rise(mid) < level) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) / 2) * SHINE.riseS;
}

/** A shine that has not been started: `level` 0..1, `active`, and the time since the start. */
export function createShine() {
  return { active: false, t: 0, level: 0 };
}

/** Starts the shine, or starts it again from the level it has now (no jump). */
export function startShine(shine) {
  shine.t = shine.level > 0 ? riseTime(shine.level) : 0;
  shine.active = true;
}

/** Stops the shine at once (no fade). */
export function stopShine(shine) {
  shine.active = false;
  shine.t = 0;
  shine.level = 0;
}

/** Moves the shine on by `dt` seconds. */
export function stepShine(shine, dt) {
  if (!shine.active) return;
  shine.t += Math.max(0, dt);
  if (shine.t >= SHINE.endS) {
    stopShine(shine);
    return;
  }
  shine.level = shineLevel(shine.t);
}

// ---------------------------------------------------------------------------------------------
// What a caller sets: dirt per spot, sweat and wetness

/** A clean look: dirt 0 on every spot, no sweat, dry. */
export function createLook() {
  return { dirt: Object.fromEntries(SPOTS.map((name) => [name, 0])), sweat: 0, wet: 0 };
}

/** A number limited to 0..1; anything that is not a finite number is 0. */
export const unit = (v) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : 0);

/**
 * The look after `setLook(look)`: a field that is there is taken, the others stay as they were. The
 * dirt replaces the whole map (a missing or invalid spot is 0, foreign keys are left out; anything
 * that is not an object means no dirt anywhere). Numbers are limited to 0..1, anything that is not
 * a finite number is 0. Input that is not an object changes nothing. Returns a new object.
 */
export function sanitizeLook(prev, look) {
  const next = { dirt: { ...prev.dirt }, sweat: prev.sweat, wet: prev.wet };
  if (!look || typeof look !== 'object') return next;
  if (look.dirt !== undefined) {
    const dirt = look.dirt && typeof look.dirt === 'object' ? look.dirt : {};
    for (const name of SPOTS) next.dirt[name] = unit(Object.hasOwn(dirt, name) ? dirt[name] : 0);
  }
  if (look.sweat !== undefined) next.sweat = unit(look.sweat);
  if (look.wet !== undefined) next.wet = unit(look.wet);
  return next;
}

// ---------------------------------------------------------------------------------------------
// Gear: blanket and saddle gear

/** Blanket colours (sRGB): royal blue with a gold trim, apart from every coat colour. */
export const BLANKET = Object.freeze({
  body: Object.freeze([0.16, 0.32, 0.68]),
  trim: Object.freeze([0.95, 0.8, 0.35]),
});

/** The blanket colours in linear rgb (the vertex colours of the shell are linear). */
export const BLANKET_LINEAR = Object.freeze({
  body: Object.freeze(linearOf(BLANKET.body)),
  trim: Object.freeze(linearOf(BLANKET.trim)),
});

/**
 * What is drawn: the blanket (on and no saddle gear started: t = 0) and the saddle gear (t > 0 and
 * not a calm horse). A calm horse shows the blanket only. Never both.
 */
export function gearVisibility({ blanket, t, tier }) {
  return { blanket: Boolean(blanket) && t === 0, tack: t > 0 && tier !== 'calm' };
}

/**
 * The part of the saddling (0..1) in which the saddle gear is faded in with the dither: before it
 * nothing is there, after it the gear is complete. The phase is short, so the grid pattern is on
 * screen for little more than a third of the saddling; it is not shorter, because a frame may change
 * at most 1/20 of the gear pixels (60 frames from 0 to 1, the ramp is linear; the pattern has 64
 * levels, so a frame crosses 3 levels at most, 4.7 percent, when the phase is 0.37 long).
 */
export const TACK_FADE = Object.freeze([0.35, 0.72]);

/** How much of the saddle gear is faded in (0..1) at `t` (0 none, 1 complete). */
export function tackFade(t) {
  return clamp((unit(t) - TACK_FADE[0]) / (TACK_FADE[1] - TACK_FADE[0]), 0, 1);
}

// A pixel of the faded-in saddle gear is drawn when its threshold in an ordered 8 x 8 (Bayer) pattern
// is below the fade: no transparency, no sorting, and at fade 1 every pixel is drawn.

/** Threshold (0..1, in steps of 1/64) of the pixel (x, y) in the 8 x 8 Bayer pattern. */
export function bayer8(x, y) {
  const px = ((x % 8) + 8) % 8;
  const py = ((y % 8) + 8) % 8;
  const c = px ^ py;
  const bit = (v, k) => (v >> k) & 1;
  const index =
    (bit(c, 0) << 5) |
    (bit(py, 0) << 4) |
    (bit(c, 1) << 3) |
    (bit(py, 1) << 2) |
    (bit(c, 2) << 1) |
    bit(py, 2);
  return (index + 0.5) / 64;
}

/** GLSL text of bayer8: `float hzBayer(vec2 fragCoord)`. */
export const BAYER_GLSL = /* glsl */ `
float hzBayer(vec2 fc){
  ivec2 q = ivec2(mod(floor(fc), 8.0));
  int c = q.x ^ q.y;
  int index = ((c & 1) << 5) | ((q.y & 1) << 4) | (((c >> 1) & 1) << 3) | (((q.y >> 1) & 1) << 2) | (((c >> 2) & 1) << 1) | ((q.y >> 2) & 1);
  return (float(index) + 0.5) / 64.0;
}
`;
