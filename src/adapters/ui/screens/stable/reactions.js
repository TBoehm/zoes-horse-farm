// Reactions of the horse to a care action (stable concept R15, R20, R34): pure mapping from the
// reaction id of the care rules (domain/stable/care.js) to movement, sound, effect and a short
// friendly text. STA-016a only knows `enjoysPet`; STA-016b adds the others.

const REACTIONS = {
  // petting: the horse nudges, snorts (a sign of well-being) and the bubble says it feels nice
  enjoysPet: { emote: 'nudge', sfx: ['snort'], burst: null, bubbleKey: 'stable.bubble.enjoysPet' },
};

/**
 * What to show for a reaction: `{ emote, sfx, burst, bubbleKey }`, or `null` for an id this
 * version does not know (the caller then only refreshes the picture).
 */
export function reactionView(id) {
  if (typeof id !== 'string' || !Object.hasOwn(REACTIONS, id)) return null;
  const view = REACTIONS[id];
  return { ...view, sfx: [...view.sfx] };
}
