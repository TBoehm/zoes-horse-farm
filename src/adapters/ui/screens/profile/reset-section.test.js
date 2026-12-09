// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { sanitizeStable } from '../../../../application/stable-schema.js';
import { registerAllStrings } from '../../i18n/index.js';
import profileStrings from '../../i18n/profile.js';
import { h } from '../../dom.js';
import { setLang, t } from '../../i18n.js';
import { renderResetSection } from './reset-section.js';

registerAllStrings();

const PROGRESS = {
  unlocked: 3,
  courses: { 1: { faults: 0, timeCs: 3000, stars: 3 } },
  jumps: 150,
  finishedRides: 4,
  badges: { firstJump: '2026-10-01T10:00:00.000Z' },
};

const mount = (store, options = { fromPause: false }) => {
  const section = renderResetSection({ t, h, store }, options);
  if (section) document.body.replaceChildren(section);
  return section;
};
const click = (selector) =>
  document.querySelector(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));

beforeEach(() => {
  // jsdom has no layout: scrollIntoView does not exist
  Element.prototype.scrollIntoView = () => {};
  setLang('en');
  document.body.replaceChildren();
});

describe('delete progress section', () => {
  it('is not offered from the pause menu', () => {
    expect(renderResetSection({ t, h, store: fakeStore() }, { fromPause: true })).toBeNull();
  });

  it('asks first: the question shows and the safe choice has the focus', () => {
    mount(fakeStore({ progress: PROGRESS }));
    expect(document.querySelector('[data-dialog="reset"]').hidden).toBe(true);
    click('[data-action="reset"]');
    expect(document.querySelector('[data-dialog="reset"]').hidden).toBe(false);
    expect(document.activeElement).toBe(document.querySelector('[data-action="reset-cancel"]'));
  });

  it('"Cancel" changes nothing', () => {
    const store = fakeStore({ progress: PROGRESS });
    mount(store);
    click('[data-action="reset"]');
    click('[data-action="reset-cancel"]');
    expect(store.data.progress.jumps).toBe(150);
    expect(document.querySelector('[data-dialog="reset"]').hidden).toBe(true);
  });

  it('confirming resets the progress and keeps the settings and the horse', () => {
    const store = fakeStore({
      settings: { graphicsLevel: 'low', graphicsAuto: false, musicVolume: 0.8 },
      progress: PROGRESS,
      stable: sanitizeStable({
        horses: { 1: { name: 'Blitz', coat: 'black', marking: 'snip' } },
        nameAnswered: true,
      }),
    });
    mount(store);
    click('[data-action="reset"]');
    click('[data-action="reset-confirm"]');
    expect(store.data.progress).toMatchObject({
      unlocked: 1,
      courses: {},
      jumps: 0,
      finishedRides: 0,
      badges: {},
    });
    expect(store.data.settings).toMatchObject({
      graphicsLevel: 'low',
      graphicsAuto: false,
      musicVolume: 0.8,
    });
    expect(store.data.stable.horses[1]).toMatchObject({
      name: 'Blitz',
      coat: 'black',
      marking: 'snip',
    });
    // the name question does not come back
    expect(store.data.stable.nameAnswered).toBe(true);
    expect(document.querySelector('[role="status"]').textContent).toBe(t('reset.done'));
  });

  it('confirming resets the stable: only the start horse stays, settings stay', () => {
    const store = fakeStore({
      settings: { musicVolume: 0.8, stableHelpSeen: true },
      progress: { ...PROGRESS, jumps: 10 },
      stable: sanitizeStable({
        horses: {
          1: { name: 'Blitz', blanket: true, boxState: 'dirty', extrasGiven: 2 },
          3: { name: null },
          4: { name: null },
        },
        selectedBox: 3,
        caredCount: 7,
        metBoxes: [3, 4],
        nameAnswered: true,
      }),
    });
    mount(store);
    click('[data-action="reset"]');
    click('[data-action="reset-confirm"]');
    const { stable } = store.data;
    expect(Object.keys(stable.horses)).toEqual(['1']);
    expect(stable).toMatchObject({
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [],
      nameAnswered: true,
    });
    expect(stable.horses[1]).toMatchObject({
      name: 'Blitz',
      blanket: false,
      boxState: 'clean',
      extrasGiven: 0,
    });
    expect(store.data.settings).toMatchObject({ musicVolume: 0.8, stableHelpSeen: true });
  });

  it('cancelling keeps all horses and the met move-ins', () => {
    const store = fakeStore({
      stable: sanitizeStable({
        horses: { 1: { name: 'Blitz' }, 3: { name: null }, 4: { name: null } },
        selectedBox: 3,
        caredCount: 7,
        metBoxes: [3, 4],
        nameAnswered: true,
      }),
    });
    const before = structuredClone(store.data.stable);
    mount(store);
    click('[data-action="reset"]');
    click('[data-action="reset-cancel"]');
    expect(Object.keys(store.data.stable.horses)).toEqual(['1', '3', '4']);
    expect(store.data.stable).toEqual(before);
  });

  for (const lang of ['de', 'en']) {
    it(`the question says that the other horses move out (${lang})`, () => {
      setLang(lang);
      mount(fakeStore());
      const question = document.querySelector('[data-dialog="reset"] p').textContent;
      expect(question).toBe(profileStrings[lang]['reset.question']);
      expect(question).toContain(
        lang === 'de' ? 'anderen Pferde ziehen aus' : 'other horses move out',
      );
    });
  }
});
