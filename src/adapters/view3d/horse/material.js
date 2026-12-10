// Coat material: MeshStandardMaterial (low: MeshLambertMaterial) with injected shader code.
// The colour is computed per pixel from the rest-pose position (aRest: 3D noise for dapples and
// pinto patches, dark lower legs), material weights (aMat: long hair, hoof, eye, inner ear) and
// head coordinates (aFace: s along the head, u lateral, front-ness) for markings and nostrils.
// setAppearance only changes uniforms – no rebuild, no shader recompilation.
//
// Stable additions (STA-010): `uWraps` (the painted leg wraps of the low level, 1 = shown) and
// `uDorsal` (the dorsal stripe of the dun) are part of every program, with values that leave the
// riding horse as it was. The program variant HORSE_CARE (`createCoatMaterial(level, uniforms, {
// care: true })`, program keys `zhf-horse-coat-low-care` / `-std-care`) adds dirt per body spot,
// sweat, wet fur and shine; every path of it is behind `if (value > 0.0)`, so zero values give the
// pixels of the program without it. The saddle gear of a stable horse fades in with a dither
// (`createVertexColorMaterial(level, roughness, { fade })`, keys `zhf-tack-part-low` / `-std`).
import * as THREE from 'three';
import { SPOTS } from '../../../domain/stable/grooming.js';
import {
  BAYER_GLSL,
  DIRT,
  DIRT_GLSL,
  FACE_FADE,
  SPOT,
  SPOT_GLSL,
  SWEAT,
  SWEAT_GLSL,
  WET,
  WET_GLSL,
  glslFloat,
  glslVec3,
} from './care-look.js';
import { DORSAL, MARKING_REGIONS, coatParams, markingIndex, normalizeAppearance } from './coats.js';

