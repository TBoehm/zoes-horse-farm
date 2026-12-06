// Costs of the horse model as plain numbers (STA-005), measured on the real geometries: STA-012
// computes the memory estimate and the limits of the stable from them. Pure: no three.js, no state.
// The tests compare the table with the real geometries; when the geometry changes, the test fails
// and the numbers here are corrected.
//
//   HORSE_GEOMETRY[size][part][detail] = { vertices, triangles, bytes }   (sizes 'horse', 'pony';
//                                         bytes = all attribute
//                                         buffers + index)
//   horseTriangles({ size, tier, detail, tack })   triangles of one horse (without the rider)
//   horseDrawCalls({ tier, tack })                 draw calls of one horse
//   horseGeometryBytes(horses)                     GPU bytes of a group of horses, shared geometry
//                                                  counted once
//
// Defaults: size 'horse', tier 'full', detail 'low', tack false; an unknown size counts as 'horse'.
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
      low: { vertices: 650, triangles: 1228, bytes: 46368 },
      medium: { vertices: 1728, triangles: 3364, bytes: 123864 },
      high: { vertices: 3678, triangles: 7240, bytes: 264120 },
    },
    // the low body baked in the calm pose: no skin attributes
    calmBody: {
      low: { vertices: 1681, triangles: 3202, bytes: 126796 },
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
      low: { vertices: 650, triangles: 1228, bytes: 46368 },
      medium: { vertices: 1728, triangles: 3364, bytes: 123864 },
      high: { vertices: 3678, triangles: 7240, bytes: 264120 },
    },
    calmBody: {
      low: { vertices: 1681, triangles: 3202, bytes: 126796 },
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

/** The geometries a horse draws: [{ part, detail }]. A calm horse draws only its baked body. */
export function horseParts({ tier = 'full', detail = 'low', tack = false } = {}) {
  if (isCalm(tier)) return [{ part: 'calmBody', detail: 'low' }];
  const d = detailOf(detail);
  return tack
    ? [
        { part: 'body', detail: d },
        { part: 'tack', detail: d },
      ]
    : [{ part: 'body', detail: d }];
}

export function horseTriangles({
  size = 'horse',
  tier = 'full',
  detail = 'low',
  tack = false,
} = {}) {
  const table = HORSE_GEOMETRY[sizeOf(size)];
  let triangles = 0;
  for (const p of horseParts({ tier, detail, tack }))
    triangles += table[p.part][p.detail].triangles;
  if (tack && !isCalm(tier)) triangles += HORSE_EXTRAS.reins.triangles;
  return triangles;
}

/** Body, plus saddle gear and reins when a full horse has tack. */
export function horseDrawCalls({ tier = 'full', tack = false } = {}) {
  return !isCalm(tier) && tack ? 3 : 1;
}

export function horseGeometryBytes(horses = []) {
  const seen = new Set();
  let bytes = 0;
  for (const { size = 'horse', tier = 'full', detail = 'low', tack = false } of horses) {
    const s = sizeOf(size);
    for (const p of horseParts({ tier, detail, tack })) {
      const id = `${s}/${p.part}/${p.detail}`;
      if (seen.has(id)) continue;
      seen.add(id);
      bytes += HORSE_GEOMETRY[s][p.part][p.detail].bytes;
    }
    if (!isCalm(tier)) {
      bytes += HORSE_EXTRAS.boneTextureBytes;
      if (tack) bytes += HORSE_EXTRAS.reins.bytes;
    }
  }
  return bytes;
}
