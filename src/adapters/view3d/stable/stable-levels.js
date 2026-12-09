// The rules of the levels of the stable in one table (STA-025b). Pure: no three.js, no DOM, no
// state. layout.js, decor-plan.js and stable-scene.js read their level rules from here; the
// triangle limits per level are in stable-budget.js.
//
//   STABLE_LEVELS[level]   { priorities, wallStep, ridges, tiled, halters, bucketSides,
//                          extinguisherLever, dust }
//     priorities          the priorities of decor-plan.js that the level draws ('A' on every level)
//     wallStep            metres per cell of the baked light on the plaster and brick walls
//     ridges              rows of hills in the view outside (1 or 2)
//     tiled               the wash bay has tiles and a rubber floor (else plaster and paving)
//     halters             halters on a rack; bucketSides: sides of a bucket
//     extinguisherLever   the extinguisher has a lever
//     dust                the motes of dust in the light of the entrance are shown
//   levelRules(level)      the row of a level (low for an unknown level)

export const STABLE_LEVELS = Object.freeze({
  low: Object.freeze({
    priorities: Object.freeze(['A']),
    wallStep: 2.4,
    ridges: 1,
    tiled: false,
    halters: 2,
    bucketSides: 8,
    extinguisherLever: false,
    dust: false,
  }),
  medium: Object.freeze({
    priorities: Object.freeze(['A', 'B']),
    wallStep: 1.2,
    ridges: 2,
    tiled: true,
    halters: 3,
    bucketSides: 12,
    extinguisherLever: true,
    dust: false,
  }),
  high: Object.freeze({
    priorities: Object.freeze(['A', 'B', 'C']),
    wallStep: 1.2,
    ridges: 2,
    tiled: true,
    halters: 3,
    bucketSides: 12,
    extinguisherLever: true,
    dust: true,
  }),
});

export const levelRules = (level) => STABLE_LEVELS[level] ?? STABLE_LEVELS.low;
