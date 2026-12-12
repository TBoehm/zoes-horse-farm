// Course catalog for the selection screen: which courses are open, stars and best results
// (rules 35, 36, 37). The unlock rule itself lives in domain/progress (applyFinishedRide).
import { COURSES, courseById } from '../domain/course/courses.js';
import { bestBoosted, bestHorseBox } from '../domain/progress/progress.js';
import { horseView } from './stable-service.js';

const isOpen = (progress, id) => id <= progress.unlocked;

/**
 * The horse of a box as data (current name, `null` = default name via `nameKey`); a free box falls
 * back to the start horse in box 1.
 */
function horseOfBest(store, box) {
  const view = horseView(store, box) ?? horseView(store, 1);
  return { box: view.box, name: view.name, nameKey: view.nameKey };
}

/**
 * @returns {{
 *   id: number,
 *   obstacleCount: number,
 *   open: boolean,
 *   stars: number,
 *   best: { faults: number, timeCs: number }|null,
 *   bestHorse: { box: number, name: string|null, nameKey: string }|null,
 *   bestBoosted: boolean,
 * }[]}
 */
export function listCourses(store) {
  const progress = store.get('progress');
  return COURSES.map((course) => {
    const entry = progress.courses?.[String(course.id)];
    return {
      id: course.id,
      obstacleCount: course.obstacles.length,
      open: isOpen(progress, course.id),
      stars: entry?.stars ?? 0,
      best: entry ? { faults: entry.faults, timeCs: entry.timeCs } : null,
      bestHorse: entry ? horseOfBest(store, bestHorseBox(entry)) : null,
      // the best result was ridden with concentrate feed (R48); old entries: no
      bestBoosted: bestBoosted(entry),
    };
  });
}

/** A course can be started when it exists and is open. */
export function canStart(store, id) {
  const courseId = Number(id);
  return COURSES.some((c) => c.id === courseId) && isOpen(store.get('progress'), courseId);
}

/** The following course if it exists and is open, else null. */
export function nextCourse(store, id) {
  const next = Number(id) + 1;
  return canStart(store, next) ? next : null;
}

/** Course data (obstacles, start/finish, allowed time) for the prestart map. */
export function getCourse(id) {
  return courseById(id);
}