export const NOISE = /* glsl */ `
vec3 hz_mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 hz_mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 hz_perm(vec4 x){return hz_mod289(((x*34.0)+1.0)*x);}
vec4 hz_tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float hzNoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=hz_mod289(i);
  vec4 p=hz_perm(hz_perm(hz_perm(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=hz_tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

const R = MARKING_REGIONS;
const f = glslFloat;

// the noise of the hair strands: the coat and the wet clumping of the care look use the same one
const STRAND_NOISE = 'hzNoise(vec3(p.x * 70.0, p.y * 5.0, p.z * 70.0))';

const COAT_FN = /* glsl */ `
uniform vec3 uBase, uDark, uBelly, uHair, uPointColor, uMuzzle, uHoof, uWhite;
uniform float uPoints, uDapple, uPinto, uMarking, uFlare, uBlink, uWraps, uDorsal;
varying vec3 vRest;
varying vec4 vMat;
varying vec3 vFace;
${NOISE}
#ifdef HORSE_CARE
${BAYER_GLSL}
#endif
float hzPinto(vec3 p, float head){
  float n = hzNoise(p * vec3(1.5, 1.25, 1.5) + vec3(3.1, 0.4, 1.7)) * 0.8
          + hzNoise(p * 4.2 + 7.0) * 0.16;
  float bias = (1.0 - smoothstep(0.32, 0.8, p.y)) * 0.95   // white legs
             + smoothstep(1.45, 1.7, p.y) * 0.25 * (1.0 - step(0.5, head)) // across the back
             - head * 1.2;                                // dark head
  return smoothstep(0.1, 0.17, n + bias);
}
vec3 horseCoat(){
  vec3 p = vRest;
  float head = step(0.0, vFace.x);
  float legs = 1.0 - smoothstep(0.4, 0.56, p.y + 0.03 * hzNoise(p * 14.0));
#ifdef HORSE_LOW
  float fine = 0.0;
#else
  float fine = hzNoise(p * 3.0) * 0.6 + hzNoise(p * 11.0) * 0.4;
#endif
  vec3 col = uBase * (1.0 + 0.07 * fine);
  // darker topline, lighter belly/lower flank
  float body = step(0.75, p.y);
  col = mix(col, uDark, smoothstep(1.4, 1.75, p.y) * 0.55 * body * (1.0 - head));
  col = mix(col, uBelly, (1.0 - smoothstep(0.88, 1.12, p.y)) * body * 0.5);
  // dapple grey: light spots in a darker net, fine flecks
  if (uDapple > 0.5) {
    float d = hzNoise(p * 6.5);
    float d2 = hzNoise(p * 13.0 + 3.0);
    float net = smoothstep(0.0, 0.55, abs(d + 0.35 * d2));
    vec3 g = mix(uBase, uDark, (1.0 - net) * 0.5);
    g = mix(g, uBase * 1.04, smoothstep(1.2, 0.95, p.y) * 0.5);
#ifndef HORSE_LOW
    float sp = smoothstep(0.72, 0.85, hzNoise(p * 55.0));
    g = mix(g, uDark * 0.7, sp * 0.5);
#endif
    col = mix(g, uBase, head * 0.35);
  }
  // dark lower legs (bay: black up to carpus/hock)
  col = mix(col, uPointColor, legs * uPoints);
  // dark ear rims on the bay
  col = mix(col, uPointColor, smoothstep(2.18, 2.26, p.y) * uPoints * (1.0 - vMat.x));
  // dun: dark dorsal stripe from the withers to the tail root, never on the head or the hair; broad
  // and soft at the withers, narrowing towards the tail, with a smooth, slowly wandering edge
  if (uDorsal > 0.5) {
    float width = mix(${f(DORSAL.width[0])}, ${f(DORSAL.width[1])}, smoothstep(${f(DORSAL.widthZ[0])}, ${f(DORSAL.widthZ[1])}, p.z));
    float stripe = 1.0 - smoothstep(width * ${f(DORSAL.solid)}, width, abs(p.x) + ${f(DORSAL.wobble)} * hzNoise(vec3(p.z * ${f(DORSAL.wobbleScale)}, 1.7, 3.1)));
    stripe *= smoothstep(${f(DORSAL.y[0])}, ${f(DORSAL.y[1])}, p.y) * smoothstep(${f(DORSAL.zRear[0])}, ${f(DORSAL.zRear[1])}, p.z) * (1.0 - smoothstep(${f(DORSAL.zFront[0])}, ${f(DORSAL.zFront[1])}, p.z));
    stripe *= (1.0 - head) * (1.0 - vMat.x);
    col = mix(col, uPointColor, stripe * ${f(DORSAL.strength)});
  }
  // long hair (mane, forelock, tail) with strands
  float strand = ${STRAND_NOISE};
  col = mix(col, uHair * (1.0 + 0.22 * strand), vMat.x);
  // head: darker muzzle, markings, nostrils, mouth line
  if (head > 0.5) {
    float s = vFace.x, u = vFace.y, fr = vFace.z;
    float muz = smoothstep(0.49, 0.585, s);
    col = mix(col, uMuzzle, muz * 0.75);
    // darker brow
    col *= 1.0 - 0.18 * smoothstep(0.04, 0.0, abs(s - 0.15)) * smoothstep(0.1, 0.6, -fr + 0.5) * step(-0.2, fr);
    float wob = hzNoise(vec3(s * 28.0, u * 28.0, 3.0));
    float mark = 0.0;
    if (uMarking > 0.5 && uMarking < 1.5) {
      float d = length(vec2((s - ${f(R.star.s)}) / ${f(R.star.rs)}, u / ${f(R.star.ru)}));
      mark = (1.0 - smoothstep(0.8, 1.0, d + 0.18 * wob)) * smoothstep(0.35, 0.6, fr);
    } else if (uMarking > 1.5 && uMarking < 2.5) {
      float hw = mix(${f(R.blaze.w0)}, ${f(R.blaze.w1)}, smoothstep(0.3, 0.58, s)) + 0.008 * smoothstep(0.16, 0.08, s);
      float along = smoothstep(${f(R.blaze.s0)}, ${f(R.blaze.s0 + 0.02)}, s) * (1.0 - smoothstep(${f(R.blaze.s1 - 0.01)}, ${f(R.blaze.s1 + 0.01)}, s));
      mark = (1.0 - smoothstep(hw * 0.82, hw, abs(u) + 0.006 * wob)) * along * smoothstep(0.15, 0.35, fr);
    } else if (uMarking > 2.5) {
      float d = length(vec2((s - ${f(R.snip.s)}) / ${f(R.snip.rs)}, u / ${f(R.snip.ru)}));
      mark = (1.0 - smoothstep(0.75, 1.0, d + 0.15 * wob)) * smoothstep(0.2, 0.45, fr);
    }
    vec3 white = mix(uWhite, vec3(0.86, 0.66, 0.62), muz * 0.6);
    col = mix(col, white, mark);
    // nostrils (comma shape) and mouth line
    // the nostrils widen with the breathing (uFlare 0..1)
    float nz = length(vec2((s - 0.566 + (abs(u) - 0.048) * 0.5) / (0.02 + 0.006 * uFlare), (abs(u) - 0.047) / (0.0105 + 0.0045 * uFlare)));
    float nost = (1.0 - smoothstep(0.7, 1.0, nz)) * smoothstep(0.0, 0.25, fr) * (1.0 - smoothstep(0.75, 0.95, fr));
    col = mix(col, vec3(0.03, 0.02, 0.02), nost * 0.92);
    float mouth = smoothstep(0.03, 0.0, abs(fr + 0.4)) * smoothstep(0.54, 0.57, s);
    col = mix(col, col * 0.25, mouth * 0.85);
  }
  // pinto: large white patches (also in the long hair)
  if (uPinto > 0.5) {
    float wp = hzPinto(p, head);
    col = mix(col, uWhite * (1.0 + 0.05 * fine), wp * (1.0 - vMat.y));
  }
#ifdef HORSE_LOW
  // low: leg wraps are painted (no extra geometry): white fleece with a dark top edge on the cannon
  {
    float cannon = smoothstep(0.19, 0.215, p.y) * (1.0 - smoothstep(0.405, 0.43, p.y));
    cannon *= 1.0 - vMat.y;
    float trim = smoothstep(0.375, 0.395, p.y);
    vec3 wrapCol = mix(vec3(0.82, 0.82, 0.8), vec3(0.07, 0.1, 0.26), trim);
#ifdef HORSE_CARE
    // the stable horse fades the wraps in with the same dither as its saddle gear
    float wrapOn = step(hzBayer(gl_FragCoord.xy), uWraps);
#else
    float wrapOn = uWraps;
#endif
    col = mix(col, wrapCol, cannon * step(p.y, 0.45) * wrapOn);
  }
#endif
  // hoof (light horn below a white leg), eye, inner ear
  vec3 hoof = uHoof * (1.0 + 0.25 * hzNoise(vec3(p.x * 90.0, p.y * 6.0, p.z * 90.0)));
  if (uPinto > 0.5) hoof = mix(hoof, vec3(0.55, 0.48, 0.38), hzPinto(p + vec3(0.0, 0.12, 0.0), 0.0));
  col = mix(col, hoof, vMat.y);
  float eyeOpen = vMat.z;
#ifdef HORSE_LOW
  // low: a blink paints the eye with the coat colour (medium and high have real eyelids)
  col = mix(col, uBase * 0.8, vMat.z * uBlink);
  eyeOpen = vMat.z * (1.0 - uBlink);
#endif
  col = mix(col, vec3(0.025, 0.017, 0.012), eyeOpen);
  col = mix(col, col * 0.35 + vec3(0.02), vMat.w);
  return col;
}
`;

// The care look of a stable horse (program variant HORSE_CARE); only these programs contain it.
const CARE_FN = /* glsl */ `
uniform float uDirt[${SPOTS.length}];
uniform float uSweat, uWet, uShine;
float hzGloss = 0.0;
float hzGlossSweat = 0.0;
float hzLight = 0.0;
float hzSweatCapV = 0.0;
float hzShineShare = 0.0;
${SPOT_GLSL}
${DIRT_GLSL}
${SWEAT_GLSL}
${WET_GLSL}
// dirt, sweat, wet fur and shine on top of the coat colour (every path is off at 0)
vec3 horseCare(vec3 col){
  vec3 p = vRest;
  int spot = hzSpot(p, vMat, vFace);
  hzLight = hzLightness(col);
  hzSweatCapV = hzSweatCap(col);
  float gloss = 0.0;
  float glossSweat = 0.0;
  float matte = 1.0;
  if (uWet > 0.0) {
    col = mix(col, hzSoaked(col), uWet);
    // wet strands clump together
    float strand = ${STRAND_NOISE} * 0.5 + 0.5;
    col *= 1.0 - ${f(WET.clump)} * uWet * vMat.x * strand;
    gloss = uWet * ${f(WET.gloss)};
  }
  if (uSweat > 0.0) {
    vec3 zone = hzSweatZone(p, spot);
    float s = uSweat * zone.x;
    if (s > 0.0) {
      col *= 1.0 - ${f(SWEAT.darken)} * s;
      // the lather is one soft band; one low-frequency noise octave only thins it, never cuts it up
      float lather = hzFoamShare(hzNoise(p * ${f(SWEAT.foamScale)} + vec3(2.7, 8.1, 4.3)) * 0.5 + 0.5);
      col = mix(col, ${glslVec3(SWEAT.foam)}, lather * zone.y * hzFoamOpacity(hzLight) * smoothstep(${f(SWEAT.foamRamp[0])}, ${f(SWEAT.foamRamp[1])}, s));
      glossSweat = ${f(SWEAT.gloss)} * uSweat * zone.z;
    }
  }
  if (spot >= 0) {
    // the amount blends over the borders of the three body spots (no hard line to a clean neighbour)
    float a = hzBlendDirt(spot, p.z, uDirt[spot], uDirt[${SPOT.neckShoulder}], uDirt[${SPOT.backBelly}], uDirt[${SPOT.croup}]);
    if (a > 0.0) {
      // one low-frequency noise octave: it wanders the soft upper edge of the mud and thins the dust
      float n01 = hzNoise(p * ${f(DIRT.scale)} + vec3(5.1, 2.3, 9.7)) * 0.5 + 0.5;
      float mud = hzMudAlpha(p.y, spot, a, n01);
      float dust = hzDustAlpha(p.y, spot, a, n01);
      if (spot == ${SPOT.head}) dust *= mix(1.0, ${f(DIRT.faceFront)}, hzFaceStrip(vFace.z, vFace.y));
      col = mix(col, hzDustColor, dust);
      col = mix(col, hzDirtColor, mud);
      matte = hzDirtMatte(mud, dust);
    }
  }
  float lit = 0.0;
  if (uShine > 0.0 || gloss > 0.0 || glossSweat > 0.0) {
    // the eyes and the inner ears take neither the shine nor the wet gloss (the wet roughness
    // would blur the sharp glint of the eye)
    float noEye = clamp(1.0 - vMat.z - vMat.w, 0.0, 1.0);
    float shine = uShine * noEye;
    gloss *= noEye;
    // dirt makes the coat matte; long hair shines less (a sharp hair corner must not flash white);
    // no stripe of shine along the nose bridge: the front of the face gets less
    float keep = matte * mix(1.0, ${f(WET.longHair)}, vMat.x);
    if (spot == ${SPOT.head}) keep *= mix(1.0, ${f(WET.faceFront)}, smoothstep(${f(FACE_FADE[0])}, ${f(FACE_FADE[1])}, vFace.z));
    gloss *= keep;
    shine *= keep;
    glossSweat *= matte;
    // only the happy shine gets the light-coat boost later; wet fur keeps small narrow glints; the
    // sweat sheen is a soft, capped addition
    lit = 1.0 - (1.0 - gloss) * (1.0 - shine);
    // the lobes of the shine fade in with its level (as a share of the total gloss they would jump in
    // the first frames: the share of a small shine on wet fur grows far faster than the shine itself)
    hzShineShare = shine;
    hzGlossSweat = max(glossSweat - lit, 0.0);
  }
  hzGloss = lit + hzGlossSweat;
  return col;
}
`;

function linColor(rgb) {
  return new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
}

/**
 * The shared uniforms of a coat. `care` adds the values of the care look (dirt per spot, sweat,
 * wetness, shine) and starts with the leg wraps switched off, as the stable horse has no saddle gear
 * at first; without it the horse is the riding horse (wraps shown, no care values).
 */
export function createCoatUniforms({ care = false } = {}) {
  const uniforms = {
    uBase: { value: new THREE.Color() },
    uDark: { value: new THREE.Color() },
    uBelly: { value: new THREE.Color() },
    uHair: { value: new THREE.Color() },
    uPointColor: { value: new THREE.Color() },
    uMuzzle: { value: new THREE.Color() },
    uHoof: { value: new THREE.Color() },
    uWhite: { value: new THREE.Color() },
    uPoints: { value: 0 },
    uDapple: { value: 0 },
    uPinto: { value: 0 },
    uMarking: { value: 1 },
    uDorsal: { value: 0 },
    // painted leg wraps of the low level (1 = shown); the stable horse fades them in with its tack
    uWraps: { value: care ? 0 : 1 },
    // animated every frame (nostril flare, blink of the painted eye on low)
    uFlare: { value: 0 },
    uBlink: { value: 0 },
  };
  if (care) {
    uniforms.uDirt = { value: new Float32Array(SPOTS.length) };
    uniforms.uSweat = { value: 0 };
    uniforms.uWet = { value: 0 };
    uniforms.uShine = { value: 0 };
  }
  return uniforms;
}

/** Writes a look ({ dirt: { spot: 0..1 }, sweat, wet }) into the care uniforms. */
export function applyCareLook(uniforms, look) {
  SPOTS.forEach((name, i) => {
    uniforms.uDirt.value[i] = look.dirt[name];
  });
  uniforms.uSweat.value = look.sweat;
  uniforms.uWet.value = look.wet;
}

export function applyAppearance(uniforms, appearance) {
  const a = normalizeAppearance(appearance);
  const p = coatParams(a.coat);
  uniforms.uBase.value.copy(linColor(p.base));
  uniforms.uDark.value.copy(linColor(p.dark));
  uniforms.uBelly.value.copy(linColor(p.belly));
  uniforms.uHair.value.copy(linColor(p.hair));
  uniforms.uPointColor.value.copy(linColor(p.pointColor));
  uniforms.uMuzzle.value.copy(linColor(p.muzzle));
  uniforms.uHoof.value.copy(linColor(p.hoof));
  uniforms.uWhite.value.copy(linColor(p.white));
  uniforms.uPoints.value = p.points;
  uniforms.uDapple.value = p.dapple;
  uniforms.uPinto.value = p.pinto;
  uniforms.uDorsal.value = p.dorsal;
  uniforms.uMarking.value = markingIndex(a.marking);
  return a;
}

/**
 * Coat material for a quality level; uniforms are shared (changing appearance = setting values).
 * `care` makes the program variant with dirt, sweat, wet fur and shine (the uniforms must come from
 * `createCoatUniforms({ care: true })`).
 */
export function createCoatMaterial(level, uniforms, { care = false } = {}) {
  const low = level === 'low';
  const mat = low
    ? new THREE.MeshLambertMaterial({ color: 0xffffff })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0 });
  const defines = {};
  if (low) defines.HORSE_LOW = '';
  if (care) defines.HORSE_CARE = '';
  if (low || care) mat.defines = defines;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 aRest;
attribute vec4 aMat;
attribute vec3 aFace;
varying vec3 vRest;
varying vec4 vMat;
varying vec3 vFace;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vRest = aRest; vMat = aMat; vFace = aFace;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COAT_FN}${care ? CARE_FN : ''}`)
      .replace(
        '#include <color_fragment>',
        care
          ? '#include <color_fragment>\n  diffuseColor.rgb *= horseCare(horseCoat());'
          : '#include <color_fragment>\n  diffuseColor.rgb *= horseCoat();',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.72, vMat.x);
  roughnessFactor = mix(roughnessFactor, 0.45, vMat.y);
  roughnessFactor = mix(roughnessFactor, 0.12, vMat.z);${
    care
      ? `\n  if (hzGloss > 0.0) roughnessFactor = mix(roughnessFactor, ${f(WET.roughness)}, hzGloss);`
      : ''
  }`,
      );
    if (care) {
      // the shine of wet fur, sweat and the happy reaction: a Blinn-Phong highlight of the directional
      // lights, added as light that the surface gives off (the low level has no specular term)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  if (hzGloss > 0.0) {
    vec3 hzSpec = vec3(0.0);
    vec3 hzSpecNarrow = vec3(0.0);
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      vec3 hzL = directionalLights[i].direction;
      vec3 hzH = normalize(hzL + geometryViewDir);
      float hzNH = saturate(dot(geometryNormal, hzH));
      float hzNarrow = pow(hzNH, ${f(WET.specPower)});
      float hzLobe = hzNarrow * mix(${f(WET.specGain)}, ${f(WET.specGainShine)}, hzShineShare) + pow(hzNH, ${f(WET.broadPower)}) * mix(${f(WET.broadGain)}, ${f(WET.broadGainShine)}, hzShineShare) * hzLight;
      float hzLambert = saturate(dot(geometryNormal, hzL));
      hzSpec += directionalLights[i].color * hzLobe * hzLambert;
      hzSpecNarrow += directionalLights[i].color * hzNarrow * hzLambert;
    }
    float hzLit = hzGloss - hzGlossSweat;
    // a soft cap keeps the shine from clipping to white (a wet grey must not look like chrome, and
    // the knob of the shoulder must not glow): x -> cap (1 - exp(-x / cap)). The share of the gloss
    // (hzLit) comes after the cap, so the light is linear in the wetness and in the shine level: a
    // cap after it would saturate the strong highlights at a low level, and the first frames of the
    // shine would jump
    vec3 hzShineAdd = hzSpec * (1.0 + mix(${f(WET.lightGain)}, ${f(WET.lightGainShine)}, hzShineShare) * hzLight);
    hzShineAdd = ${f(WET.specCap)} * (vec3(1.0) - exp(-hzShineAdd / ${f(WET.specCap)})) * hzLit;
    totalEmissiveRadiance += hzShineAdd + min(hzSpecNarrow * ${f(SWEAT.specGain)} * hzGlossSweat, vec3(hzSweatCapV));
  }
#endif`,
      );
    }
  };
  mat.customProgramCacheKey = () => `zhf-horse-coat-${low ? 'low' : 'std'}${care ? '-care' : ''}`;
  return mat;
}

