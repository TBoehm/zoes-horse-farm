// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { h } from '../../dom.js';
import { createMainMenuScreen } from '../../menu.js';
import { registerProfile } from './register.js';

registerProfile({ register: () => {} });

beforeEach(() => {
  registerAllStrings();
  setLang('en');
});

const greeting = (store) =>
  createMainMenuScreen({ t, h, store, app: {} }).el.querySelector('[data-field="greeting"]');

describe('the main menu greeting', () => {
  it('names the selected horse', () => {
    const store = fakeStore();
    store.data.stable.horses[1] = { ...store.data.stable.horses[1], name: 'Blitz' };
    expect(greeting(store).textContent).toBe('Blitz is waiting for you!');
  });

  it('uses the default name of the selected horse without an own name, in the language', () => {
    const store = fakeStore({ stable: { selectedBox: 2 } });
    store.data.stable.horses[2] = { ...store.data.stable.horses[2], name: null };
    expect(greeting(store).textContent).toBe('Sunny is waiting for you!');
    setLang('de');
    expect(greeting(store).textContent).toBe('Sonne wartet auf dich!');
  });
});
