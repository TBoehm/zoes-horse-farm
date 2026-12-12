import { describe, expect, it } from 'vitest';
import { canStart, getCourse, listCourses, nextCourse } from './course-catalog.js';
import { COURSES } from '../domain/course/courses.js';
import { COURSE_COUNT, COURSE_IDS } from '../domain/progress/badges.js';
import { renameHorse } from './stable-service.js';
import { createMoveInHorse } from '../domain/stable/horse-record.js';
import { fakeStore } from '../../tests/support/test-ports.js';

describe('course ids', () => {
  it('the progress domain knows exactly the courses that exist', () => {
    expect(COURSES.length).toBe(COURSE_COUNT);
    expect(COURSE_IDS).toEqual(COURSES.map((c) => String(c.id)));
  });
});

describe('listCourses', () => {
  it('lists all courses with obstacle count; only course 1 is open at the start', () => {
    const list = listCourses(fakeStore());
    expect(list.map((c) => c.id)).toEqual(COURSES.map((c) => c.id));
    expect(list[0]).toEqual({
      id: 1,
      obstacleCount: COURSES[0].obstacles.length,
      open: true,
      stars: 0,
      best: null,
      bestHorse: null,
      bestBoosted: false,
    });
    expect(list.slice(1).every((c) => !c.open)).toBe(true);
  });

  it('opens every course up to the unlocked one', () => {
    const list = listCourses(fakeStore({ progress: { unlocked: 3 } }));
    expect(list.map((c) => c.open)).toEqual([true, true, true, false, false]);
  });

  it('reports stars and best result of a course', () => {
    const store = fakeStore({
      progress: { unlocked: 2, courses: { 1: { faults: 4, timeCs: 5123, stars: 2 } } },
    });
    const [first, second] = listCourses(store);
    expect(first.stars).toBe(2);
    expect(first.best).toEqual({ faults: 4, timeCs: 5123 });
    expect(second.best).toBeNull();
    expect(second.stars).toBe(0);
  });
});

describe('listCourses: horse of the best result (R31)', () => {
  const entry = (extra = {}) => ({ faults: 0, timeCs: 5000, stars: 3, ...extra });
  const withHorse3 = (courses) => {
    const store = fakeStore({ progress: { unlocked: 2, courses } });
    store.data.stable.horses[3] = createMoveInHorse(3);
    return store;
  };

  it('is null without a best result', () => {
    expect(listCourses(fakeStore()).map((c) => c.bestHorse)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it('reports whether the best result was ridden with concentrate feed (R48)', () => {
    const store = withHorse3({
      1: entry({ horseBox: 3, boosted: true }),
      2: entry({ horseBox: 1 }),
      3: entry({ horseBox: 1, boosted: 'yes' }),
    });
    expect(listCourses(store).map((c) => c.bestBoosted)).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it('names box and default name key of the horse of the best result', () => {
    const [first] = listCourses(withHorse3({ 1: entry({ horseBox: 3 }) }));
    expect(first.bestHorse).toEqual({ box: 3, name: null, nameKey: 'horse.default.box3' });
  });

  it('shows the current name when the horse was renamed afterwards', () => {
    const store = withHorse3({ 1: entry({ horseBox: 3 }) });
    renameHorse(store, 3, 'Star');
    expect(listCourses(store)[0].bestHorse.name).toBe('Star');
    renameHorse(store, 3, 'Whirl');
    expect(listCourses(store)[0].bestHorse.name).toBe('Whirl');
  });

  it('an entry without horse box counts as the start horse', () => {
    const [first] = listCourses(withHorse3({ 1: entry() }));
    expect(first.bestHorse).toMatchObject({ box: 1, nameKey: 'horse.defaultName' });
  });

  it('a box without a horse falls back to box 1', () => {
    const store = fakeStore({ progress: { courses: { 1: entry({ horseBox: 4 }) } } });
    expect(listCourses(store)[0].bestHorse.box).toBe(1);
  });

  it('keeps the best result shape unchanged', () => {
    expect(listCourses(withHorse3({ 1: entry({ horseBox: 3 }) }))[0].best).toEqual({
      faults: 0,
      timeCs: 5000,
    });
  });
});

describe('canStart', () => {
  it('allows open courses only', () => {
    const store = fakeStore({ progress: { unlocked: 2 } });
    expect(canStart(store, 1)).toBe(true);
    expect(canStart(store, 2)).toBe(true);
    expect(canStart(store, 3)).toBe(false);
  });

  it('rejects unknown ids', () => {
    const store = fakeStore({ progress: { unlocked: 5 } });
    expect(canStart(store, 0)).toBe(false);
    expect(canStart(store, 6)).toBe(false);
    expect(canStart(store, 'x')).toBe(false);
  });
});

describe('nextCourse', () => {
  it('returns the following course when it is open', () => {
    expect(nextCourse(fakeStore({ progress: { unlocked: 2 } }), 1)).toBe(2);
  });

  it('returns null when the following course is still locked', () => {
    expect(nextCourse(fakeStore({ progress: { unlocked: 2 } }), 2)).toBeNull();
  });

  it('returns null after the last course', () => {
    expect(nextCourse(fakeStore({ progress: { unlocked: 5 } }), COURSES.length)).toBeNull();
  });
});

describe('getCourse', () => {
  it('returns the course data for the prestart screen', () => {
    expect(getCourse(2)).toBe(COURSES[1]);
    expect(getCourse('2')).toBe(COURSES[1]);
  });
});
