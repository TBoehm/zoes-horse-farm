// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import {
  describeButton,
  drawnRole,
  MEANING,
  roleOf,
} from '../../../../../tests/support/button-roles.js';
import { h } from '../../dom.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { createCourseSelectScreen, createPrestartScreen, createResultsScreen } from './screens.js';

registerAllStrings();
setLang('en');

// the course plan is drawn on a canvas, which jsdom cannot do: the frame is never run
vi.stubGlobal('requestAnimationFrame', vi.fn());

let app;
let audio;
let settings;
let ctx;

beforeEach(() => {
  app = { go: vi.fn(), pop: vi.fn() };
  audio = { sfx: new Proxy({}, { get: (target, name) => (target[name] ??= vi.fn()) }) };
  settings = { get: () => ({ aidCourse: false }), setAid: vi.fn() };
  const store = fakeStore({ progress: { unlocked: 2 } });
  ctx = { t, h, store, settings, app, services: { audio } };
});

const click = (el, selector) =>
  el.querySelector(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));

const RESULT_PARAMS = {
  courseId: 1,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
    stars: 3,
  },
  isNewBest: true,
  unlockedCourse: null,
  awarded: [],
};

describe('course selection screen', () => {
  it('wants the menu music and no stable ambience', () => {
    const screen = createCourseSelectScreen(ctx);
    expect(screen.music).toBe(true);
    expect(screen.ambience).toBeUndefined();
  });

  it('an open course goes to its pre-start card, a locked one cannot be opened', () => {
    const screen = createCourseSelectScreen(ctx);
    click(screen.el, '[data-course="1"]');
    expect(app.go).toHaveBeenCalledWith('prestart', { courseId: 1 });
    expect(screen.el.querySelector('[data-course="3"]').disabled).toBe(true);
  });
});

describe('pre-start screen', () => {
  it('wants the music of the menus (the ride itself is silent) and no ambience', () => {
    const screen = createPrestartScreen(ctx, { courseId: 1 });
    expect(screen.music).toBe(true);
    expect(screen.ambience).toBeUndefined();
  });

  it('plays no sound by itself: the start signal comes only with "Go", once', () => {
    const screen = createPrestartScreen(ctx, { courseId: 1 });
    expect(audio.sfx.startSignal).not.toHaveBeenCalled();
    click(screen.el, '[data-action="go"]');
    expect(audio.sfx.startSignal).toHaveBeenCalledTimes(1);
    expect(app.go).toHaveBeenCalledWith('ride', { mode: 'course', courseId: 1 });
  });

  it('"Back" returns to the course selection without any sound', () => {
    const screen = createPrestartScreen(ctx, { courseId: 1 });
    click(screen.el, '[data-action="back"]');
    expect(app.go).toHaveBeenCalledWith('courseSelect');
    expect(audio.sfx.startSignal).not.toHaveBeenCalled();
  });

  it('draws "Go" positive and "Back" outlined (rule 57)', () => {
    const { el } = createPrestartScreen(ctx, { courseId: 1 });
    expect(roleOf(el, '[data-action="go"]')).toBe('positive');
    expect(roleOf(el, '[data-action="back"]')).toBe('neutral');
  });

  it('a locked course redirects to the selection', () => {
    expect(createPrestartScreen(ctx, { courseId: 3 }).redirect).toEqual({ name: 'courseSelect' });
  });
});

describe('results screen', () => {
  it('wants music (after the finish signal) and no ambience', () => {
    const screen = createResultsScreen(ctx, RESULT_PARAMS);
    expect(screen.music).toBe(true);
    expect(screen.musicDelayMs).toBeGreaterThan(0);
    expect(screen.ambience).toBeUndefined();
  });

  it('"Again" opens the pre-start card of the same course and plays no signal itself', () => {
    const screen = createResultsScreen(ctx, RESULT_PARAMS);
    click(screen.el, '[data-action="again"]');
    expect(app.go).toHaveBeenCalledWith('prestart', { courseId: 1 });
    expect(audio.sfx.startSignal).not.toHaveBeenCalled();
  });

  it('draws the follow-up buttons positive and the ways out outlined (rule 57)', () => {
    const { el } = createResultsScreen(ctx, RESULT_PARAMS);
    expect(roleOf(el, '[data-action="again"]')).toBe('positive');
    expect(roleOf(el, '[data-action="toSelect"]')).toBe('neutral');
    expect(roleOf(el, '[data-action="toStable"]')).toBe('neutral');
    for (const b of el.querySelectorAll('[data-action]')) {
      const meant = MEANING[b.dataset.action];
      if (meant) expect(drawnRole(describeButton(b)), b.dataset.action).toBe(meant);
    }
  });
});
