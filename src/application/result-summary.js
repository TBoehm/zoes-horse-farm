// Display model of the results screen (rules 32, 33, 36): penalty points per fault kind, badges
// and whether a next course is offered. Texts stay in the UI (keys only).
import { KNOCKDOWN_FAULTS, REFUSAL_FAULTS } from '../domain/course/scoring.js';
import { describeBadge } from './badge-overview.js';
import { BOX_COUNT } from '../domain/stable/boxes.js';
import { nextCourse } from './course-catalog.js';
import { horseView, selectedHorse } from './stable-service.js';

// The horse of the ride as data; a missing, invalid or free box gives the selected horse.
function horseOfRide(store, horseBox) {
  const view = horseView(store, horseBox) ?? selectedHorse(store);
  return { box: view.box, name: view.name, nameKey: view.nameKey };
}

// Boxes 2-8, whole numbers, unique, ascending; anything else is dropped.
function cleanBoxes(boxes) {
  if (!Array.isArray(boxes)) return [];
  const valid = boxes.filter((box) => Number.isInteger(box) && box >= 2 && box <= BOX_COUNT);
  return [...new Set(valid)].sort((a, b) => a - b);
}

/**
 * @param {object} store store port
 * @param {{ courseId: number, result: object, isNewBest: boolean, unlockedCourse: number|null,
 *   awarded?: string[], horseBox?: number, boosted?: boolean, newHorses?: number[] }} finished the
 *   `finished` command params of the ride session
 */
export function summarizeResult(
  store,
  { courseId, result, isNewBest, unlockedCourse, awarded, horseBox, boosted, newHorses },
) {
  const f = result.faults;
  return {
    courseId,
    stars: result.stars,
    timeCs: result.timeCs,
    isNewBest: Boolean(isNewBest),
    unlockedCourse: unlockedCourse ?? null,
    rows: {
      knockdowns: {
        count: f.knockdowns,
        points: f.knockdowns * KNOCKDOWN_FAULTS,
        each: KNOCKDOWN_FAULTS,
      },
      refusals: { count: f.refusals, points: f.refusals * REFUSAL_FAULTS, each: REFUSAL_FAULTS },
      timeFaults: f.timeFaults,
      total: f.total,
    },
    badges: (awarded ?? [])
      .map(describeBadge)
      .filter(Boolean)
      .map(({ id, nameKey }) => ({ id, nameKey })),
    nextCourse: nextCourse(store, courseId),
    horse: horseOfRide(store, horseBox),
    // the ride had concentrate feed (R47): the results screen shows the line "with concentrate feed" (R48)
    boosted: boosted === true,
    newHorses: cleanBoxes(newHorses),
  };
}