/**
 * Vertex-colour material (tack, rider, blanket, halter). `fade` ({ uFade, uBridle }: { value }) fades
 * the mesh in with an ordered 8 x 8 dither (pixels are thrown away, no transparency, so no sorting):
 * at 1 it draws exactly like the material without it. The vertex attribute `part` of the saddle gear
 * picks the value of a pixel: 0 (saddle, girth, wraps, halter) fades with uFade, 1 (bridle) with
 * uBridle, so the stable can show the saddle without the bridle (STA-028). One program for both.
 */
export function createVertexColorMaterial(level, roughness = 0.6, { fade = null } = {}) {
  const mat =
    level === 'low'
      ? new THREE.MeshLambertMaterial({ vertexColors: true })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 });
  if (fade) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uFade = fade.uFade;
      shader.uniforms.uBridle = fade.uBridle;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float part;\nvarying float vPart;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPart = part;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uFade;\nuniform float uBridle;\nvarying float vPart;\n${BAYER_GLSL}`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
  float hzGear = vPart > 0.5 ? uBridle : uFade;
  if (hzGear < 1.0 && hzBayer(gl_FragCoord.xy) >= hzGear) discard;`,
        );
    };
    mat.customProgramCacheKey = () => `zhf-tack-part-${level === 'low' ? 'low' : 'std'}`;
  }
  return mat;
}
