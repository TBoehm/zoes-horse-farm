// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang } from '../../i18n.js';
import { createCourseHud } from './course-hud.js';

registerAllStrings();

const model = (extra = {}) => ({
  phase: 'prestart',
  timeCs: 0,
  allowedS: 64,
  faults: 0,
  overTime: false,
  nextLabel: 1,
  missingHint: null,
  ...extra,
});

const mount = () => {
  const hud = createCourseHud();
  document.body.replaceChildren(hud.el);
  hud.renderTexts();
  return hud;
};
const chip = (name) => document.querySelector(`[data-chip="${name}"]`);
const value = (name) => document.querySelector(`[data-hud="${name}"]`).textContent;

beforeEach(() => setLang('en'));

describe('course HUD', () => {
  it('before the start: the time and faults chips are hidden, the allowed time and the next obstacle are shown', () => {
    mount().render(model());
    expect(chip('time').hidden).toBe(true);
    expect(chip('faults').hidden).toBe(true);
    expect(chip('allowed').hidden).toBe(false);
    expect(chip('next').hidden).toBe(false);
    expect(value('allowed')).toContain('64');
    expect(value('next')).toBe('1');
    expect(document.querySelector('[data-hud="notice"]').hidden).toBe(false);
  });

  it('riding: the time chip shows mm:ss,hh and the faults chip is shown', () => {
    mount().render(model({ phase: 'riding', timeCs: 1234, faults: 4, nextLabel: 2 }));
    expect(chip('time').hidden).toBe(false);
    expect(chip('faults').hidden).toBe(false);
    expect(value('time')).toMatch(/^\d\d:\d\d[,.]\d\d$/);
    expect(value('time')).toBe('00:12.34');
    expect(value('faults')).toBe('4');
    expect(value('next')).toBe('2');
    expect(document.querySelector('[data-hud="notice"]').hidden).toBe(true);
  });

  it('shows "finish" as the next target and warns when the allowed time is over', () => {
    mount().render(model({ phase: 'riding', nextLabel: 'finish', overTime: true }));
    expect(value('next')).toBe('Finish');
    expect(chip('time').classList.contains('is-warning')).toBe(true);
  });

  it('shows the hint for a missed obstacle', () => {
    mount().render(model({ phase: 'riding', missingHint: 3 }));
    const notice = document.querySelector('[data-hud="notice"]');
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toContain('3');
  });
});
