// @vitest-environment jsdom
// The stable screen wired together in jsdom: the REAL screen, stable service, memory store and stable
// scene (fake renderer), a fake engine. What the browser smoke tests used to prove through the page
// (flows of a screen, state after a language change, loss and restore) is proven here.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../../../../../tests/support/fake-canvas.js';
import { createFakeEngine } from '../../../../../tests/support/fake-engine.js';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { createSettingsService } from '../../../../application/settings-service.js';
import { BOXES } from '../../../../domain/stable/boxes.js';
import profileStrings from '../../i18n/profile.js';
import stableStrings from '../../i18n/stable.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang } from '../../i18n.js';
import { createTestSelection } from '../../../platform/test-selection.js';
import { TOOL_SPOTS, TOOLS } from '../../../../domain/stable/grooming.js';
import { TUNING } from '../../../../domain/sim/tuning.js';
import { createStableScreen } from './stable-screen.js';

const TEXTS = {
  de: { ...profileStrings.de, ...stableStrings.de },
  en: { ...profileStrings.en, ...stableStrings.en },
};
const defaultNameOf = (lang, box) => TEXTS[lang][BOXES[box - 1].defaults.nameKey];

beforeAll(() => {
  installFakeCanvas();
  registerAllStrings();
});

const horseRecord = (box, extra = {}) => ({
  name: null,
  size: BOXES[box - 1].defaults.size,
  coat: BOXES[box - 1].defaults.coat,
  marking: BOXES[box - 1].defaults.marking,
  ...extra,
});

/** A stable with a horse in each of the eight boxes (box 1 named "Blitz"). */
const fullStable = () => ({
  horses: Object.fromEntries(
    BOXES.map(({ box }) => [box, horseRecord(box, { name: box === 1 ? 'Blitz' : null })]),
  ),
  selectedBox: 1,
  caredCount: 0,
  metBoxes: [2, 3, 4, 5, 6, 7, 8],
  nameAnswered: true,
});

let screen;
let engine;
let ctx;
// the sounds the screen asks for: name -> spy
let sfx;

/** Opens the stable screen on a store with `stable` and the settings `settings`. */
async function open({ stable = fullStable(), settings = {}, entry = 'menu', facts } = {}) {
  const store = fakeStore({ stable, settings: { stableHelpSeen: true, ...settings } });
  engine = createFakeEngine();
  sfx = new Proxy({}, { get: (spies, name) => (spies[name] ??= vi.fn()) });
  ctx = {
    app: { current: 'stable', go: vi.fn(), layers: { overlay: document.createElement('div') } },
    store,
    settings: createSettingsService(store),
    services: { engine, audio: { sfx } },
    inputMode: { touch: false },
  };
  document.body.replaceChildren();
  screen = createStableScreen(ctx, { entry });
  document.body.append(screen.el);
  await Promise.resolve();
  await Promise.resolve();
  engine.step(3);
  if (facts) ctx.services.stableScreen.info().restart(entry, facts);
  return { info: () => ctx.services.stableScreen.info(), store, engine };
}

const press = (id) => {
  const el = document.querySelector(`[data-stable-button="${id}"]`);
  if (!el) throw new Error(`no button ${id}`);
  el.click();
  engine.step(2);
};
const choice = (name, value) =>
  document.querySelector(`[data-name="${name}"][data-value="${value}"]`);
const field = () => document.querySelector('[data-field="horseName"]');
const typeName = (value) => {
  field().value = value;
  field().dispatchEvent(new Event('input', { bubbles: true }));
};
const checkedIn = (name) =>
  [...document.querySelectorAll(`[data-name="${name}"][aria-checked="true"]`)].map(
    (n) => n.dataset.value,
  );
const saved = (box) => ctx.store.get('stable').horses[box];
const buttonIds = (info) => info().buttons.map((b) => b.id);

/** The close view in front of `box` (the entry "toStable" shows the selected box close up). */
const openClose = (info, box) => {
  info().restart('toStable', { selectedBox: box });
  engine.step(2);
};

beforeEach(() => setLang('en'));
afterEach(() => {
  screen?.destroy();
  screen = null;
});

