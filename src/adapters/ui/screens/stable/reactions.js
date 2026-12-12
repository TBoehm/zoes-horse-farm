// Reactions of the horse to a care action (stable concept R15, R17, R20, R34): pure mapping from
// the reaction id of the care rules (domain/stable/care.js), plus `content` (the satisfied
// reaction after a need is cared for, R17), to movement, sound, effect and a short friendly text.
// `emote` is one of the seven movements of the care hook or `null` (no movement); `sfxAtS` (only
// `content`) gives the start time of each sound in seconds after the reaction starts.

const dust = (extra = {}) => ({
  emote: null,
  sfx: ['brush', 'dirtFall'],
  burst: 'dust',
  ...extra,
});
const snort = (sfx = ['snort']) => ({ emote: 'snort', sfx, burst: null });
const silent = { emote: null, sfx: [], burst: null };

const REACTIONS = {
  // petting: the horse nudges, snorts (a sign of well-being) and the bubble says it feels nice
  enjoysPet: { emote: 'nudge', sfx: ['snort'], burst: null },
  eats: { emote: 'chew', sfx: ['chew'], burst: null },
  drinks: { emote: 'drink', sfx: ['water'], burst: null },
  full: { emote: 'full', sfx: ['snort'], burst: null },
  notThirsty: { emote: 'full', sfx: [], burst: null },
  dirtFalls: dust(),
  spotDone: dust(),
  toolDone: dust(),
  // honest feedback on a finished spot (R41): the same brush without dust, which would feign progress
  alreadyClean: { emote: null, sfx: ['brush'], burst: null },
  spotClean: { emote: null, sfx: ['brush'], burst: null },
  toolClean: { emote: null, sfx: ['brush'], burst: null },
  mucked: { emote: null, sfx: ['straw'], burst: 'straw' },
  bedded: { emote: null, sfx: ['straw'], burst: 'straw' },
  boxTidy: snort(),
  needsBedding: snort(),
  needsMucking: snort(),
  blanketOn: snort(),
  blanketOff: snort(),
  walkStart: silent,
  washStart: silent,
  // concentrate feed (R46): the horse eats at the trough by itself (no movement from here), the
  // chewing is heard while it eats; a horse with its portion left only snorts
  concentrate: {
    emote: null,
    sfx: ['chew', 'chew', 'chew', 'chew', 'chew'],
    sfxAtS: [1, 2, 3, 4, 5],
    burst: null,
  },
  alreadyBoosted: { emote: 'full', sfx: ['snort'], burst: null },
  // the satisfied reaction: ears relaxed and shine; the snort and the raised head of the movement
  content: { emote: 'content', sfx: ['snort', 'whinny'], sfxAtS: [0.4, 1.3], burst: null },
};

/**
 * What to show for a reaction: `{ emote, sfx, burst, bubbleKey }` (and `sfxAtS` for `content`), or
 * `null` for an id this version does not know (the caller then only refreshes the picture).
 */
export function reactionView(id) {
  if (typeof id !== 'string' || !Object.hasOwn(REACTIONS, id)) return null;
  const view = REACTIONS[id];
  const copy = { ...view, sfx: [...view.sfx], bubbleKey: `stable.bubble.${id}` };
  if (view.sfxAtS) copy.sfxAtS = [...view.sfxAtS];
  return copy;
}
