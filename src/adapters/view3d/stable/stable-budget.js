// Limits and costs of the stable (STA-012, rule 9 of the stable concept). Pure: no three.js, no
// state. The horses are counted with the numbers of horse/render-metrics.js; blankets, saddles and
// bridles go in with a fixed allowance per horse (GEAR_ALLOWANCE) until STA-024 has the real ones.
//
//   STABLE_LIMITS[level]    { triangles, drawCalls, staticTriangles }: the stable and its eight
//                           horses together, the static draw calls, the triangles without horses
//   GEAR_ALLOWANCE          { blanket, saddle }[detail] = { triangles, drawCalls, bytes } per horse
//   gearAllowance({ detail, focus })     the entry that counts for one horse
//   stableHorses({ level, boxes, focusBox })   [{ box, size, tier, detail, focus }]
//   horseLoad(horses)       { triangles, drawCalls, bytes } of a group of such horses (the soft
//                           shadow spot under each horse counts with SHADOW_TRIANGLES; it has no
//                           texture and one draw call for all horses, so no bytes and no calls)
//   SHADOW_TRIANGLES        triangles of the shadow spot of one horse
//   STABLE_STATIC_MB        geometry, instance buffers, effect pools and the effect sprite (32 px)
//                           of the stable per level
import { horseDrawCalls, horseGeometryBytes, horseTriangles } from '../horse/render-metrics.js';
import { horseTier } from './stable-lod.js';

const freeze = (value) => {
  for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
  return Object.freeze(value);
};

export const STABLE_LIMITS = freeze({
  // the limits of the whole plan STA-025a + STA-025b (textures, then furnishing and light)
  low: { triangles: 42500, drawCalls: 22, staticTriangles: 8000 },
  medium: { triangles: 51500, drawCalls: 26, staticTriangles: 9500 },
  high: { triangles: 110500, drawCalls: 30, staticTriangles: 9500 },
});

/**
 * Fixed allowance per horse and detail level. A blanket is about 30 percent of the body (it covers
 * back, belly, croup and shoulder); the saddle entry stands for saddle, bridle and reins and is at
 * least what the tack geometry and the reins of render-metrics.js cost. The horse in front of the
 * camera is the only one that can be saddled (rule 28), so only it counts with the saddle entry.
 */
export const GEAR_ALLOWANCE = freeze({
  blanket: {
    low: { triangles: 1000, drawCalls: 1, bytes: 51200 },
    medium: { triangles: 2500, drawCalls: 1, bytes: 131072 },
    high: { triangles: 5200, drawCalls: 1, bytes: 266240 },
  },
  saddle: {
    low: { triangles: 1400, drawCalls: 2, bytes: 53248 },
    medium: { triangles: 3600, drawCalls: 2, bytes: 131072 },
    high: { triangles: 7500, drawCalls: 2, bytes: 278528 },
  },
});

/** Triangles of the soft shadow spot under each horse (stable-horses.js: a fan of 16). */
export const SHADOW_TRIANGLES = 16;

export const STABLE_STATIC_MB = freeze({ low: 1.5, medium: 1.75, high: 2 });

export function gearAllowance({ detail = 'low', focus = false } = {}) {
  const kind = focus ? GEAR_ALLOWANCE.saddle : GEAR_ALLOWANCE.blanket;
  return kind[detail] ?? kind.low;
}

/**
 * The horses of the stable as they are shown: `boxes` is [{ box, size }] of the occupied boxes,
 * `focusBox` the box in front of the camera (null or a free box: none).
 */
export function stableHorses({ level, boxes, focusBox }) {
  return boxes.map(({ box, size }) => {
    const { tier, detail } = horseTier({ level, box, focusBox });
    return { box, size, tier, detail, focus: Number.isInteger(focusBox) && box === focusBox };
  });
}

/**
 * Cost of a group of horses (the stable's own part is not in it): triangles and draw calls of each
 * horse plus its gear allowance, and the geometry bytes. Horses of one size and detail share their
 * geometry, so it counts once per size (a pony has a geometry set of its own, with the numbers of
 * the horse). The gear counts per horse.
 */
export function horseLoad(horses) {
  let triangles = 0;
  let drawCalls = 0;
  let bytes = 0;
  const bySize = new Map();
  for (const horse of horses) {
    const gear = gearAllowance(horse);
    const base = { ...horse, tack: false };
    triangles += horseTriangles(base) + gear.triangles + SHADOW_TRIANGLES;
    drawCalls += horseDrawCalls(base) + gear.drawCalls;
    bytes += gear.bytes;
    const size = horse.size ?? 'horse';
    if (!bySize.has(size)) bySize.set(size, []);
    bySize.get(size).push(base);
  }
  for (const group of bySize.values()) bytes += horseGeometryBytes(group);
  return { triangles, drawCalls, bytes };
}
