// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang } from '../../i18n.js';
import { ACTION_IDS, stableLayout } from './stable-layout.js';
import {
  createButtonRegistry,
  createButtonSlot,
  createStableHud,
  hudPlan,
  layoutViewOf,
  NEED_ICON,
} from './stable-hud.js';

beforeEach(() => {
  registerAllStrings();
  setLang('en');
  document.body.replaceChildren();
});

const state = (view, extra = {}) => ({ view, box: 3, selection: null, run: null, ...extra });
const ALL = { occupied: [1, 2, 3, 4], available: {} };
const ids = (plan) => plan.buttons.map((b) => b.id);
const byId = (plan, id) => plan.buttons.find((b) => b.id === id);

describe('layoutViewOf', () => {
  it('a close view with a selection is "selection", every other state keeps its view (R2)', () => {
    expect(layoutViewOf(state('close', { selection: 'feed' }))).toBe('selection');
    expect(layoutViewOf(state('close'))).toBe('close');
    expect(layoutViewOf(state('aisle'))).toBe('aisle');
    expect(layoutViewOf(state('editor'))).toBe('editor');
  });
});

describe('hudPlan: the pasture (STA-033b)', () => {
  it('aisle: "Bring in" only in front of the box of a horse that is outside', () => {
    expect(ids(hudPlan({ state: state('aisle'), ...ALL, outside: [5] }))).not.toContain('bringIn');
    const plan = hudPlan({ state: state('aisle'), ...ALL, outside: [3, 5] });
    expect(ids(plan)).toEqual(['back', 'pastureOpen', 'bringIn', 'prev', 'next']);
    expect(byId(plan, 'bringIn').disabled).toBe(false);
  });

  it('aisle: while a horse is fetched in only "back" stays', () => {
    const plan = hudPlan({ state: state('aisle', { run: 'bringIn' }), ...ALL, outside: [3] });
    expect(ids(plan)).toEqual(['back']);
    expect(plan.strip).toBe(false);
  });

  it('pasture view: "back", the place of "?" and the strip of the name buttons; no name, no needs', () => {
    const plan = hudPlan({ state: state('pasture'), ...ALL });
    expect(ids(plan)).toEqual(['back']);
    expect([plan.helpPlace, plan.strip, plan.name, plan.needs]).toEqual([true, true, false, false]);
  });

  it('close view: "To the pasture" is the eighth button and is never greyed out', () => {
    const plan = hudPlan({ state: state('close'), ...ALL });
    expect(ids(plan)).toContain('toPasture');
    expect(byId(plan, 'toPasture').disabled).toBe(false);
    expect(byId(plan, 'toPasture').icon).toBe('action-toPasture');
    expect(byId(plan, 'toPasture').labelKey).toBe('stable.action.toPasture');
  });

  it('close view: while the horse goes out only "back" stays', () => {
    const plan = hudPlan({ state: state('close', { run: 'turnOut' }), ...ALL });
    expect(ids(plan)).toEqual(['back']);
    expect(plan.strip).toBe(false);
  });
});

