// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { sanitizeStable } from '../../../../application/stable-schema.js';
import { createSettingsService } from '../../../../application/settings-service.js';
import { registerAllStrings } from '../../i18n/index.js';
import { h } from '../../dom.js';
import { setLang, t } from '../../i18n.js';
import { createCourseSelectScreen, createPrestartScreen, createResultsScreen } from './screens.js';

registerAllStrings();

const RESULT = {
  courseId: 1,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 2, refusals: 1, timeFaults: 3, total: 15 },
    stars: 1,
  },
  isNewBest: true,
  unlockedCourse: 2,
  awarded: ['clean'],
};

const stableWith = (horses, selectedBox = 1) =>
  sanitizeStable({ horses, selectedBox, metBoxes: [], nameAnswered: true });

function setup(storeOptions = {}) {
  const store = fakeStore(storeOptions);
  const app = { go: vi.fn(), pop: vi.fn() };
  const sfx = { startSignal: vi.fn() };
  const ctx = {
    t,
    h,
    store,
    app,
    settings: createSettingsService(store),
    services: { audio: { sfx } },
  };
  return { ctx, store, app, sfx };
}

const mount = (screen) => {
  document.body.replaceChildren(screen.el);
  return screen;
};
const click = (selector) =>
  document.querySelector(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));

beforeEach(() => {
  setLang('en');
  globalThis.requestAnimationFrame = () => 0;
  document.body.replaceChildren();
});

describe('course selection screen', () => {
  it('shows five cards; only course 1 is open at the start and a locked card cannot be started', () => {
    const { ctx, app } = setup();
    mount(createCourseSelectScreen(ctx));
    expect(document.querySelectorAll('.course-card')).toHaveLength(5);
    expect(document.querySelectorAll('.course-card.is-open')).toHaveLength(1);
    expect(document.querySelector('[data-course="1"]').disabled).toBe(false);
    for (const id of [2, 3, 4, 5]) {
      const card = document.querySelector(`[data-course="${id}"]`);
      expect(card.disabled).toBe(true);
      expect(card.getAttribute('aria-disabled')).toBe('true');
    }
    // even a forced click does nothing
    click('[data-course="2"]');
    expect(app.go).not.toHaveBeenCalled();
    // each card shows number and obstacle count
    expect(document.querySelector('[data-course="1"]').textContent).toContain('4');
    expect(document.querySelector('[data-course="5"]').textContent).toContain('8');
  });

  it('an open card leads to the pre-start of its course', () => {
    const { ctx, app } = setup();
    mount(createCourseSelectScreen(ctx));
    click('[data-course="1"]');
    expect(app.go).toHaveBeenCalledWith('prestart', { courseId: 1 });
  });

  it('shows the best result and the stars of a saved game; the next course is open', () => {
    const { ctx } = setup({
      progress: { unlocked: 2, courses: { 1: { faults: 4, timeCs: 5230, stars: 2 } } },
    });
    mount(createCourseSelectScreen(ctx));
    expect(document.querySelectorAll('.course-card.is-open')).toHaveLength(2);
    expect(document.querySelector('[data-course="1"] [data-stars]').dataset.stars).toBe('2');
    expect(document.querySelector('[data-course="1"]').textContent).toContain('00:52.30');
  });

  it('names the horse of the best result; none without a result', () => {
    const { ctx } = setup({
      progress: {
        unlocked: 2,
        courses: { 1: { stars: 2, faults: 4, timeCs: 5000, horseBox: 2 } },
      },
      stable: stableWith({ 1: { name: 'Blitz' }, 2: { name: 'Sunny' } }),
    });
    mount(createCourseSelectScreen(ctx));
    expect(document.querySelector('[data-course="1"] [data-best-horse]').textContent).toBe(
      'with Sunny',
    );
    expect(document.querySelector('[data-course="2"] [data-best-horse]')).toBeNull();
  });

  it('a best result without a horse box names the start horse', () => {
    const { ctx } = setup({
      progress: { unlocked: 2, courses: { 1: { stars: 2, faults: 4, timeCs: 5000 } } },
      stable: stableWith({ 1: { name: 'Blitz' }, 2: { name: 'Sunny' } }),
    });
    mount(createCourseSelectScreen(ctx));
    expect(document.querySelector('[data-course="1"] [data-best-horse]').textContent).toBe(
      'with Blitz',
    );
  });
});

