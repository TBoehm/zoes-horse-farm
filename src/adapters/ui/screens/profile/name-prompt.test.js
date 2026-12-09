// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { registerAllStrings } from '../../i18n/index.js';
import { h } from '../../dom.js';
import { setLang, t } from '../../i18n.js';
import { createNamePromptScreen } from './name-prompt.js';

registerAllStrings();

function setup() {
  const store = fakeStore();
  const app = { go: vi.fn() };
  const screen = createNamePromptScreen({ t, h, store, app });
  document.body.replaceChildren(screen.el);
  const input = document.querySelector('[data-field="horseName"]');
  const ok = document.querySelector('[data-action="ok"]');
  const type = (value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const submit = () =>
    document.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
  return { store, app, input, ok, type, submit };
}

beforeEach(() => setLang('en'));

describe('name question screen', () => {
  it('OK is off at the start, for blank and too long names, on for a valid one', () => {
    const { ok, type } = setup();
    expect(ok.disabled).toBe(true);
    type('   ');
    expect(ok.disabled).toBe(true);
    type('A'.repeat(17));
    expect(ok.disabled).toBe(true);
    type('  Sternchen  ');
    expect(ok.disabled).toBe(false);
  });

  it('submitting saves the trimmed name, marks the question as answered and goes on', () => {
    const { store, app, type, submit } = setup();
    type('  Sternchen  ');
    submit();
    expect(store.data.stable.horses[1].name).toBe('Sternchen');
    expect(store.data.stable.nameAnswered).toBe(true);
    // the controls help comes between the name question and the menu (rule 56)
    expect(app.go).toHaveBeenCalledWith('controlsHelp');
  });

  it('an invalid name is not saved and does not go on', () => {
    const { store, app, type, submit } = setup();
    type('   ');
    submit();
    expect(store.data.stable.nameAnswered).toBe(false);
    expect(app.go).not.toHaveBeenCalled();
  });

  it('skipping keeps the default name (no own name), counts as answered and goes on', () => {
    const { store, app } = setup();
    document.querySelector('[data-action="skip"]').dispatchEvent(new MouseEvent('click'));
    expect(store.data.stable.horses[1].name).toBeNull();
    expect(store.data.stable.nameAnswered).toBe(true);
    expect(app.go).toHaveBeenCalledWith('controlsHelp');
  });

  it('typing the language default name keeps it following the language (name stays empty)', () => {
    const { store, type, submit } = setup();
    type(t('horse.defaultName'));
    submit();
    expect(store.data.stable.horses[1].name).toBeNull();
    expect(store.data.stable.nameAnswered).toBe(true);
  });
});
