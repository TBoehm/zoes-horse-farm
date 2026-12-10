// Grooming data (stable concept R19, R22): tools, body spots and which tool works on which spot.
// Pure data and the progress functions (spot/tool done, open spots, suggested tool, spot dirt).
// Lists are frozen, copy to build state. Progress = { tool: { spot: strokes } }; `null` means the
// horse is clean.
import { TUNING } from '../sim/tuning.js';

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

const isPair = (tool, spot) => TOOLS.includes(tool) && TOOL_SPOTS[tool].includes(spot);

// Tolerant read: missing or invalid entries count as 0 strokes.
const strokesAt = (grooming, tool, spot) => {
  const value = grooming?.[tool]?.[spot];
  return Number.isFinite(value) && value > 0 ? value : 0;
};

/**
 * Is the spot done for this tool? Always false for a pair outside TOOL_SPOTS; true when clean.
 * @param {object|null} grooming progress, `null` = clean
 */
export function spotDone(grooming, tool, spot, strokesPerSpot = TUNING.stable.strokesPerSpot) {
  if (!isPair(tool, spot)) return false;
  return grooming === null || strokesAt(grooming, tool, spot) >= strokesPerSpot;
}

/** Are all spots of the tool done? False for an unknown tool; true when clean. */
export function toolDone(grooming, tool, strokesPerSpot = TUNING.stable.strokesPerSpot) {
  if (!TOOLS.includes(tool)) return false;
  return TOOL_SPOTS[tool].every((spot) => spotDone(grooming, tool, spot, strokesPerSpot));
}

/**
 * The spots of the tool that are not done yet, in the order of TOOL_SPOTS; empty when the tool is
 * done, when clean (`null`) and for an unknown tool.
 */
export function openSpots(grooming, tool, strokesPerSpot = TUNING.stable.strokesPerSpot) {
  if (!TOOLS.includes(tool)) return [];
  return TOOL_SPOTS[tool].filter((spot) => !spotDone(grooming, tool, spot, strokesPerSpot));
}

/** First tool in `TOOLS` order that is not done yet; `null` when clean or all pairs are done. */
export function suggestedTool(grooming, strokesPerSpot = TUNING.stable.strokesPerSpot) {
  if (grooming === null) return null;
  return TOOLS.find((tool) => !toolDone(grooming, tool, strokesPerSpot)) ?? null;
}

/** Dirt of a spot, 1 (untouched) .. 0 (all its tools done). 0 when clean or for an unknown spot. */
export function spotDirt(grooming, spot, strokesPerSpot = TUNING.stable.strokesPerSpot) {
  const tools = TOOLS.filter((tool) => TOOL_SPOTS[tool].includes(spot));
  if (grooming === null || tools.length === 0) return 0;
  const done = tools.reduce(
    (sum, tool) => sum + Math.min(strokesAt(grooming, tool, spot), strokesPerSpot),
    0,
  );
  return 1 - done / (strokesPerSpot * tools.length);
}
