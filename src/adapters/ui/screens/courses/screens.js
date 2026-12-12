// Course selection, prestart map and results (rules 26, 35, 55). Display only: which courses are
// open, the stars and the result figures come from the application layer.
import { getLang } from '../../i18n.js';
import { toggleRow } from '../../settings-screen.js';
import { canStart, getCourse, listCourses } from '../../../../application/course-catalog.js';
import { displayName } from '../../../../application/horse-service.js';
import { summarizeResult } from '../../../../application/result-summary.js';
import { newHorseIcon } from '../../announce-toast.js';
import { boostIcon } from '../../boost-icon.js';
import { badgeEmblem } from '../profile/badges-screen.js';
import { drawCoursePlan } from './plan.js';
import { formatCs } from './format.js';
import { newHorsesForm } from './new-horses-layout.js';

function stars(h, count, label) {
  return h(
    'span',
    { class: 'stars', role: 'img', 'aria-label': label, dataset: { stars: String(count) } },
    [1, 2, 3].map((i) => h('span', { class: `star ${i <= count ? 'is-on' : ''}` }, '★')),
  );
}

function backButton(h, t, onclick) {
  return h(
    'button',
    { class: 'btn btn-secondary', type: 'button', dataset: { action: 'back' }, onclick },
    t('common.back'),
  );
}

export function createCourseSelectScreen(ctx) {
  const { t, h, store, app, services } = ctx;
  const cards = listCourses(store).map((course) => {
    const { id, open, best, bestHorse, bestBoosted } = course;
    return h(
      'button',
      {
        class: `course-card ${open ? 'is-open' : 'is-locked'}`,
        type: 'button',
        disabled: !open,
        'aria-disabled': String(!open),
        dataset: { course: String(id) },
        onclick: () => open && app.go('prestart', { courseId: id }),
      },
      h('span', { class: 'course-number' }, String(id)),
      h('strong', {}, t('courses.number', { n: id })),
      h('span', {}, t('courses.obstacles', { count: course.obstacleCount })),
      open
        ? stars(h, course.stars, t('courses.starsLabel', { count: course.stars }))
        : h('span', { class: 'lock', 'aria-hidden': 'true' }, '🔒'),
      h(
        'span',
        { class: 'course-best' },
        !open
          ? t('courses.locked')
          : best
            ? t('courses.best', { faults: best.faults, time: formatCs(best.timeCs, getLang()) })
            : t('courses.noBest'),
      ),
      open && best && bestHorse
        ? h(
            'span',
            { class: 'course-best', dataset: { bestHorse: '' } },
            t('courses.bestHorse', { name: displayName(bestHorse, t(bestHorse.nameKey)) }),
            // the best result was ridden with concentrate feed (R48)
            bestBoosted ? boostIcon(h, t('boost.label')) : null,
          )
        : null,
    );
  });
  const el = h(
    'section',
    { class: 'panel panel-wide panel-courses' },
    h('h2', {}, t('courses.title')),
    h('div', { class: 'course-grid' }, cards),
    h(
      'div',
      { class: 'panel-actions' },
      backButton(h, t, () => {
        // back to the stable when it was left through the ride choice (rule 28), else the menu
        const target = services.rideOrigin?.courseSelectBack() ?? { screen: 'menu' };
        app.go(target.screen, target.params);
      }),
    ),
  );
  return { el, music: true };
}

export function createPrestartScreen(ctx, params) {
  const { t, h, store, settings, app, services } = ctx;
  // A locked or unknown course cannot be started, not even by a forced screen change (rule 35)
  if (!canStart(store, params.courseId)) {
    return { el: h('div'), redirect: { name: 'courseSelect' } };
  }
  const course = getCourse(params.courseId);
  const canvas = h('canvas', {
    class: 'course-plan',
    role: 'img',
    'aria-label': t('prestart.planLabel'),
  });
  const go = h(
    'button',
    { class: 'btn btn-menu', type: 'button', dataset: { action: 'go' } },
    t('prestart.go'),
  );
  go.addEventListener('click', () => {
    // Start signal only on "Go" (rule 26)
    services.audio?.sfx.startSignal();
    app.go('ride', { mode: 'course', courseId: course.id });
  });
  const el = h(
    'section',
    { class: 'panel panel-wide panel-prestart' },
    h('h2', {}, t('prestart.title', { n: course.id })),
    h('div', { class: 'plan-wrap' }, canvas),
    h(
      'div',
      { class: 'prestart-info' },
      h('span', { class: 'chip' }, t('prestart.allowedTime', { seconds: course.allowedTimeS })),
      toggleRow({
        name: 'aidCourse',
        label: t('prestart.aid'),
        value: settings.get().aidCourse,
        // changes the saved "in courses" setting (rule 42)
        onChange: (v) => settings.setAid('course', v),
      }),
    ),
    h(
      'div',
      { class: 'panel-actions' },
      go,
      backButton(h, t, () => app.go('courseSelect')),
    ),
  );
  const draw = () =>
    drawCoursePlan(canvas, course, {
      startLabel: t('prestart.legendStart'),
      finishLabel: t('prestart.legendFinish'),
    });
  requestAnimationFrame(draw);
  window.addEventListener('resize', draw);
  return { el, music: true, destroy: () => window.removeEventListener('resize', draw) };
}

// "3 x 4 = 12" from the figures of the result summary; nothing to show for 0
function pointsText(t, { count, each, points }) {
  return count > 0 ? t('results.points', { count, each, points }) : '0';
}

