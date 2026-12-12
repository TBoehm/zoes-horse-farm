// Limits and costs of the stable (STA-012, rule 9 of the stable concept). Pure: no three.js, no
// state. The horses are counted with the numbers of horse/render-metrics.js; since STA-024 blankets,
// saddles and bridles count with their real numbers from there too. The fixed allowance of STA-012
// (GEAR_ALLOWANCE) stays as the comparison value (`horseLoad(horses, { gear: 'allowance' })`).
//
//   PASTURE_YARD_ALLOWANCE[level]   triangles of the pasture horses from the yard
//   LEAD_LOAD[level]        { triangles, drawCalls }: leader, halter and lead rope of a led run (STA-028)
//   STABLE_LIMITS[level]    { triangles, drawCalls, staticTriangles, outdoorTriangles, pastureMeshTriangles,
//                           pastureTriangles }: the stable and
//                           its eight horses together, the static draw calls, the triangles without
//                           horses (and without the yard), the triangles of the yard
//   GEAR_ALLOWANCE          { blanket, saddle }[detail] = { triangles, drawCalls, bytes } per horse
//   gearAllowance({ detail, focus })     the entry that counts for one horse
//   stableHorses({ level, boxes, focusBox })   [{ box, size, tier, detail, focus }]
//   horseLoad(horses, { gear })   { triangles, drawCalls, bytes } of a group of such horses (the soft
//                           shadow spot under each horse counts with SHADOW_TRIANGLES; it has no
//                           texture and one draw call for all horses, so no bytes and no calls)
//   SHADOW_TRIANGLES        triangles of the shadow spot of one horse
//   STABLE_STATIC_MB        geometry, instance buffers, effect pools and the effect sprite (32 px)
//                           of the stable per level
import { horseDrawCalls, horseGeometryBytes, horseTriangles } from '../horse/render-metrics.js';
import { horseTier, pastureTier } from './stable-lod.js';

const freeze = (value) => {
  for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
  return Object.freeze(value);
};

/**
 * Triangles that the horses on the pasture may use in the picture from the yard (STA-033a, the camera
 * outdoors): `pastureTriangles` minus the peak of the led round without them (stable, yard, pasture,
 * the led horse with a blanket, leader, rope). The horses that the camera sees are drawn the nearest
 * first as long as they fit (pasture-horses.js `cull`); the pasture view has all eight.
 */
export const PASTURE_YARD_ALLOWANCE = freeze({ low: 26900, medium: 20800, high: 94000 });

export const STABLE_LIMITS = freeze({
  // the limits of the whole plan STA-025a + STA-025b (textures, then furnishing and light)
  // STA-033a (decision of the user 2026-12-12): `triangles` of low and medium raised for the pasture mesh
  // (STA-028 and the pasture are in the picture of the led run); the picture with horses on the pasture
  // has `pastureTriangles` instead (below), also from the yard
  // `outdoorTriangles`: the yard in front of the entrance, one mesh of its own (STA-028)
  // `pastureMeshTriangles`: the pasture behind the stable, one mesh of its own (STA-033a, doors included)
  // `pastureTriangles`: the whole picture when the 8 horses are on the pasture (the stable, the yard, the
  //   pasture and its horses of `pastureTier`, every one of them full, none calm); its own limit because
  //   the horses of the pasture are drawn better than the calm ones in the boxes (`triangles` is for
  //   the stable with its horses in the boxes)
  low: {
    triangles: 43500,
    drawCalls: 22,
    staticTriangles: 8000,
    outdoorTriangles: 3000,
    pastureMeshTriangles: 1500,
    pastureTriangles: 43000,
  },
  medium: {
    triangles: 52300,
    drawCalls: 26,
    staticTriangles: 9500,
    outdoorTriangles: 4500,
    pastureMeshTriangles: 1600,
    pastureTriangles: 46300,
  },
  high: {
    triangles: 110500,
    drawCalls: 30,
    staticTriangles: 9500,
    outdoorTriangles: 7000,
    pastureMeshTriangles: 1800,
    pastureTriangles: 138000,
  },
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
    medium: { triangles: 3600, drawCalls: 2, bytes: 135168 },
    high: { triangles: 7500, drawCalls: 2, bytes: 286720 },
  },
});

/** Triangles of the soft shadow spot under each horse (stable-horses.js: a fan of 16). */
export const SHADOW_TRIANGLES = 16;

/**
 * What a led run adds to the picture (STA-028): the leader (the rider model on foot: 1336, 1336 (the
 * medium level draws the low figure) and 7400 triangles per level), the halter (at most 300, 600 and 1000) and the lead rope (200), in 3 draw
 * calls (one each). They are not part of the static stable: they show only while a horse is led.
 */
export const LEAD_LOAD = freeze({
  low: { triangles: 1336 + 300 + 200, drawCalls: 3 },
  medium: { triangles: 1336 + 600 + 200, drawCalls: 3 },
  high: { triangles: 7400 + 1000 + 200, drawCalls: 3 },
});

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
 * The horses on the pasture as they are shown (STA-033a): `boxes` is [{ box, size }] of the horses that are
 * out, the nearest to the camera first (the rank decides the tier, see pastureTier). They are never calm
 * and never in focus (no saddle).
 */
export function pastureHorses({ level, boxes }) {
  return boxes.map(({ box, size }, rank) => {
    const { tier, detail } = pastureTier({ level, rank });
    return { box, size, tier, detail, focus: false };
  });
}

/**
 * Cost of a group of horses (the stable's own part is not in it): triangles and draw calls of each
 * horse plus its gear, and the geometry bytes. Horses of one size and detail share their geometry,
 * so it counts once per size (a pony has a geometry set of its own, with the numbers of the horse).
 *
 * `gear` 'real' (default, STA-024): every horse counts with its blanket and the focus horse (the
 * only one that can be saddled, rule 28) with its saddle gear instead, both from render-metrics.js;
 * the blanket geometry counts once per size and level like the body. `gear` 'allowance': the fixed
 * allowance per horse of STA-012 (GEAR_ALLOWANCE), the comparison value.
 */
export function horseLoad(horses, { gear = 'real' } = {}) {
  const real = gear !== 'allowance';
  let triangles = 0;
  let drawCalls = 0;
  let bytes = 0;
  const bySize = new Map();
  for (const horse of horses) {
    let counted;
    if (real) {
      // every horse can be led once and then keeps its halter mesh (STA-028)
      counted = { ...horse, tack: horse.focus === true, blanket: true, halter: true };
      triangles += horseTriangles(counted) + SHADOW_TRIANGLES;
      drawCalls += horseDrawCalls(counted);
    } else {
      const allowance = gearAllowance(horse);
      counted = { ...horse, tack: false };
      triangles += horseTriangles(counted) + allowance.triangles + SHADOW_TRIANGLES;
      drawCalls += horseDrawCalls(counted) + allowance.drawCalls;
      bytes += allowance.bytes;
    }
    const size = horse.size ?? 'horse';
    if (!bySize.has(size)) bySize.set(size, []);
    bySize.get(size).push(counted);
  }
  for (const group of bySize.values()) bytes += horseGeometryBytes(group);
  return { triangles, drawCalls, bytes };
}
