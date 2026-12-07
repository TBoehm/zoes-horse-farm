// What the stable loads per graphics level (STA-025a): the ids and edges of its textures. Pure
// constants; the asset register of assets/ is not shipped, tests/build/asset-files.test.js
// checks that plan and register agree. The only place that decides which texture goes to which level.
//
//   STABLE_ASSET_IDS          every texture id, in plan order
//   stableAssetPlan(level)    frozen [{ id, edge }] of the level; an unknown level counts as 'low'

export const STABLE_ASSET_IDS = Object.freeze([
  'stable-wood',
  'stable-straw',
  'stable-paving',
  'stable-brick',
  'stable-plaster',
  'stable-tiles',
  'stable-rubber',
]);

const entries = (edges) =>
  Object.freeze(edges.map((edge, i) => Object.freeze({ id: STABLE_ASSET_IDS[i], edge })));

const PLANS = Object.freeze({
  low: entries([128, 128, 128, 128]),
  medium: entries([256, 256, 256, 256, 256, 256, 256]),
  high: entries([512, 512, 512, 512, 256, 256, 256]),
});

export function stableAssetPlan(level) {
  return PLANS[level] ?? PLANS.low;
}