describe('hudPlan: which buttons each view shows', () => {
  it('aisle: back, "Pasture" and the two arrows, the place of "?"; no actions', () => {
    const plan = hudPlan({ state: state('aisle'), ...ALL });
    expect(ids(plan)).toEqual(['back', 'pastureOpen', 'prev', 'next']);
    expect(plan.helpPlace).toBe(true);
    expect(plan.name).toBe(false);
  });

  it('aisle: the arrow at the end of the row is greyed out (boxes 1 and 8), others are not', () => {
    const first = hudPlan({ state: state('aisle', { box: 1 }), ...ALL });
    expect(byId(first, 'prev').disabled).toBe(true);
    expect(byId(first, 'next').disabled).toBe(false);
    const last = hudPlan({ state: state('aisle', { box: 8 }), ...ALL });
    expect(byId(last, 'next').disabled).toBe(true);
    expect(byId(last, 'prev').disabled).toBe(false);
  });

  it('aisle: the arrows also go to free boxes', () => {
    const plan = hudPlan({ state: state('aisle', { box: 4 }), occupied: [1, 4], available: {} });
    expect(byId(plan, 'next').disabled).toBe(false);
    expect(byId(plan, 'prev').disabled).toBe(false);
  });

  it('close: back, arrows, all seven actions; name and need symbols', () => {
    const plan = hudPlan({ state: state('close'), ...ALL });
    expect(ids(plan)).toEqual(['back', 'prev', 'next', ...ACTION_IDS]);
    expect(plan.name).toBe(true);
    expect(plan.needs).toBe(true);
    expect(plan.helpPlace).toBe(true);
  });

  it('close: the arrows skip free boxes; none left means greyed out', () => {
    const plan = hudPlan({ state: state('close', { box: 3 }), occupied: [1, 3, 6], available: {} });
    expect(byId(plan, 'prev').disabled).toBe(false);
    expect(byId(plan, 'next').disabled).toBe(false);
    const only = hudPlan({ state: state('close', { box: 1 }), occupied: [1], available: {} });
    expect(byId(only, 'prev').disabled).toBe(true);
    expect(byId(only, 'next').disabled).toBe(true);
  });

  it('close: a selection that reports "not available" is greyed out; pet, looks and ride never', () => {
    const none = hudPlan({ state: state('close'), occupied: [1], available: {} });
    for (const id of ['feed', 'groom', 'box', 'afterRide'])
      expect(byId(none, id).disabled, id).toBe(true);
    for (const id of ['pet', 'looks', 'ride']) expect(byId(none, id).disabled, id).toBe(false);
    const some = hudPlan({
      state: state('close'),
      occupied: [1],
      available: { feed: true, groom: false, box: true, afterRide: false },
    });
    expect(byId(some, 'feed').disabled).toBe(false);
    expect(byId(some, 'groom').disabled).toBe(true);
    expect(byId(some, 'box').disabled).toBe(false);
  });

  it('ride is the green button, back is the light one', () => {
    const plan = hudPlan({ state: state('close'), ...ALL });
    expect(byId(plan, 'ride').variant).toBe('ride');
    expect(byId(plan, 'back').variant).toBe('back');
    expect(byId(plan, 'pet').variant).toBe('plain');
  });

  it('every button has an icon and a label key', () => {
    const plan = hudPlan({ state: state('close'), ...ALL });
    for (const b of plan.buttons) {
      expect(b.icon, b.id).toBeTruthy();
      expect(b.labelKey, b.id).toBeTruthy();
    }
  });

  it.each(['feed', 'box', 'afterRide'])(
    'close with the open selection %s: only back; name and needs stay, no arrows, no "?"',
    (selection) => {
      const plan = hudPlan({ state: state('close', { selection }), ...ALL });
      expect(ids(plan)).toEqual(['back']);
      expect(plan.name).toBe(true);
      expect(plan.needs).toBe(true);
      expect(plan.helpPlace).toBe(false);
    },
  );

  it('rideChoice: only back, name and needs stay, no place for "?"', () => {
    const plan = hudPlan({ state: state('rideChoice'), ...ALL });
    expect(ids(plan)).toEqual(['back']);
    expect(plan.name).toBe(true);
    expect(plan.helpPlace).toBe(false);
  });

  it.each(['tackUp', 'leadOut'])(
    '%s (STA-030): only back, name and needs, the strip, no "?"',
    (view) => {
      const plan = hudPlan({ state: state(view), ...ALL });
      expect(ids(plan)).toEqual(['back']);
      expect(plan.name).toBe(true);
      expect(plan.needs).toBe(true);
      expect(plan.helpPlace).toBe(false);
      expect(plan.strip).toBe(true);
    },
  );

  it.each(['editor', 'moveIn', 'help'])(
    '%s: the stable shows no button, no name and no place for "?"',
    (view) => {
      const plan = hudPlan({ state: state(view), ...ALL });
      expect(plan).toEqual({
        buttons: [],
        name: false,
        needs: false,
        helpPlace: false,
        strip: false,
      });
    },
  );

  it('a run state without a selection (test entry) shows only back, name and needs', () => {
    const plan = hudPlan({ state: state('close', { run: 'wash', selection: null }), ...ALL });
    expect(plan.buttons.map((b) => b.id)).toEqual(['back']);
    expect(plan.name).toBe(true);
    expect(plan.needs).toBe(true);
    expect(plan.helpPlace).toBe(false);
  });

  it('a run of a selection shows only back, name and needs, and no strip (D4)', () => {
    const plan = hudPlan({
      state: state('close', { run: 'wash', selection: 'afterRide' }),
      ...ALL,
    });
    expect(plan.buttons.map((b) => b.id)).toEqual(['back']);
    expect(plan.buttons[0].disabled).toBe(false);
    expect(plan.name).toBe(true);
    expect(plan.needs).toBe(true);
    expect(plan.helpPlace).toBe(false);
    expect(plan.strip).toBe(false);
  });

  it('the walk to the feeding place shows the strip only at the trough (STA-032b)', () => {
    const strip = (feed) =>
      hudPlan({
        state: state('close', { run: 'feedWalk', selection: 'feed', feed }),
        ...ALL,
      });
    for (const feed of ['out', 'eat', 'back']) expect(strip(feed).strip, feed).toBe(false);
    const choice = strip('choice');
    expect(choice.strip).toBe(true);
    expect(choice.buttons.map((b) => b.id)).toEqual(['back']);
    expect(choice.name).toBe(true);
  });

  it.each([
    ['rideChoice', null, null],
    ['close', 'afterRide', null],
  ])('%s with selection %s and no run keeps the strip', (view, selection, run) => {
    expect(hudPlan({ state: state(view, { selection, run }), ...ALL }).strip).toBe(true);
  });

  it.each([['aisle'], ['close']])('%s without a selection has no strip', (view) => {
    expect(hudPlan({ state: state(view), ...ALL }).strip).toBe(false);
  });
});