describe('the stable screen in jsdom', () => {
  it('opens in the aisle in front of the selected box', async () => {
    const { info } = await open();
    expect(info().ready).toBe(true);
    expect(info().state).toMatchObject({ view: 'aisle', box: 1 });
    expect(info().names[0]).toBe('Blitz');
  });
});

describe('the editor "Look/Name" (STA-017)', () => {
  it('opens in front of every box with the looks and the name of that horse', async () => {
    const { info } = await open();
    for (const { box, defaults } of BOXES) {
      openClose(info, box);
      press('looks');
      expect(info().state.view, `box ${box}`).toBe('editor');
      expect(info().state.box).toBe(box);
      expect(field().value).toBe(box === 1 ? 'Blitz' : info().names[box - 1]);
      expect(checkedIn('size'), `box ${box} size`).toEqual([defaults.size]);
      expect(checkedIn('coat'), `box ${box} coat`).toEqual([defaults.coat]);
      expect(checkedIn('marking'), `box ${box} marking`).toEqual([defaults.marking]);
      press('editorBack');
    }
  });

  it('after a size choice and "Back" the close view shows the same box with the new size', async () => {
    const { info } = await open();
    openClose(info, 3);
    press('looks');
    choice('size', 'horse').click();
    engine.step(2);
    expect(saved(3).size).toBe('horse');
    press('editorBack');
    expect(info().state).toMatchObject({ view: 'close', box: 3 });
    expect(info().boxes[2].horse).toMatchObject({ size: 'horse' });
    expect(buttonIds(info)).toContain('looks');
  });
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Runs frames (and lets the promises of the runs settle) until the screen shows `view`. */
async function untilView(info, view) {
  for (let i = 0; i < 900 && info().state.view !== view; i += 1) {
    engine.step(1, 0.1);
    if (i % 10 === 0) await tick();
  }
}

const hint = () => document.querySelector('.stable-editor .field-hint');
const keydown = (target, key) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('the editor "Look/Name" changes', () => {
  /** Box 1 hungry and thirsty (selected), box 3 a pony. */
  const needyStable = () => {
    const stable = fullStable();
    stable.horses[1].needs = { hunger: true, thirst: true };
    return stable;
  };

  it('saves all four entries at once on a horse with open needs and on a pony', async () => {
    const { info } = await open({ stable: needyStable() });
    openClose(info, 1);
    expect(info().boxes[0].horse.open).toEqual(expect.arrayContaining(['hunger', 'thirst']));
    press('looks');
    typeName('Donner');
    choice('size', 'pony').click();
    choice('coat', 'black').click();
    choice('marking', 'none').click();
    expect(saved(1)).toMatchObject({
      name: 'Donner',
      size: 'pony',
      coat: 'black',
      marking: 'none',
    });
    // the needs stay as they were
    expect(info().boxes[0].horse.open).toEqual(expect.arrayContaining(['hunger', 'thirst']));
    press('editorBack');
    expect(info().state).toMatchObject({ view: 'close', box: 1 });
    openClose(info, 3);
    press('looks');
    expect(checkedIn('size')).toEqual([BOXES[2].defaults.size]);
    typeName('Wolke');
    choice('size', BOXES[2].defaults.size === 'pony' ? 'horse' : 'pony').click();
    choice('coat', 'chestnut').click();
    choice('marking', 'blaze').click();
    expect(saved(3)).toMatchObject({ name: 'Wolke', coat: 'chestnut', marking: 'blaze' });
    expect(saved(3).size).not.toBe(BOXES[2].defaults.size);
  });

  it('trims the name, takes 1 to 16 characters and keeps the last valid one for an invalid input', async () => {
    const { info } = await open();
    openClose(info, 1);
    press('looks');
    typeName('  Donner  ');
    expect(saved(1).name).toBe('Donner');
    typeName('1234567890123456');
    expect(saved(1).name).toBe('1234567890123456');
    expect(hint().hidden).toBe(true);
    typeName('x'.repeat(17));
    expect(hint().hidden).toBe(false);
    typeName('   ');
    expect(hint().hidden).toBe(false);
    expect(saved(1).name).toBe('1234567890123456');
    typeName('Donner');
    expect(saved(1).name).toBe('Donner');
    expect(hint().hidden).toBe(true);
    // an empty field at "Back": the browser blurs it first, the field shows the last name again
    typeName('');
    expect(hint().hidden).toBe(false);
    field().dispatchEvent(new Event('blur'));
    expect(field().value).toBe('Donner');
    expect(hint().hidden).toBe(true);
    press('editorBack');
    expect(saved(1).name).toBe('Donner');
    expect(info().names[0]).toBe('Donner');
  });

  it('the name that equals the default name of the language is no own name (all eight boxes)', async () => {
    const { info } = await open();
    for (const { box } of BOXES) {
      openClose(info, box);
      press('looks');
      typeName('Zed');
      expect(saved(box).name).toBe('Zed');
      typeName(defaultNameOf('en', box));
      expect(saved(box).name).toBeNull();
      if (box === 1) {
        // the start horse gets its own name back, which differs from the English default
        typeName('Blitz');
        expect(saved(box).name).toBe('Blitz');
      }
      press('editorBack');
    }
  });

  it('the default names follow the language and an own name stays', async () => {
    const { info } = await open();
    openClose(info, 4);
    press('looks');
    typeName('Wolke');
    press('editorBack');
    const expected = (lang) => [
      'Blitz',
      ...[2, 3, 4, 5, 6, 7, 8].map((b) => (b === 4 ? 'Wolke' : defaultNameOf(lang, b))),
    ];
    setLang('de');
    expect(info().names).toEqual(expected('de'));
    setLang('en');
    expect(info().names).toEqual(expected('en'));
  });

  it('the start horse without an own name is Flash in English and Blitz in German; the save keeps null', async () => {
    const stable = fullStable();
    stable.horses[1].name = null;
    const { info } = await open({ stable });
    expect(info().names[0]).toBe(TEXTS.en['horse.defaultName']);
    expect(TEXTS.en['horse.defaultName']).toBe('Flash');
    setLang('de');
    expect(info().names[0]).toBe(TEXTS.de['horse.defaultName']);
    expect(TEXTS.de['horse.defaultName']).toBe('Blitz');
    expect(saved(1).name).toBeNull();
  });

  it('an open editor shows the unchanged default name in the new language; an own name stays', async () => {
    const { info } = await open();
    openClose(info, 2);
    press('looks');
    expect(field().value).toBe('Sunny');
    expect(saved(2).name).toBeNull();
    setLang('de');
    expect(info().state.view).toBe('editor');
    expect(field().value).toBe('Sonne');
    expect(info().names[1]).toBe('Sonne');
    typeName('Wolke');
    expect(saved(2).name).toBe('Wolke');
    setLang('en');
    expect(info().names[1]).toBe('Wolke');
  });

  it('"Escape" from the focused name field returns to the close view of the same box', async () => {
    const { info } = await open();
    openClose(info, 3);
    press('looks');
    field().focus();
    keydown(field(), 'Escape');
    expect(info().state).toMatchObject({ view: 'close', box: 3 });
  });
});

/** The stable with only horse 1; box 2 is free and noted: the entry shows its move-in, then the editor. */
const moveInStable = () => ({
  horses: { 1: horseRecord(1, { name: 'Blitz' }) },
  selectedBox: 1,
  caredCount: 0,
  metBoxes: [2],
  nameAnswered: true,
});

async function openAfterMoveIn(options = {}) {
  const opened = await open({ stable: moveInStable(), ...options });
  opened.info().restart('menu', { pending: [2] });
  await untilView(opened.info, 'editor');
  return opened;
}

describe('the editor after a move-in', () => {
  it('shows the defaults of box 2 with only "Next" and no "Back"', async () => {
    const { info } = await openAfterMoveIn();
    expect(info().state).toMatchObject({ view: 'editor', box: 2 });
    expect(field().value).toBe('Sunny');
    expect(checkedIn('size')).toEqual(['pony']);
    expect(checkedIn('coat')).toEqual(['palomino']);
    expect(checkedIn('marking')).toEqual(['blaze']);
    expect(saved(2)).toMatchObject({ size: 'pony', coat: 'palomino', marking: 'blaze' });
    expect(buttonIds(info)).toContain('editorContinue');
    expect(buttonIds(info)).not.toContain('editorBack');
  });

  it('"Next" keeps the shown values of all four entries and closes the view', async () => {
    const { info } = await openAfterMoveIn();
    typeName('Wolke');
    choice('size', 'horse').click();
    choice('coat', 'grey').click();
    choice('marking', 'snip').click();
    press('editorContinue');
    expect(info().state.view).toBe('aisle');
    expect(saved(2)).toMatchObject({ name: 'Wolke', size: 'horse', coat: 'grey', marking: 'snip' });
    expect(info().names[1]).toBe('Wolke');
  });

  it('Escape acts like "Next", also from the name field', async () => {
    const { info } = await openAfterMoveIn();
    field().focus();
    keydown(field(), 'Escape');
    expect(info().state.view).toBe('aisle');
    expect(info().state.box).toBe(ctx.store.get('stable').selectedBox);
    expect(saved(2)).toBeTruthy();
  });

  it('an invalid name at "Next" is not taken: the default name stays', async () => {
    const { info } = await openAfterMoveIn();
    typeName('');
    press('editorContinue');
    expect(info().state.view).toBe('aisle');
    expect(saved(2).name).toBeNull();
    expect(info().names[1]).toBe('Sunny');
  });

  it('an invalid name at "Next" after a valid one: the last valid name stays', async () => {
    const { info } = await openAfterMoveIn();
    typeName('Wolke');
    typeName('x'.repeat(17));
    press('editorContinue');
    expect(saved(2).name).toBe('Wolke');
    expect(info().names[1]).toBe('Wolke');
  });

  it('later from the close view there is "Back" again and everything can be changed', async () => {
    const { info } = await openAfterMoveIn();
    press('editorContinue');
    openClose(info, 2);
    press('looks');
    expect(buttonIds(info)).toContain('editorBack');
    expect(buttonIds(info)).not.toContain('editorContinue');
    choice('coat', 'black').click();
    typeName('Wolke');
    expect(saved(2)).toMatchObject({ coat: 'black', name: 'Wolke' });
    press('editorBack');
    expect(info().state.view).toBe('close');
  });

  it('shows sizes and "Next" in German and English, also when the language changes while open', async () => {
    const { info } = await openAfterMoveIn({ settings: { lang: 'de' } });
    setLang('de');
    const labels = () => ({
      horse: choice('size', 'horse').textContent,
      pony: choice('size', 'pony').textContent,
      next: document.querySelector('[data-stable-button="editorContinue"]').textContent.trim(),
      size: document.querySelector('.setting-label').textContent,
    });
    expect(labels()).toEqual({ horse: 'Pferd', pony: 'Pony', next: 'Weiter', size: 'Größe' });
    setLang('en');
    expect(labels()).toEqual({ horse: 'Horse', pony: 'Pony', next: 'Next', size: 'Size' });
    // the language change does not turn the version around
    expect(buttonIds(info)).toContain('editorContinue');
    expect(buttonIds(info)).not.toContain('editorBack');
  });
});

// --- the selections (STA-016b) -------------------------------------------------------------------

const setContent = (info, name, content) =>
  info().testSelection(name, (deps) => createTestSelection(deps, content));
const logOf = (info, name) => info().testSelectionLog(name);
const sounds = (name) => sfx[name].mock.calls.length;
const idsOf = (info) => buttonIds(info).sort();
const button = (info, id) => info().buttons.find((b) => b.id === id);

/** Every pair of every tool done, except the curry comb on neck and shoulder. */
const NEARLY_CLEAN = Object.fromEntries(
  TOOLS.map((tool) => [
    tool,
    Object.fromEntries(
      TOOL_SPOTS[tool].map((spot) => [
        spot,
        tool === 'curry' && spot === 'neckShoulder' ? 0 : TUNING.stable.strokesPerSpot,
      ]),
    ),
  ]),
);

/** Opens the close view in front of box 1 (hungry, thirsty, sweaty after a ride). */
async function openRideStable(options = {}) {
  const stable = fullStable();
  stable.horses[1].needs = { hunger: true, thirst: true, sweaty: true, grooming: NEARLY_CLEAN };
  stable.horses[1].boxState = 'dirty';
  const opened = await open({ stable, ...options });
  openClose(opened.info, 1);
  return opened;
}

describe('the frame of the selections (R1 to R8)', () => {
  it('a selection replaces the seven buttons, the arrows and the tips; the hand is held after opening', async () => {
    const { info } = await openRideStable();
    setContent(info, 'feed', {
      buttons: [
        { id: 'hay', item: 'hay' },
        { id: 'water', item: 'water' },
        { id: 'greyed', disabled: true },
      ],
    });
    expect(button(info, 'feed').disabled, 'test content is available').toBe(false);
    expect(info().state).toMatchObject({ selection: null, held: 'hand' });
    press('feed');
    expect(idsOf(info)).toEqual(['back', 'greyed', 'hay', 'water']);
    for (const id of ['hay', 'water', 'greyed']) expect(button(info, id).rect).toBeDefined();
    expect(button(info, 'greyed').disabled).toBe(true);
    expect(button(info, 'hay').disabled).toBe(false);
    expect(info().state.held).toBe('hand');
    press('hay');
    expect(info().state.held).toBe('hay');
  });

  it('with a selection open the front of the box is cut away and the camera stays in the close view (R2)', async () => {
    const { info } = await openRideStable();
    setContent(info, 'feed', { buttons: [{ id: 'hay', item: 'hay' }] });
    press('feed');
    engine.stepSeconds(3);
    expect(info().state).toMatchObject({ view: 'close', selection: 'feed', box: 1 });
    expect(info().fronts[0]).toBe(false);
    for (const key of ['mouth', 'manger', 'trough', 'bedding']) {
      expect(info().anchors[key]?.visible, key).toBe(true);
    }
  });

  it('the arrows do nothing with a selection open; Back and Escape close it with the hand held again', async () => {
    const { info } = await openRideStable();
    setContent(info, 'feed', { buttons: [{ id: 'hay', item: 'hay' }] });
    press('feed');
    press('hay');
    keydown(window, 'ArrowRight');
    keydown(window, 'ArrowLeft');
    engine.step(2);
    expect(info().state).toMatchObject({ box: 1, selection: 'feed', held: 'hay' });
    press('back');
    expect(info().state).toMatchObject({ view: 'close', selection: null, held: 'hand' });
    expect(buttonIds(info)).toEqual(
      expect.arrayContaining(['feed', 'groom', 'pet', 'box', 'prev', 'next']),
    );
    press('feed');
    expect(info().state.held).toBe('hand');
    keydown(window, 'Escape');
    expect(info().state).toMatchObject({ view: 'close', selection: null, held: 'hand' });
  });

  it('asks for no music and the stable ambience', async () => {
    await openRideStable();
    expect(screen.music).toBe(false);
    expect(screen.ambience).toBe('stable');
  });
});

describe('the frame-rate display in every view (STA-024)', () => {
  const fpsEl = () => document.querySelector('[data-hud="fps"]');
  // 40 frames of 1/60 s: more than the half second of the first rate
  const measure = () => engine.step(40);

  it('shows a rate in the aisle, the close view, a selection, the ride choice, the editor and the tips', async () => {
    const { info } = await open({ settings: { showFps: true } });
    const shown = [];
    const check = (view, stateView = view) => {
      measure();
      expect(info().state.view, view).toBe(stateView);
      expect(fpsEl().hidden, `${view} hidden`).toBe(false);
      expect(fpsEl().textContent, `${view} text`).toMatch(/^\d+ fps/);
      // it has its own place in the window, not the empty default
      expect(fpsEl().style.left, `${view} place`).toMatch(/px$/);
      expect(fpsEl().style.top, `${view} place`).toMatch(/px$/);
      shown.push(view);
    };
    check('aisle');
    press('help');
    check('help');
    openClose(info, 1);
    check('close');
    press('feed');
    check('selection', 'close'); // the selection opens over the close view
    press('back');
    press('ride');
    check('rideChoice');
    press('back');
    press('looks');
    check('editor');
    expect(shown).toEqual(['aisle', 'help', 'close', 'selection', 'rideChoice', 'editor']);
  });

  it('is hidden in every view when the setting is off', async () => {
    const { info } = await open({ settings: { showFps: false } });
    measure();
    expect(fpsEl().hidden).toBe(true);
    press('help');
    measure();
    expect(info().state.view).toBe('help');
    expect(fpsEl().hidden).toBe(true);
  });
});

describe('the care path with test content (W6 to W9, W13)', () => {
  it('feeding, grooming and mucking out change the needs, the box and the save', async () => {
    const { info } = await openRideStable();
    setContent(info, 'feed', {
      buttons: [
        { id: 'hay', action: { type: 'feed', food: 'hay' } },
        { id: 'water', action: { type: 'water' } },
      ],
    });
    const needs = () =>
      [...document.querySelectorAll('.stable-needs [data-need]')].map((e) => e.dataset.need);
    const box1 = () => engine.stable.boxInfo(1);
    expect(needs()).toEqual(expect.arrayContaining(['hunger', 'thirst', 'sweaty']));
    expect(box1()).toMatchObject({ hay: false, water: false, state: 'dirty' });
    press('feed');
    press('hay');
    expect(needs()).not.toContain('hunger');
    expect(box1().hay).toBe(true);
    press('water');
    expect(needs()).not.toContain('thirst');
    expect(box1()).toMatchObject({ hay: true, water: true });
    expect(info().state.selection).toBe('feed');
    press('back');
    // grooming: the last spot is done, the need goes
    setContent(info, 'groom', {
      buttons: [
        { id: 'curry', action: { type: 'groomSpot', tool: 'curry', spot: 'neckShoulder' } },
      ],
    });
    expect(needs()).toContain('grooming');
    press('groom');
    press('curry');
    expect(needs()).toEqual(['sweaty']);
    press('back');
    // mucking out
    setContent(info, 'box', { buttons: [{ id: 'fork', action: { type: 'muckOut' } }] });
    press('box');
    press('fork');
    expect(box1().state).toBe('mucked');
    // the save has what the display shows
    expect(saved(1).needs).toMatchObject({
      hunger: false,
      thirst: false,
      grooming: null,
      sweaty: true,
    });
    expect(saved(1).boxState).toBe('mucked');
  });

  it('the satisfied reaction follows the last need, comes on its own, and new horses change nothing in the view', async () => {
    const { info } = await openRideStable();
    setContent(info, 'feed', {
      buttons: [
        { id: 'hay', answer: { reaction: 'eats', cared: true, newHorses: [7] } },
        { id: 'content', content: true },
      ],
    });
    press('feed');
    press('hay');
    engine.stepSeconds(10);
    // W7: the reaction of the action first, then the satisfied one with a snort and a whinny
    expect([sounds('chew'), sounds('snort'), sounds('whinny')]).toEqual([1, 1, 1]);
    // W13: the new horse changes nothing in the view; the next tap works
    expect(info().state).toMatchObject({ view: 'close', selection: 'feed', held: 'hand' });
    press('hay');
    engine.stepSeconds(10);
    expect([sounds('chew'), sounds('whinny')]).toEqual([2, 2]);
    // W9: the satisfied reaction on its own, and its end is reported once
    press('content');
    engine.stepSeconds(10);
    expect(sounds('whinny')).toBe(3);
    expect(logOf(info, 'feed').contentDone).toBe(1);
  });

  it('after the wash the satisfied reaction comes only when the run is over (W8)', async () => {
    const { info } = await openRideStable();
    setContent(info, 'afterRide', {
      buttons: [
        { id: 'wash', run: 'wash', answer: { reaction: 'washStart', cared: true, newHorses: [] } },
      ],
    });
    press('afterRide');
    press('wash');
    expect(info().state.run).toBe('wash');
    // no satisfied reaction while the run goes on
    let steps = 0;
    while (info().state.run !== null && steps < 400) {
      expect(sounds('whinny')).toBe(0);
      engine.step(1, 0.1);
      if (steps % 10 === 0) await tick();
      steps += 1;
    }
    await tick();
    expect(info().state.run).toBeNull();
    engine.stepSeconds(10);
    expect(sounds('whinny')).toBe(1);
    expect(sounds('water')).toBeGreaterThan(0);
    expect(logOf(info, 'afterRide').runs).toEqual([{ kind: 'wash', cancelled: false }]);
  });
});

describe('the feeding place (STA-032b)', () => {
  it('walks out, shows the choice at the trough, gives the portion on a pick and closes the selection', async () => {
    const { info } = await openRideStable();
    press('feed');
    press('feedStand');
    expect(info().state).toMatchObject({ run: 'feedWalk', feed: 'out', selection: 'feed' });
    let steps = 0;
    while (info().state.feed !== 'choice' && steps < 1500) {
      engine.step(1, 0.1);
      steps += 1;
    }
    expect(info().state.feed).toBe('choice');
    expect(idsOf(info)).toEqual(expect.arrayContaining(['oats', 'muesli', 'pellets']));
    expect(info().boxes[0].horse.boost).toBe(false);
    press('muesli');
    expect(info().state.feed).toBe('eat');
    await tick();
    expect(info().boxes[0].horse.boost).toBe(true);
    steps = 0;
    while (info().state.run !== null && steps < 3000) {
      engine.step(1, 0.1);
      if (steps % 10 === 0) await tick();
      steps += 1;
    }
    await tick();
    expect(info().state).toMatchObject({ view: 'close', selection: null, run: null, feed: null });
  });
});

describe('the feeding place, ending and repeating (STA-032b)', () => {
  it('"Back" at the trough ends the walk and leaves the portion not given', async () => {
    const { info } = await openRideStable();
    press('feed');
    press('feedStand');
    let steps = 0;
    while (info().state.feed !== 'choice' && steps < 1500) {
      engine.step(1, 0.1);
      steps += 1;
    }
    press('back');
    await tick();
    expect(info().state).toMatchObject({ view: 'close', selection: null, run: null, feed: null });
    expect(info().boxes[0].horse.boost).toBe(false);
  });

  it('a horse with a portion shows only a reaction: no walk, a snort', async () => {
    const { info } = await openRideStable();
    press('feed');
    press('feedStand');
    let steps = 0;
    while (info().state.feed !== 'choice' && steps < 1500) {
      engine.step(1, 0.1);
      steps += 1;
    }
    press('oats');
    steps = 0;
    while (info().state.run !== null && steps < 3000) {
      engine.step(1, 0.1);
      if (steps % 10 === 0) await tick();
      steps += 1;
    }
    await tick();
    expect(info().boxes[0].horse.boost).toBe(true);
    press('feed');
    const before = sounds('snort');
    const saveBefore = structuredClone(ctx.store.get('stable'));
    press('feedStand');
    expect(info().state).toMatchObject({ selection: 'feed', run: null, feed: null });
    engine.stepSeconds(2);
    expect(sounds('snort')).toBeGreaterThan(before);
    // only the reaction was shown: the save is the same as before the tap
    expect(info().boxes[0].horse.boost).toBe(true);
    expect(saveBefore).toEqual(ctx.store.get('stable'));
  });
});

describe('the feeding place and a lost picture (STA-032b, rule 10)', () => {
  it('a loss while the horse eats ends the walk like "Back"; the portion stays given', async () => {
    const { info } = await openRideStable();
    press('feed');
    press('feedStand');
    let steps = 0;
    while (info().state.feed !== 'choice' && steps < 1500) {
      engine.step(1, 0.1);
      steps += 1;
    }
    press('pellets');
    expect(info().state.feed).toBe('eat');
    engine.loseContext();
    await tick();
    expect(info().state).toMatchObject({ view: 'close', selection: null, run: null, feed: null });
    expect(info().boxes[0].horse.boost).toBe(true);
    engine.restoreContext();
    await tick();
    engine.stepSeconds(2);
    expect(info().state).toMatchObject({ view: 'close', selection: null, run: null });
    expect(info().boxes[0].horse.boost).toBe(true);
  });

  it('a loss on the way out ends the walk and gives nothing', async () => {
    const { info } = await openRideStable();
    press('feed');
    press('feedStand');
    engine.step(20, 0.1);
    expect(info().state.run).toBe('feedWalk');
    engine.loseContext();
    await tick();
    expect(info().state).toMatchObject({ selection: null, run: null, feed: null });
    expect(info().boxes[0].horse.boost).toBe(false);
  });
});

describe('a lost picture with a selection (A1 to A3)', () => {
  const WASH = {
    id: 'wash',
    run: 'wash',
    answer: { reaction: 'washStart', cared: true, newHorses: [] },
  };

  it('an open selection stays open and works after the restore', async () => {
    const { info } = await openRideStable();
    setContent(info, 'groom', { buttons: TOOLS.map((id) => ({ id, item: id })) });
    press('groom');
    engine.loseContext();
    expect(info().lost).toBe(true);
    engine.restoreContext();
    engine.step(2);
    expect(info().lost).toBe(false);
    expect(info().state).toMatchObject({ view: 'close', box: 1, selection: 'groom' });
    for (const tool of TOOLS) expect(buttonIds(info)).toContain(tool);
    press('dandy');
    expect(info().state.held).toBe('dandy');
  });

  it('a run that ends with the loss gives the satisfied reaction only after the restore', async () => {
    const { info } = await openRideStable();
    setContent(info, 'afterRide', { buttons: [WASH], endRunOnLost: true });
    press('afterRide');
    press('wash');
    expect(info().state.run).toBe('wash');
    engine.loseContext();
    await tick();
    expect(info().state).toMatchObject({ view: 'close', selection: null, run: null });
    expect(logOf(info, 'afterRide').messages).toContain('lost');
    engine.stepSeconds(10);
    expect(sounds('whinny')).toBe(0);
    engine.restoreContext();
    await tick();
    engine.stepSeconds(10);
    expect(sounds('whinny')).toBe(1);
    const { messages } = logOf(info, 'afterRide');
    expect(messages).toContain('restored');
    expect(messages.indexOf('restored')).toBeGreaterThan(messages.indexOf('lost'));
  });

  it('without endRunOnLost the loss changes nothing in the flow; the run ends by itself', async () => {
    const { info } = await openRideStable();
    setContent(info, 'afterRide', { buttons: [WASH], endRunOnLost: false });
    press('afterRide');
    press('wash');
    expect(info().state.run).toBe('wash');
    engine.loseContext();
    expect(info().state).toMatchObject({ view: 'close', selection: 'afterRide', run: 'wash' });
    engine.restoreContext();
    await untilRunEnds(info);
    expect(info().state.run).toBeNull();
    expect(logOf(info, 'afterRide').runs).toHaveLength(1);
  });
});

async function untilRunEnds(info) {
  for (let i = 0; i < 400 && info().state.run !== null; i += 1) {
    engine.step(1, 0.1);
    if (i % 10 === 0) await tick();
  }
  await tick();
}

describe('the symbol strokes of the game', () => {
  it('a press in the picture ends a running stroke at once (G3)', async () => {
    const { info } = await openRideStable();
    press('pet');
    expect(info().ghostBusy, 'the stroke of the button "Pet" runs').toBe(true);
    const stage = document.querySelector('.stable-stage');
    stage.setPointerCapture = () => {};
    stage.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        clientX: 100,
        clientY: 100,
      }),
    );
    expect(info().ghostBusy).toBe(false);
  });
});

