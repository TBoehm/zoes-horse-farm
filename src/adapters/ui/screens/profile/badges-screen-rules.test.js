// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { roleOf } from '../../../../../tests/support/button-roles.js';
import { h } from '../../dom.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { createBadgesScreen } from './badges-screen.js';

registerAllStrings();
setLang('en');

describe('badges screen', () => {
  it('wants the menu music and no stable ambience, "Back" goes to the menu, outlined', () => {
    const app = { go: vi.fn() };
    const screen = createBadgesScreen({ t, h, store: fakeStore(), app });
    expect(screen.music).toBe(true);
    expect(screen.ambience).toBeUndefined();
    expect(roleOf(screen.el, '[data-action="back"]')).toBe('neutral');
    screen.el
      .querySelector('[data-action="back"]')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(app.go).toHaveBeenCalledWith('menu');
  });
});
