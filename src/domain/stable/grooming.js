// Grooming data (stable concept R19, R22): tools, body spots and which tool works on which spot.
// Pure data; the progress functions come with the care logic. Lists are frozen, copy to build state.

const BODY_SPOTS = Object.freeze(['neckShoulder', 'backBelly', 'croup']);
const LEG_SPOTS = Object.freeze(['legFL', 'legFR', 'legHL', 'legHR']);
const HOOF_SPOTS = Object.freeze(['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR']);

/** Grooming tools in the suggested order. */
export const TOOLS = Object.freeze(['curry', 'dandy', 'body', 'sponge', 'comb', 'hoofPick']);

/** The 14 spots of the horse's body that can be groomed. */
export const SPOTS = Object.freeze([
  ...BODY_SPOTS,
  ...LEG_SPOTS,
  'head',
  'mane',
  'tail',
  ...HOOF_SPOTS,
]);

/** Which spots each tool works on (17 tool-spot pairs). */
export const TOOL_SPOTS = Object.freeze({
  curry: BODY_SPOTS,
  dandy: LEG_SPOTS,
  body: BODY_SPOTS,
  sponge: Object.freeze(['head']),
  comb: Object.freeze(['mane', 'tail']),
  hoofPick: HOOF_SPOTS,
});

/** Tools that take the blanket off (they work on the body spots). */
export const BODY_TOOLS = Object.freeze(['curry', 'body']);
