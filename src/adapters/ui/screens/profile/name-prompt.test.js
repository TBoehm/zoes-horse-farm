// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { roleOf } from '../../../../../tests/support/button-roles.js';
import { h } from '../../dom.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { createNamePromptScreen } from './name-prompt.js';

registerAllStrings();
setLang('en');

const setup = () => {
  const store = fakeStore();
  const app = { go: vi.fn() };
  return { screen: createNamePromptScreen({ t, h, store, app }), app };
};

describe('name question', () => {
  it('wants the menu music and no stable ambience', () => {
    const { screen } = setup();
    expect(screen.music).toBe(true);
    expect(screen.ambience).toBeUndefined();
  });

  it('draws "OK" positive and "Skip" outlined (rule 57)', () => {
    const { screen } = setup();
    expect(roleOf(screen.el, '[data-action="ok"]')).toBe('positive');
    expect(roleOf(screen.el, '[data-action="skip"]')).toBe('neutral');
  });

  it('"Skip" goes on without a name', () => {
    const { screen, app } = setup();
    screen.el
      .querySelector('[data-action="skip"]')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(app.go).toHaveBeenCalledTimes(1);
  });
});
