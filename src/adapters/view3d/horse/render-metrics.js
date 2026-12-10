// Costs of the horse model as plain numbers (STA-005), measured on the real geometries: STA-012
// computes the memory estimate and the limits of the stable from them. Pure: no three.js, no state.
// The tests compare the table with the real geometries; when the geometry changes, the test fails
// and the numbers here are corrected.
//
//   HORSE_GEOMETRY[size][part][detail] = { vertices, triangles, bytes }
//                                         (sizes 'horse', 'pony'; bytes = all attribute buffers + index)
//   horseTriangles({ size, tier, detail, tack, blanket })  triangles of one horse (without the rider)
//   horseDrawCalls({ tier, tack, blanket })        draw calls of one horse
//   gearMetrics({ size, detail, tier })            { blanket, saddle } = { triangles, drawCalls, bytes } of
//                                                  the blanket and of the saddle gear (tack + reins)
//   horseGeometryBytes(horses)                     GPU bytes of a group of horses, shared geometry
//                                                  counted once; `halter: true` adds the halter mesh of
//                                                  that horse (STA-028, not shared, not in the triangles
//                                                  or draw calls: they are in LEAD_LOAD)
//
// Defaults: size 'horse', tier 'full', detail 'low', tack false, blanket false; an unknown size counts
// as 'horse'. The blanket (STA-010) is only counted without tack: a saddled horse has taken it off.
// The rider and the soft shadow patch of the stable horses (STA-013) are not part of it.

const freeze = (value) => {
  for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
  return Object.freeze(value);
};

export const HORSE_GEOMETRY = freeze({
  horse: {
    body: {
      low: { vertices: 1681, triangles: 3202, bytes: 167140 },
      medium: { vertices: 4310, triangles: 8330, bytes: 429260 },
      high: { vertices: 8851, triangles: 17316, bytes: 882784 },
    },
    tack: {
      low: { vertices: 650, triangles: 1228, bytes: 48968 },
      medium: { vertices: 1728, triangles: 3364, bytes: 130776 },
      high: { vertices: 3678, triangles: 7240, bytes: 278832 },
    },
    // the low body baked in the calm pose: no skin attributes
    calmBody: {
      low: { vertices: 1681, triangles: 3202, bytes: 126796 },
    },
    // the blanket (STA-010): skinned in the full and blend tier, baked low in the calm tier
    blanket: {
      low: { vertices: 364, triangles: 728, bytes: 26208 },
      medium: { vertices: 660, triangles: 1320, bytes: 47520 },
      high: { vertices: 1472, triangles: 2944, bytes: 105984 },
    },
    calmBlanket: {
      low: { vertices: 364, triangles: 728, bytes: 17472 },
    },
    // the halter (STA-028): its own mesh per horse, made on the first lead and kept; not in horseParts
    halter: {
      low: { vertices: 140, triangles: 252, bytes: 10472 },
      medium: { vertices: 255, triangles: 472, bytes: 19152 },
      high: { vertices: 477, triangles: 904, bytes: 35952 },
    },
  },
  // the pony is built from the same tables (profile.js): the same counts as the horse
  pony: {
    body: {
      low: { vertices: 1681, triangles: 3202, bytes: 167140 },
      medium: { vertices: 4310, triangles: 8330, bytes: 429260 },
      high: { vertices: 8851, triangles: 17316, bytes: 882784 },
    },
    tack: {
      low: { vertices: 650, triangles: 1228, bytes: 48968 },
      medium: { vertices: 1728, triangles: 3364, bytes: 130776 },
      high: { vertices: 3678, triangles: 7240, bytes: 278832 },
    },
    calmBody: {
      low: { vertices: 1681, triangles: 3202, bytes: 126796 },
    },
    blanket: {
      low: { vertices: 364, triangles: 728, bytes: 26208 },
      medium: { vertices: 660, triangles: 1320, bytes: 47520 },
      high: { vertices: 1472, triangles: 2944, bytes: 105984 },
    },
    calmBlanket: {
      low: { vertices: 364, triangles: 728, bytes: 17472 },
    },
    // the halter (STA-028): its own mesh per horse, made on the first lead and kept; not in horseParts
    halter: {
      low: { vertices: 140, triangles: 252, bytes: 10472 },
      medium: { vertices: 255, triangles: 472, bytes: 19152 },
      high: { vertices: 477, triangles: 904, bytes: 35952 },
    },
  },
});