describe('pre-start screen', () => {
  it('shows the plan, the allowed time, the aid switch and Go', () => {
    const { ctx } = setup();
    mount(createPrestartScreen(ctx, { courseId: 1 }));
    expect(document.querySelector('canvas.course-plan')).not.toBeNull();
    expect(document.querySelector('[data-action="go"]')).not.toBeNull();
    expect(document.querySelector('.prestart-info .chip').textContent).toContain('64');
    expect(document.querySelector('[data-name="aidCourse"]').getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('the aid switch changes the saved "in courses" setting', () => {
    const { ctx, store } = setup();
    mount(createPrestartScreen(ctx, { courseId: 1 }));
    click('[data-name="aidCourse"]');
    expect(store.data.settings.aidCourse).toBe(true);
    expect(document.querySelector('[data-name="aidCourse"]').getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('Go plays the start signal once and starts the course ride', () => {
    const { ctx, app, sfx } = setup();
    mount(createPrestartScreen(ctx, { courseId: 1 }));
    click('[data-action="go"]');
    expect(sfx.startSignal).toHaveBeenCalledTimes(1);
    expect(app.go).toHaveBeenCalledWith('ride', { mode: 'course', courseId: 1 });
  });

  it('a locked or unknown course goes back to the selection, without a plan', () => {
    const { ctx } = setup();
    for (const courseId of [3, 99]) {
      const screen = createPrestartScreen(ctx, { courseId });
      expect(screen.redirect).toEqual({ name: 'courseSelect' });
      expect(screen.el.querySelector('canvas.course-plan')).toBeNull();
    }
  });
});

describe('results screen', () => {
  const resultsSetup = (extra = {}) =>
    setup({
      progress: { unlocked: 2 },
      stable: stableWith({ 1: { name: 'Blitz' } }),
      ...extra,
    });

  it('shows name, time, penalty points as count x points and the buttons (English)', () => {
    const { ctx, app } = resultsSetup();
    mount(createResultsScreen(ctx, RESULT));
    expect(document.querySelector('.results-horse').textContent).toContain('Blitz');
    const field = (name) => document.querySelector(`[data-result="${name}"]`).textContent;
    expect(field('time')).toContain('00:48.27');
    expect(field('knockdowns')).toContain('2 × 4 = 8');
    expect(field('refusals')).toContain('1 × 4 = 4');
    expect(field('timeFaults')).toContain('3');
    expect(field('total')).toContain('15');
    expect(document.querySelector('[data-result="newBest"]')).not.toBeNull();
    expect(document.querySelector('.new-badges [data-badge="clean"]')).not.toBeNull();
    for (const action of ['again', 'next', 'toSelect']) {
      expect(document.querySelector(`[data-action="${action}"]`)).not.toBeNull();
    }
    // "Again" leads to the pre-start of the same course
    click('[data-action="again"]');
    expect(app.go).toHaveBeenCalledWith('prestart', { courseId: 1 });
  });

  it('shows the same figures in German; "next course" only when it is open', () => {
    setLang('de');
    const { ctx } = setup({ stable: stableWith({ 1: { name: 'Blitz' } }) });
    mount(createResultsScreen(ctx, { ...RESULT, unlockedCourse: null }));
    expect(document.querySelector('[data-result="knockdowns"]').textContent).toContain('2 × 4 = 8');
    expect(document.querySelector('[data-result="refusals"]').textContent).toContain('1 × 4 = 4');
    expect(document.querySelector('[data-action="next"]')).toBeNull();
    expect(document.querySelector('.panel-results h2').textContent).toBe('Geschafft!');
  });

  it('names the horse that rode, not the selected one', () => {
    const { ctx, app } = resultsSetup({
      stable: stableWith({ 1: { name: 'Blitz' }, 2: { name: 'Sunny' } }),
    });
    mount(createResultsScreen(ctx, { ...RESULT, horseBox: 2 }));
    expect(document.querySelector('.results-horse').textContent).toContain('Sunny');
    click('[data-action="toStable"]');
    expect(app.go).toHaveBeenCalledWith('stable', { entry: 'toStable' });
  });

  it('without a horse box it names the selected horse', () => {
    const { ctx } = resultsSetup({
      stable: stableWith({ 1: { name: 'Blitz' }, 3: { name: 'Sternschnuppe' } }, 3),
    });
    mount(createResultsScreen(ctx, RESULT));
    expect(document.querySelector('.results-horse').textContent).toContain('Sternschnuppe');
  });
});
