// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { h } from '../../dom.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { createResultsScreen } from './screens.js';

const params = (over = {}) => ({
  courseId: 1,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
    stars: 3,
  },
  isNewBest: false,
  unlockedCourse: null,
  awarded: [],
  ...over,
});

const screenOf = (over) => {
  const ctx = { t, h, store: fakeStore({ progress: { unlocked: 1 } }), app: { go: () => {} } };
  return createResultsScreen(ctx, params(over)).el;
};

beforeEach(() => {
  registerAllStrings();
  setLang('en');
});

describe('the results screen: new horses (rule 26)', () => {
  it('shows one line per new horse with the announcement text, no name, no number', () => {
    const el = screenOf({ newHorses: [2, 5] });
    const lines = [...el.querySelectorAll('[data-result="newHorses"] li.new-horse')];
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.textContent).toContain(t('results.newHorse'));
      expect(line.textContent).not.toMatch(/\d/);
      expect(line.textContent).not.toMatch(/Cookie|Sonne|Karamell/);
    }
  });

  it('shows the line in German as well', () => {
    setLang('de');
    const el = screenOf({ newHorses: [3] });
    const line = el.querySelector('[data-result="newHorses"] li.new-horse');
    expect(line.textContent).toContain(t('results.newHorse'));
    expect(line.textContent).toContain('Pferd');
  });

  it('shows no list without new horses (an empty list, or none given)', () => {
    expect(screenOf({ newHorses: [] }).querySelector('[data-result="newHorses"]')).toBeNull();
    expect(screenOf({}).querySelector('[data-result="newHorses"]')).toBeNull();
  });

  it('three new horses on a tablet are one line with the count', () => {
    const el = screenOf({ newHorses: [2, 5, 8] });
    const lines = el.querySelectorAll('[data-result="newHorses"] li.new-horse');
    expect(lines).toHaveLength(1);
    expect(lines[0].textContent).toContain('3 new horses');
    expect(lines[0].textContent).not.toMatch(/box/i);
  });
});