export const HORSE_EXTRAS = freeze({
  reins: { vertices: 88, triangles: 160, bytes: 4128 },
  boneTextureBytes: 4096,
});

const DETAILS = ['low', 'medium', 'high'];

const sizeOf = (size) => (HORSE_GEOMETRY[size] ? size : 'horse');
const detailOf = (detail) => (DETAILS.includes(detail) ? detail : 'low');
const isCalm = (tier) => tier === 'calm';

/**
 * The geometries a horse draws: [{ part, detail }]. A calm horse draws only its baked body (and the
 * baked blanket). The blanket is only there without tack.
 */
export function horseParts({ tier = 'full', detail = 'low', tack = false, blanket = false } = {}) {
  const withBlanket = blanket && !tack;
  if (isCalm(tier)) {
    return [
      { part: 'calmBody', detail: 'low' },
      ...(withBlanket ? [{ part: 'calmBlanket', detail: 'low' }] : []),
    ];
  }
  const d = detailOf(detail);
  const parts = [{ part: 'body', detail: d }];
  if (tack) parts.push({ part: 'tack', detail: d });
  else if (withBlanket) parts.push({ part: 'blanket', detail: d });
  return parts;
}

export function horseTriangles({
  size = 'horse',
  tier = 'full',
  detail = 'low',
  tack = false,
  blanket = false,
} = {}) {
  const table = HORSE_GEOMETRY[sizeOf(size)];
  let triangles = 0;
  for (const p of horseParts({ tier, detail, tack, blanket }))
    triangles += table[p.part][p.detail].triangles;
  if (tack && !isCalm(tier)) triangles += HORSE_EXTRAS.reins.triangles;
  return triangles;
}

/** Body, plus saddle gear and reins (a full horse with tack) or the blanket (without tack). */
export function horseDrawCalls({ tier = 'full', tack = false, blanket = false } = {}) {
  if (!isCalm(tier) && tack) return 3;
  return blanket && !tack ? 2 : 1;
}

/**
 * What the care gear adds to a horse: { blanket, saddle } = { triangles, drawCalls, bytes }. The
 * saddle is the tack plus the reins (not in the calm tier); the blanket is the skinned or the baked one.
 */
export function gearMetrics({ size = 'horse', detail = 'low', tier = 'full' } = {}) {
  const table = HORSE_GEOMETRY[sizeOf(size)];
  const d = detailOf(detail);
  if (isCalm(tier)) {
    const row = table.calmBlanket.low;
    return {
      blanket: { triangles: row.triangles, drawCalls: 1, bytes: row.bytes },
      saddle: { triangles: 0, drawCalls: 0, bytes: 0 },
    };
  }
  const blanket = table.blanket[d];
  const tack = table.tack[d];
  return {
    blanket: { triangles: blanket.triangles, drawCalls: 1, bytes: blanket.bytes },
    saddle: {
      triangles: tack.triangles + HORSE_EXTRAS.reins.triangles,
      drawCalls: 2,
      bytes: tack.bytes + HORSE_EXTRAS.reins.bytes,
    },
  };
}

export function horseGeometryBytes(horses = []) {
  const seen = new Set();
  let bytes = 0;
  for (const {
    size = 'horse',
    tier = 'full',
    detail = 'low',
    tack = false,
    blanket = false,
    halter = false,
  } of horses) {
    const s = sizeOf(size);
    for (const p of horseParts({ tier, detail, tack, blanket })) {
      const id = `${s}/${p.part}/${p.detail}`;
      if (seen.has(id)) continue;
      seen.add(id);
      bytes += HORSE_GEOMETRY[s][p.part][p.detail].bytes;
    }
    if (!isCalm(tier)) {
      bytes += HORSE_EXTRAS.boneTextureBytes;
      if (tack) bytes += HORSE_EXTRAS.reins.bytes;
    }
    if (halter) bytes += HORSE_GEOMETRY[s].halter[detailOf(detail)].bytes;
  }
  return bytes;
}
