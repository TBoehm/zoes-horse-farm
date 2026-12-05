// Move-in conditions (stable concept R25): which boxes 2-8 have their condition met, read from
// `BOXES`. Pure function; whether a horse already lives in the box is the roster's business.
import { isPlainObject } from '../../shared/math.js';
import { BOXES } from './boxes.js';

const count = (value) => (Number.isFinite(value) ? value : 0);

/**
 * Boxes 2-8 (ascending) whose move-in condition is met.
 * @param {{ finishedCourses?: number[], badgeCount?: number, caredCount?: number }} facts
 *   invalid or missing facts count as "nothing finished" and 0
 */
export function metBoxes(facts) {
  const given = isPlainObject(facts) ? facts : {};
  const courses = Array.isArray(given.finishedCourses) ? given.finishedCourses : [];
  const met = {
    course: (value) => courses.includes(value),
    badges: (value) => count(given.badgeCount) >= value,
    cared: (value) => count(given.caredCount) >= value,
  };
  return BOXES.filter(({ condition }) => condition && met[condition.kind](condition.value)).map(
    ({ box }) => box,
  );
}