describe('hudPlan: the walk round the horse while grooming (STA-031)', () => {
  const groom = (extra = {}) =>
    hudPlan({ state: state('close', { selection: 'groom', ...extra }), ...ALL });

  it('an open groom selection shows back and the two turn buttons, never greyed out', () => {
    const plan = groom();
    expect(ids(plan)).toEqual(['back', 'orbitLeft', 'orbitRight']);
    for (const id of ['orbitLeft', 'orbitRight']) {
      const b = byId(plan, id);
      expect(b.variant).toBe('arrow');
      expect(b.disabled).toBe(false);
      expect(b.icon).toBe(id);
      expect(b.labelKey).toBe(`stable.${id}`);
    }
    expect(plan.strip).toBe(true);
    expect(plan.helpPlace).toBe(false);
  });

  it('the other selections and a run show no turn buttons', () => {
    for (const selection of ['feed', 'box', 'afterRide']) {
      expect(ids(hudPlan({ state: state('close', { selection }), ...ALL })), selection).toEqual([
        'back',
      ]);
    }
    expect(ids(groom({ run: { kind: 'wash' } }))).toEqual(['back']);
  });
});

describe('need icons', () => {
  it('has an icon id for each of the four needs', () => {
    expect(Object.keys(NEED_ICON).sort()).toEqual(['grooming', 'hunger', 'sweaty', 'thirst']);
  });
});