describe('the pasture with the real scene (STA-033b)', () => {
  // the end of a pass reaches the screen through a promise
  const afterPass = async () => {
    for (let i = 0; i < 4; i += 1) await Promise.resolve();
    engine.step(2);
  };

  it('leads a horse out of the close view to the pasture view and brings it back by a tap', async () => {
    const { info, store } = await open();
    openClose(info, 3);
    press('toPasture');
    expect(info().state).toMatchObject({ view: 'close', run: 'turnOut' });
    expect(store.get('stable').horses[3].place).toBe('pasture');
    engine.stepSeconds(12);
    await afterPass();
    expect(info().passes).toEqual([]);
    expect(info().state).toMatchObject({ view: 'pasture', run: null });
    expect(info().outside).toEqual([3]);
    expect(info().pastureButtons).toEqual([{ box: 3, status: 'idle' }]);
    expect(document.querySelectorAll('[data-stable-button="pastureHorse3"]')).toHaveLength(1);
    press('pastureHorse3');
    expect(info().state.bring).toEqual({ current: 3, queue: [] });
    engine.stepSeconds(14);
    await afterPass();
    expect(info().outside).toEqual([]);
    expect(info().state).toMatchObject({ view: 'pasture', bring: { current: null, queue: [] } });
    expect(document.querySelectorAll('[data-stable-button^="pastureHorse"]')).toHaveLength(0);
  });

  it('brings a horse in at its empty box and opens the close view', async () => {
    const stable = fullStable();
    stable.horses[3] = { ...stable.horses[3], place: 'pasture' };
    stable.selectedBox = 3;
    const { info } = await open({ stable });
    expect(info().state).toMatchObject({ view: 'aisle', box: 3 });
    press('bringIn');
    engine.stepSeconds(14);
    await afterPass();
    expect(info().state).toMatchObject({ view: 'close', box: 3, run: null });
  });
});
