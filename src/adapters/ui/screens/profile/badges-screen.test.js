// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { registerAllStrings } from '../../i18n/index.js';
import { h } from '../../dom.js';
import { setLang, t } from '../../i18n.js';
import { createBadgesScreen } from './badges-screen.js';

registerAllStrings();

const mount = (progress = {}) => {
  const screen = createBadgesScreen({ t, h, store: fakeStore({ progress }), app: {} });
  document.body.replaceChildren(screen.el);
};

beforeEach(() => setLang('en'));

describe('badges overview screen', () => {
  it('shows all 8 badges; earned ones with a date, missing ones with their condition', () => {
    mount({ jumps: 5, badges: { firstJump: '2026-10-01T10:00:00.000Z' } });
    expect(document.querySelectorAll('.badge-card')).toHaveLength(8);
    expect(document.querySelectorAll('.badge-card.is-earned')).toHaveLength(1);
    expect(document.querySelectorAll('.badge-card.is-missing')).toHaveLength(7);
    expect(document.querySelector('[data-badge="firstJump"]').textContent).toContain('2026');
    expect(
      document.querySelector('[data-badge="jumpMouse"] .badge-condition').textContent,
    ).not.toBe('');
  });

  it('the oxer and combination badges say that it must happen in a course ride up to the finish (German)', () => {
    setLang('de');
    mount();
    for (const id of ['oxerPro', 'comboPro']) {
      const condition = document.querySelector(`[data-badge="${id}"] .badge-condition`);
      expect(condition.textContent).toContain('im Parcours');
      expect(condition.textContent).toContain('Komm ins Ziel');
    }
  });
});
