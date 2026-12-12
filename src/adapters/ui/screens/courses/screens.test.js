// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang } from '../../i18n.js';
import { createRideOrigin } from '../../../../application/ride-origin.js';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { createCourseSelectScreen, createResultsScreen } from './screens.js';

// The course selection and the results screen with the real app shell, jsdom and a fake store.
// Smoke tests only keep what needs the real browser (layout, the real stable after "To stable").

registerAllStrings();

const settingsFake = () => ({ get: () => ({ lang: 'en' }), onChange: () => {} });

let root;
let app;
let store;

const mountApp = (name, factory, params) => {
  root = document.createElement('div');
  document.body.append(root);
  app = createApp({ root, store, settings: settingsFake(), inputMode: {}, clock: {} });
  app.register(name, factory);
  app.go(name, params);
};

afterEach(() => {
  root.remove();
  setLang('en');
});

const RESULT = {
  courseId: 1,
  horseBox: 2,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
    stars: 3,
  },
  isNewBest: true,
  unlockedCourse: 2,
  awarded: [],
};

const bestHorse = () => root.querySelector('[data-course="1"] [data-best-horse]').textContent;

describe('course selection', () => {
  beforeEach(() => {
    setLang('en');
  });

  it('wants the menu melody and no ambience', () => {
    store = fakeStore();
    const events = [];
    mountApp('courseSelect', createCourseSelectScreen);
    app.on('screen', (e) => events.push(e));
    app.go('courseSelect');
    expect(events.at(-1)).toMatchObject({ name: 'courseSelect', music: true, ambience: null });
  });

  it('"Back" leads where the ride origin says, to the menu without one', () => {
    store = fakeStore();
    mountApp('courseSelect', createCourseSelectScreen);
    app.register('menu', () => ({ el: document.createElement('div') }));
    root.querySelector('[data-action="back"]').click();
    expect(app.current).toBe('menu');

    const go = vi.fn();
    const origin = createRideOrigin();
    origin.leftStable();
    mountApp('courseSelect', createCourseSelectScreen);
    app.services.rideOrigin = origin;
    app.go = go; // the screen reaches the shell through the context, which is this object
    root.querySelector('[data-action="back"]').click();
    expect(go).toHaveBeenCalledWith('stable', { entry: 'courseBack' });
  });

  it('names the horse of the best result: an own name stays, in both languages', () => {
    store = fakeStore({
      progress: {
        unlocked: 1,
        courses: { 1: { stars: 2, faults: 4, timeCs: 5000, horseBox: 3 } },
      },
    });
    store.data.stable.horses[3] = { ...store.data.stable.horses[3], name: 'Donner' };
    mountApp('courseSelect', createCourseSelectScreen);
    expect(bestHorse()).toBe('with Donner');
    setLang('de');
    expect(bestHorse()).toBe('mit Donner');
  });

  it('a horse without an own name shows its default name, which follows the language', () => {
    store = fakeStore({
      progress: {
        unlocked: 1,
        courses: { 1: { stars: 2, faults: 4, timeCs: 5000, horseBox: 2 } },
      },
    });
    store.data.stable.horses[2] = { ...store.data.stable.horses[2], name: null };
    mountApp('courseSelect', createCourseSelectScreen);
    expect(bestHorse()).toBe('with Sunny');
    setLang('de');
    expect(bestHorse()).toBe('mit Sonne');
  });
});

describe('course selection with concentrate feed (R48)', () => {
  const entry = (extra = {}) => ({ stars: 2, faults: 4, timeCs: 5000, horseBox: 1, ...extra });
  const symbols = () => [...root.querySelectorAll('[data-course] [data-best-horse] [role="img"]')];

  beforeEach(() => setLang('en'));

  it('shows the symbol next to the horse name of a best result ridden with concentrate feed', () => {
    store = fakeStore({
      progress: { unlocked: 3, courses: { 1: entry({ boosted: true }), 2: entry() } },
    });
    mountApp('courseSelect', createCourseSelectScreen);
    const mark = root.querySelector('[data-course="1"] [data-best-horse] [role="img"]');
    expect(mark).not.toBeNull();
    expect(mark.getAttribute('aria-label')).toBe('Concentrate feed');
    expect(root.querySelector('[data-course="2"] [data-best-horse] [role="img"]')).toBeNull();
    expect(symbols()).toHaveLength(1);
    expect(bestHorse()).toBe('with Flash');
  });

  it('shows none for an entry from before (no field) and none without a best result', () => {
    store = fakeStore({ progress: { unlocked: 2, courses: { 1: entry() } } });
    mountApp('courseSelect', createCourseSelectScreen);
    expect(symbols()).toHaveLength(0);
  });

  it('the label follows the language', () => {
    store = fakeStore({ progress: { unlocked: 1, courses: { 1: entry({ boosted: true }) } } });
    mountApp('courseSelect', createCourseSelectScreen);
    setLang('de');
    expect(symbols()[0].getAttribute('aria-label')).toBe('Kraftfutter');
  });
});

describe('results screen', () => {
  const actions = () =>
    [...root.querySelectorAll('.panel-results [data-action]')].map((n) => n.dataset.action);
  const button = (action) => root.querySelector(`[data-action="${action}"]`);

  beforeEach(() => {
    setLang('en');
    store = fakeStore({ progress: { unlocked: 2 } });
    store.data.stable.horses[2] = { ...store.data.stable.horses[2], name: null };
    mountApp('results', createResultsScreen, RESULT);
  });

  it('shows the horse of the ride and the four actions in order', () => {
    expect(root.querySelector('.results-horse').textContent).toContain('Sunny');
    expect(actions()).toEqual(['again', 'next', 'toSelect', 'toStable']);
  });

  it('shows no line "with concentrate feed" for a ride without it', () => {
    expect(root.querySelector('[data-result="boosted"]')).toBeNull();
  });

  it('"To stable" looks like "To courses" and has its text in both languages', () => {
    expect(button('toStable').className).toBe(button('toSelect').className);
    expect(button('toStable').className).toBe('btn btn-secondary');
    expect(button('toStable').textContent).toBe('To stable');
    setLang('de');
    expect(button('toStable').textContent).toBe('Zum Stall');
  });

  it('"To courses" and "To stable" lead to the course selection and to the stable (toStable)', () => {
    const go = vi.fn();
    app.go = go;
    button('toSelect').click();
    expect(go).toHaveBeenLastCalledWith('courseSelect');
    button('toStable').click();
    expect(go).toHaveBeenLastCalledWith('stable', { entry: 'toStable' });
  });
});

describe('results screen after a ride with concentrate feed (R48)', () => {
  beforeEach(() => {
    setLang('en');
    store = fakeStore({ progress: { unlocked: 2 } });
    mountApp('results', createResultsScreen, { ...RESULT, boosted: true });
  });

  const line = () => root.querySelector('[data-result="boosted"]');

  it('shows the line with the symbol and "with concentrate feed", friendly', () => {
    expect(line().textContent).toBe('with concentrate feed');
    expect(line().querySelector('.boost-icon svg')).not.toBeNull();
    expect(line().textContent).not.toMatch(/only|nur/i);
  });

  it('follows the language', () => {
    setLang('de');
    expect(line().textContent).toBe('mit Kraftfutter');
  });

  it('leaves the figures and the four actions as they are', () => {
    expect(root.querySelector('[data-result="time"]')).not.toBeNull();
    expect(
      [...root.querySelectorAll('.panel-results [data-action]')].map((n) => n.dataset.action),
    ).toEqual(['again', 'next', 'toSelect', 'toStable']);
  });
});
