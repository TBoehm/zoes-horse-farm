// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMoveInHorse, createStartHorse } from '../../../../domain/stable/horse-record.js';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { h } from '../../dom.js';
import { createMainMenuScreen } from '../../menu.js';
import { registerProfile } from './register.js';

const app = { register: vi.fn() };
registerProfile(app);

beforeEach(() => {
  registerAllStrings();
  setLang('en');
});

const greeting = (stable) => {
  const store = fakeStore({ stable });
  const { el } = createMainMenuScreen({ t, h, store, app: {} });
  return el.querySelector('[data-field="greeting"]').textContent;
};

describe('the greeting of the menu', () => {
  it('shows the stored name of the selected horse', () => {
    expect(
      greeting({ horses: { 1: createStartHorse({ name: 'Donner' }) }, selectedBox: 1 }),
    ).toContain('Donner');
  });

  it('shows the default name of the language for a horse without an own name', () => {
    const text = greeting({ horses: { 1: createStartHorse({ name: null }) }, selectedBox: 1 });
    expect(text).toContain('Flash');
    expect(t('horse.defaultName')).toBe('Flash');
    expect(text).not.toContain('Donner');
  });

  it('follows the selected box, not box 1', () => {
    const text = greeting({
      horses: {
        1: createStartHorse({ name: 'Blitz' }),
        3: { ...createMoveInHorse(3), name: 'Sturm' },
      },
      selectedBox: 3,
      metBoxes: [3],
    });
    expect(text).toContain('Sturm');
  });
});

const greetingOf = (store) =>
  createMainMenuScreen({ t, h, store, app: {} }).el.querySelector('[data-field="greeting"]');

describe('the main menu greeting', () => {
  it('names the selected horse', () => {
    const store = fakeStore();
    store.data.stable.horses[1] = { ...store.data.stable.horses[1], name: 'Blitz' };
    expect(greetingOf(store).textContent).toBe('Blitz is waiting for you!');
  });

  it('uses the default name of the selected horse without an own name, in the language', () => {
    const store = fakeStore({ stable: { selectedBox: 2 } });
    store.data.stable.horses[2] = { ...store.data.stable.horses[2], name: null };
    expect(greetingOf(store).textContent).toBe('Sunny is waiting for you!');
    setLang('de');
    expect(greetingOf(store).textContent).toBe('Sonne wartet auf dich!');
  });
});