// The finish signal plays first; the melody of the results screen starts after it
const RESULTS_MUSIC_DELAY_MS = 1500;

export function createResultsScreen(ctx, params) {
  const { t, h, store, app } = ctx;
  const summary = summarizeResult(store, params);
  const { courseId, rows } = summary;
  const rider = summary.horse;
  const row = (label, value, field) =>
    h(
      'div',
      { class: 'result-row', dataset: { result: field } },
      h('span', {}, label),
      h('strong', {}, value),
    );
  // The form follows the window: a rotation or a resize can turn the one counted line into chips
  const newHorsesList = () => {
    const count = summary.newHorses.length;
    const counted =
      newHorsesForm(count, { width: window.innerWidth, height: window.innerHeight }) === 'count';
    return h(
      'ul',
      { class: 'new-horses', dataset: { result: 'newHorses' } },
      counted
        ? [
            h(
              'li',
              { class: 'new-horse', dataset: { form: 'count' } },
              newHorseIcon(h),
              h('strong', {}, t('results.newHorses', { n: count })),
            ),
          ]
        : summary.newHorses.map(() =>
            h(
              'li',
              { class: 'new-horse' },
              newHorseIcon(h),
              h('strong', {}, t('results.newHorse')),
            ),
          ),
    );
  };
  let newHorsesEl = summary.newHorses.length ? newHorsesList() : null;
  const el = h(
    'section',
    { class: 'panel panel-results' },
    h(
      'div',
      { class: 'results-body' },
      h(
        'div',
        { class: 'results-summary' },
        h(
          'div',
          { class: 'results-head' },
          h('h2', {}, t('results.title')),
          h(
            'p',
            { class: 'results-horse' },
            t('results.horse', { name: displayName(rider, t(rider.nameKey)) }),
          ),
          // the ride had concentrate feed (R47): it counts like any other, the line says so (R48)
          summary.boosted
            ? h(
                'p',
                { class: 'results-horse results-boost', dataset: { result: 'boosted' } },
                boostIcon(h),
                t('results.boosted'),
              )
            : null,
        ),
        stars(h, summary.stars, t('courses.starsLabel', { count: summary.stars })),
        summary.isNewBest
          ? h('p', { class: 'new-best', dataset: { result: 'newBest' } }, t('results.newBest'))
          : null,
        summary.unlockedCourse
          ? h(
              'p',
              { class: 'unlocked-note', dataset: { result: 'unlocked' } },
              t('results.unlocked', { n: summary.unlockedCourse }),
            )
          : null,
      ),
      // New badges as a compact chip row right under the stars: visible without scrolling
      summary.badges.length
        ? h(
            'div',
            { class: 'new-badges', dataset: { result: 'badges' } },
            h('h3', {}, t('results.newBadges')),
            h(
              'ul',
              { class: 'badge-chips' },
              summary.badges.map((badge) =>
                h(
                  'li',
                  { class: 'badge-chip', dataset: { badge: badge.id } },
                  badgeEmblem(h, badge.id, true),
                  h('strong', {}, t(badge.nameKey)),
                ),
              ),
            ),
          )
        : null,
      // New horses: one chip per box, or one counted line on a tablet (newHorsesForm); no name or box number (rule 26)
      newHorsesEl,
      h(
        'div',
        { class: 'result-table' },
        row(t('results.time'), formatCs(summary.timeCs, getLang()), 'time'),
        row(t('results.knockdowns'), pointsText(t, rows.knockdowns), 'knockdowns'),
        row(t('results.refusals'), pointsText(t, rows.refusals), 'refusals'),
        row(t('results.timeFaults'), String(rows.timeFaults), 'timeFaults'),
        row(t('results.total'), String(rows.total), 'total'),
      ),
    ),
    h(
      'div',
      { class: 'panel-actions' },
      h(
        'button',
        {
          class: 'btn',
          type: 'button',
          dataset: { action: 'again' },
          onclick: () => app.go('prestart', { courseId }),
        },
        t('results.again'),
      ),
      summary.nextCourse
        ? h(
            'button',
            {
              class: 'btn',
              type: 'button',
              dataset: { action: 'next' },
              onclick: () => app.go('prestart', { courseId: summary.nextCourse }),
            },
            t('results.next'),
          )
        : null,
      h(
        'button',
        {
          class: 'btn btn-secondary',
          type: 'button',
          dataset: { action: 'toSelect' },
          onclick: () => app.go('courseSelect'),
        },
        t('results.toSelect'),
      ),
      h(
        'button',
        {
          class: 'btn btn-secondary',
          type: 'button',
          dataset: { action: 'toStable' },
          onclick: () => app.go('stable', { entry: 'toStable' }),
        },
        t('results.toStable'),
      ),
    ),
  );
  const redrawNewHorses = () => {
    if (!newHorsesEl) return;
    const next = newHorsesList();
    // the same form: nothing to do (no flicker while the window is dragged)
    if (next.firstChild?.dataset.form === newHorsesEl.firstChild?.dataset.form) return;
    newHorsesEl.replaceWith(next);
    newHorsesEl = next;
  };
  window.addEventListener('resize', redrawNewHorses);
  return {
    el,
    music: true,
    musicDelayMs: RESULTS_MUSIC_DELAY_MS,
    destroy: () => window.removeEventListener('resize', redrawNewHorses),
  };
}