describe('createButtonSlot', () => {
  const make = () => {
    const container = document.createElement('div');
    document.body.append(container);
    const registry = createButtonRegistry();
    return { container, registry, slot: createButtonSlot(container, registry) };
  };

  it('throws without an id', () => {
    const { slot } = make();
    expect(() => slot.add({ icon: 'hand', labelKey: 'stable.action.pet', onTap() {} })).toThrow(
      /id/,
    );
  });

  it('adds a button with icon and label that calls onTap', () => {
    const { slot, container } = make();
    const onTap = vi.fn();
    const btn = slot.add({ id: 'x', icon: 'hand', labelKey: 'stable.action.pet', onTap });
    expect(container.contains(btn.el)).toBe(true);
    expect(btn.el.textContent).toContain('Pet');
    expect(btn.el.querySelector('svg')).not.toBeNull();
    btn.el.click();
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('a greyed-out button stays focusable and in place, is marked and ignores taps', () => {
    const { slot } = make();
    const onTap = vi.fn();
    const btn = slot.add({
      id: 'x',
      icon: 'hand',
      labelKey: 'stable.action.pet',
      onTap,
      disabled: true,
    });
    expect(btn.el.getAttribute('aria-disabled')).toBe('true');
    expect(btn.el.disabled).toBe(false);
    expect(btn.el.classList.contains('is-disabled')).toBe(true);
    btn.el.click();
    expect(onTap).not.toHaveBeenCalled();
    btn.setDisabled(false);
    expect(btn.el.getAttribute('aria-disabled')).toBe('false');
    btn.el.click();
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('the registry lists every button of the slot with its id and state', () => {
    const { slot, registry } = make();
    slot.add({ id: 'a', icon: 'hand', labelKey: 'stable.action.pet', onTap() {} });
    const b = slot.add({
      id: 'b',
      icon: 'hand',
      labelKey: 'stable.action.feed',
      onTap() {},
      disabled: true,
    });
    expect(registry.list().map((e) => e.id)).toEqual(['a', 'b']);
    expect(registry.list()[1].el.getAttribute('aria-disabled')).toBe('true');
    b.remove();
    expect(registry.list().map((e) => e.id)).toEqual(['a']);
  });

  it('a duplicate id throws (a button is never listed twice)', () => {
    const { slot } = make();
    slot.add({ id: 'a', icon: 'hand', labelKey: 'stable.action.pet', onTap() {} });
    expect(() =>
      slot.add({ id: 'a', icon: 'hand', labelKey: 'stable.action.pet', onTap() {} }),
    ).toThrow(/a/);
  });

  it('register lists an existing element by id and clear unregisters it again', () => {
    const { slot, registry } = make();
    const el = document.createElement('button');
    slot.register('coat-bay', el);
    expect(registry.list().map((e) => e.id)).toEqual(['coat-bay']);
    expect(() => slot.register('coat-bay', el)).toThrow(/coat-bay/);
    expect(() => slot.register('', el)).toThrow(/id/);
    slot.clear();
    expect(registry.list()).toEqual([]);
  });

  it('a pointer click releases the focus, a keyboard activation keeps it', () => {
    const { slot } = make();
    const btn = slot.add({ id: 'a', icon: 'hand', labelKey: 'stable.action.pet', onTap() {} });
    btn.el.focus();
    btn.el.dispatchEvent(new MouseEvent('click', { detail: 0 }));
    expect(document.activeElement).toBe(btn.el);
    btn.el.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(document.activeElement).not.toBe(btn.el);
  });

  it('clear removes all buttons of the slot only', () => {
    const { slot, registry } = make();
    slot.add({ id: 'a', icon: 'hand', labelKey: 'stable.action.pet', onTap() {} });
    const other = createButtonSlot(document.createElement('div'), registry);
    other.add({ id: 'z', icon: 'hand', labelKey: 'stable.action.pet', onTap() {} });
    slot.clear();
    expect(registry.list().map((e) => e.id)).toEqual(['z']);
  });

  it('relabel writes the texts again after a language change', () => {
    const { slot } = make();
    const btn = slot.add({ id: 'a', icon: 'hand', labelKey: 'stable.action.pet', onTap() {} });
    setLang('de');
    slot.relabel();
    expect(btn.el.textContent).toContain('Streicheln');
  });
});

describe('createStableHud', () => {
  const makeHud = (extra = {}) => {
    const root = document.createElement('div');
    document.body.append(root);
    const calls = [];
    const hud = createStableHud({
      root,
      onBack: () => calls.push(['back']),
      onArrow: (dir) => calls.push(['arrow', dir]),
      onAction: (id) => calls.push(['action', id]),
      ...extra,
    });
    return { root, hud, calls };
  };
  const visible = (hud) =>
    hud.registry
      .list()
      .filter((e) => !e.el.hidden)
      .map((e) => e.id);

  it('shows the buttons of the plan and hides the others', () => {
    const { hud } = makeHud();
    hud.render({ state: state('close'), ...ALL, layout: null });
    expect(visible(hud)).toEqual(['back', 'prev', 'next', ...ACTION_IDS]);
    hud.render({ state: state('editor'), ...ALL, layout: null });
    expect(visible(hud)).toEqual([]);
    hud.render({ state: state('aisle'), ...ALL, layout: null });
    expect(visible(hud)).toEqual(['back', 'prev', 'next', 'pastureOpen']);
  });

  it('hides the strip of the selection while a run goes on and shows it again after', () => {
    const { hud } = makeHud();
    const strip = () => hud.el.querySelector('[data-slot="strip"]');
    hud.render({ state: state('close', { selection: 'afterRide' }), ...ALL, layout: null });
    expect(strip().hidden).toBe(false);
    hud.render({
      state: state('close', { selection: 'afterRide', run: 'wash' }),
      ...ALL,
      layout: null,
    });
    expect(strip().hidden).toBe(true);
    hud.render({ state: state('close', { selection: 'afterRide' }), ...ALL, layout: null });
    expect(strip().hidden).toBe(false);
  });

  it('shows the symbol of the concentrate feed beside the name, and no need symbol for it', () => {
    const { hud } = makeHud();
    const nameEl = () => hud.el.querySelector('[data-field="stableName"]');
    hud.render({ state: state('close'), ...ALL, layout: null, name: 'Blitz', boost: true });
    expect(nameEl().textContent).toBe('Blitz');
    expect(nameEl().querySelector('.boost-icon')).not.toBeNull();
    expect(hud.el.querySelectorAll('.stable-needs .boost-icon')).toHaveLength(0);
    hud.render({ state: state('close'), ...ALL, layout: null, name: 'Blitz' });
    expect(nameEl().querySelector('.boost-icon')).toBeNull();
    hud.render({ state: state('editor'), ...ALL, layout: null, name: 'Blitz', boost: true });
    expect(nameEl().hidden).toBe(true);
    expect(nameEl().querySelector('.boost-icon')).toBeNull();
  });

  it('the back button reads Back in English and Zurück in German', () => {
    const { hud } = makeHud();
    hud.render({ state: state('aisle'), ...ALL, layout: null });
    const back = () => hud.registry.list().find((e) => e.id === 'back').el;
    expect(back().textContent.trim()).toBe('Back');
    setLang('de');
    hud.relabel();
    expect(back().textContent.trim()).toBe('Zurück');
  });

  it('tells the strip how it lies (rows or columns), so the sentence at the trough finds its place', () => {
    const { hud } = makeHud();
    const strip = hud.slots.strip.el;
    const render = (width, height) =>
      hud.render({
        state: state('close', { selection: 'feed' }),
        ...ALL,
        layout: stableLayout({ width, height, view: 'selection' }),
      });
    render(1024, 768);
    expect(strip.dataset.orientation).toBe('rows');
    render(568, 320);
    expect(strip.dataset.orientation).toBe('columns');
  });

  it('a tap reports back, the arrow direction and the action', () => {
    const { hud, calls } = makeHud();
    hud.render({ state: state('close'), ...ALL, layout: null });
    const el = (id) => hud.registry.list().find((e) => e.id === id).el;
    el('back').click();
    el('prev').click();
    el('next').click();
    el('pet').click();
    el('ride').click();
    expect(calls).toEqual([
      ['back'],
      ['arrow', -1],
      ['arrow', 1],
      ['action', 'pet'],
      ['action', 'ride'],
    ]);
  });

  it('the turn buttons of an open groom selection report their direction', () => {
    const turns = [];
    const { hud } = makeHud({ onOrbit: (dir) => turns.push(dir) });
    hud.render({ state: state('close', { selection: 'groom' }), ...ALL, layout: null });
    expect(visible(hud)).toEqual(['back', 'orbitLeft', 'orbitRight']);
    const el = (id) => hud.registry.list().find((e) => e.id === id).el;
    el('orbitLeft').click();
    el('orbitRight').click();
    expect(turns).toEqual([-1, 1]);
    expect(el('orbitLeft').getAttribute('aria-label')).toBe('Turn the horse to the left');
    hud.render({ state: state('close'), ...ALL, layout: null });
    expect(visible(hud)).not.toContain('orbitLeft');
  });

  it('puts the turn buttons on the places of the layout', () => {
    const { hud } = makeHud();
    const layout = {
      back: { x: 8, y: 8, width: 104, height: 44 },
      orbitLeft: { x: 100, y: 8, width: 44, height: 44 },
      orbitRight: { x: 150, y: 8, width: 44, height: 44 },
    };
    hud.render({ state: state('close', { selection: 'groom' }), ...ALL, layout });
    const el = (id) => hud.registry.list().find((e) => e.id === id).el;
    expect(el('orbitLeft').style.left).toBe('100px');
    expect(el('orbitRight').style.left).toBe('150px');
  });

  it('a greyed-out action reports nothing', () => {
    const { hud, calls } = makeHud();
    hud.render({ state: state('close', { box: 1 }), occupied: [1], available: {}, layout: null });
    hud.registry
      .list()
      .find((e) => e.id === 'feed')
      .el.click();
    hud.registry
      .list()
      .find((e) => e.id === 'prev')
      .el.click();
    expect(calls).toEqual([]);
  });

  it('shows one symbol per open need and none for a horse without needs', () => {
    const { hud, root } = makeHud();
    hud.render({
      state: state('close'),
      ...ALL,
      layout: null,
      name: 'Blitz',
      open: ['hunger', 'sweaty'],
    });
    const symbols = root.querySelectorAll('[data-need]');
    expect([...symbols].map((s) => s.dataset.need)).toEqual(['hunger', 'sweaty']);
    expect(root.querySelector('[data-field="stableName"]').textContent).toBe('Blitz');
    hud.render({ state: state('close'), ...ALL, layout: null, name: 'Blitz', open: [] });
    expect(root.querySelectorAll('[data-need]')).toHaveLength(0);
  });

  it('the place of "?" exists in the aisle and the close view only', () => {
    const { hud, root } = makeHud();
    const place = () => root.querySelector('[data-slot="help"]');
    hud.render({ state: state('aisle'), ...ALL, layout: null });
    expect(place().hidden).toBe(false);
    hud.render({ state: state('close'), ...ALL, layout: null });
    expect(place().hidden).toBe(false);
    for (const selection of ['feed', 'groom', 'box', 'afterRide']) {
      hud.render({ state: state('close', { selection }), ...ALL, layout: null });
      expect(place().hidden, selection).toBe(true);
      hud.render({ state: state('close'), ...ALL, layout: null });
      expect(place().hidden, `${selection} closed`).toBe(false);
    }
    // a run (dry walk, wash) hides it and it is back after the run
    for (const run of ['dryWalk', 'wash']) {
      hud.render({ state: state('close', { selection: 'afterRide', run }), ...ALL, layout: null });
      expect(place().hidden, run).toBe(true);
      hud.render({ state: state('close'), ...ALL, layout: null });
      expect(place().hidden, `${run} done`).toBe(false);
    }
    for (const view of ['rideChoice', 'editor', 'moveIn', 'help']) {
      hud.render({ state: state(view), ...ALL, layout: null });
      expect(place().hidden, view).toBe(true);
    }
  });

  it('relabel reaches the buttons of the strip (an open selection) after a language change', () => {
    const { hud } = makeHud();
    hud.render({ state: state('close', { selection: 'box' }), ...ALL, layout: null });
    const btn = hud.slots.strip.add({
      id: 'fork',
      icon: 'fork',
      labelKey: 'stable.item.fork',
      onTap() {},
    });
    expect(btn.el.textContent).toContain('Muck out');
    setLang('de');
    hud.relabel();
    expect(btn.el.textContent).toContain('Ausmisten');
    setLang('en');
    hud.relabel();
    expect(btn.el.textContent).toContain('Muck out');
  });

  it('the back button is the same element with the same class with and without an open selection', () => {
    const { hud } = makeHud();
    const back = () => hud.registry.list().find((e) => e.id === 'back').el;
    hud.render({ state: state('close'), ...ALL, layout: null });
    const el = back();
    const className = el.className;
    expect(className).toMatch(/stable-btn-back/);
    hud.render({ state: state('close', { selection: 'feed' }), ...ALL, layout: null });
    expect(back()).toBe(el);
    expect(back().className).toBe(className);
    expect(back().hidden).toBe(false);
  });

  it('positions the elements from the layout', () => {
    const { hud, root } = makeHud();
    const layout = {
      back: { x: 8, y: 8, width: 104, height: 44 },
      prev: { x: 100, y: 8, width: 44, height: 44 },
      next: { x: 150, y: 8, width: 44, height: 44 },
      help: { x: 200, y: 8, width: 44, height: 44 },
      name: { x: 10, y: 8, width: 90, height: 22 },
      needs: { x: 10, y: 30, width: 90, height: 22 },
      actions: Object.fromEntries(
        ACTION_IDS.map((id, i) => [id, { x: 300, y: 10 + i * 72, width: 64, height: 64 }]),
      ),
      strip: null,
      slot: null,
      fps: { x: 8, y: 280, width: 170, height: 22 },
    };
    hud.render({ state: state('close'), ...ALL, layout });
    const pet = hud.registry.list().find((e) => e.id === 'pet').el;
    expect(pet.style.left).toBe('300px');
    expect(pet.style.top).toBe(`${10 + 2 * 72}px`);
    expect(pet.style.width).toBe('64px');
    expect(root.querySelector('[data-slot="help"]').style.left).toBe('200px');
  });

  it('gives the screen the slots: help place, strip, editor, text, tips', () => {
    const { hud } = makeHud();
    expect(Object.keys(hud.slots).sort()).toEqual(
      ['editor', 'help', 'strip', 'tips', 'text'].sort(),
    );
    for (const slot of Object.values(hud.slots)) expect(typeof slot.add).toBe('function');
  });

  it('relabel of the HUD rewrites the buttons of the strip slot after a language change', () => {
    const { hud } = makeHud();
    const entry = hud.slots.strip.add({ id: 'curry', labelKey: 'stable.item.curry' });
    const label = () => entry.el.textContent;
    expect(label()).toBe('Curry comb');
    setLang('de');
    expect(label()).toBe('Curry comb');
    hud.relabel();
    expect(label()).toBe('Striegel');
  });

  it('dispose removes the hud', () => {
    const { hud, root } = makeHud();
    hud.dispose();
    expect(root.querySelector('.stable-hud')).toBeNull();
  });
});
