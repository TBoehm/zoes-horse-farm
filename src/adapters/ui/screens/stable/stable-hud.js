// The buttons and indicators of the stable screen (STA-016a). `hudPlan` decides, per view of the
// flow, which buttons the stable itself shows (pure); `createButtonSlot` is the place where the
// fixed files of later tickets put their buttons (every button needs an id so that the test hook
// sees it); `createStableHud` builds the DOM and positions it from `stable-layout.js`.
//
// A greyed-out button is marked with aria-disabled="true", a dashed border and a pale symbol; it
// stays focusable and on its place, but never calls its onTap (WCAG 1.4.1: more than colour).
import { neighbourBox } from '../../../../domain/stable/boxes.js';
import { h } from '../../dom.js';
import { boostIcon } from '../../boost-icon.js';
import { fitLabels } from '../../fit-text.js';
import { t } from '../../i18n.js';
import { ACTION_IDS } from './stable-layout.js';
import { createIcon } from './stable-icons.js';

/** The symbol of each need (icons of stable-icons.js). */
export const NEED_ICON = Object.freeze({
  hunger: 'need-hunger',
  thirst: 'need-thirst',
  grooming: 'need-grooming',
  sweaty: 'need-sweaty',
});

/** The four selections of the close view, which a button of the action row opens. */
export const SELECTIONS = Object.freeze(['feed', 'groom', 'box', 'afterRide']);

/** The view the layout and the places use: a close view with a selection is `selection`. */
export function layoutViewOf(state) {
  return state.view === 'close' && state.selection !== null ? 'selection' : state.view;
}

const button = (id, icon, labelKey, variant, disabled = false) => ({
  id,
  icon,
  labelKey,
  variant,
  disabled,
});

/**
 * Which buttons the stable shows itself in a state of the flow. `occupied`: boxes with a horse;
 * `available`: which selections report content (`{ feed, groom, box, afterRide }`). Returns
 * `{ buttons, name, needs, helpPlace, strip }`: `name`/`needs` = name and need symbols are shown,
 * `helpPlace` = the place of the "?" button is kept free, `strip` = the strip of the selection or
 * the ride choice is shown (not during a run: then only back, name and needs, STA-020 D4).
 */
export function hudPlan({ state, occupied, available = {}, outside = [] }) {
  const { view } = state;
  const running = state.run !== null && state.run !== undefined;
  const none = { buttons: [], name: false, needs: false, helpPlace: false, strip: false };
  // the view of the pasture (STA-033b): "back" and the "?" button; the name buttons are the file's in the strip
  if (view === 'pasture') {
    return {
      buttons: [button('back', 'back', 'common.back', 'back')],
      name: false,
      needs: false,
      helpPlace: true,
      strip: true,
    };
  }
  if (view === 'aisle' && running) {
    // a horse is fetched in: only "back" (it brings every horse home at once)
    return {
      buttons: [button('back', 'back', 'common.back', 'back')],
      name: false,
      needs: false,
      helpPlace: false,
      strip: false,
    };
  }
  if (view === 'aisle') {
    return {
      buttons: [
        button('back', 'back', 'common.back', 'back'),
        button('pastureOpen', 'pasture-open', 'stable.pastureOpen', 'plain'),
        ...(outside.includes(state.box)
          ? [button('bringIn', 'bring-in', 'stable.bringIn', 'plain')]
          : []),
        button(
          'prev',
          'prev',
          'stable.prevBox',
          'arrow',
          neighbourBox(occupied, state.box, -1) === null,
        ),
        button(
          'next',
          'next',
          'stable.nextBox',
          'arrow',
          neighbourBox(occupied, state.box, 1) === null,
        ),
      ],
      name: false,
      needs: false,
      helpPlace: true,
      strip: false,
    };
  }
  // getting ready and leading out (STA-030, rule 39): like a selection, "back", name and needs; the
  // buttons of the view (halter and saddle, "Next") are the file's in the strip
  if (view === 'tackUp' || view === 'leadOut') {
    return {
      buttons: [button('back', 'back', 'common.back', 'back')],
      name: true,
      needs: true,
      helpPlace: false,
      strip: true,
    };
  }
  if (view === 'rideChoice') {
    return {
      buttons: [button('back', 'back', 'common.back', 'back')],
      name: true,
      needs: true,
      helpPlace: false,
      strip: true,
    };
  }
  if (view !== 'close') return none;
  // a run shows "back" like an open selection (STA-020): it ends the run (R22)
  if (state.selection !== null || running) {
    // walking round the horse while grooming (STA-031): two turn buttons beside "back"
    const turns =
      state.selection === 'groom' && !running
        ? [
            button('orbitLeft', 'orbitLeft', 'stable.orbitLeft', 'arrow'),
            button('orbitRight', 'orbitRight', 'stable.orbitRight', 'arrow'),
          ]
        : [];
    return {
      buttons: [button('back', 'back', 'common.back', 'back'), ...turns],
      name: true,
      needs: true,
      helpPlace: false,
      // at the trough of the feeding place the strip holds the three kinds of concentrate feed
      strip: !running || (state.run === 'feedWalk' && state.feed === 'choice'),
    };
  }
  const only = { occupiedOnly: true };
  const actions = ACTION_IDS.map((id) =>
    button(
      id,
      `action-${id}`,
      `stable.action.${id}`,
      id === 'ride' ? 'ride' : 'plain',
      SELECTIONS.includes(id) && available[id] !== true,
    ),
  );
  return {
    buttons: [
      button('back', 'back', 'common.back', 'back'),
      button(
        'prev',
        'prev',
        'stable.prevHorse',
        'arrow',
        neighbourBox(occupied, state.box, -1, only) === null,
      ),
      button(
        'next',
        'next',
        'stable.nextHorse',
        'arrow',
        neighbourBox(occupied, state.box, 1, only) === null,
      ),
      ...actions,
    ],
    name: true,
    needs: true,
    helpPlace: true,
    strip: false,
  };
}

// --- buttons --------------------------------------------------------------------------------------

/** All buttons of the stable by id; the test hook reads the screen's buttons from here. */
export function createButtonRegistry() {
  const entries = new Map();
  return {
    register(id, el) {
      if (entries.has(id)) throw new Error(`Button id "${id}" is already in use`);
      entries.set(id, el);
    },
    unregister(id) {
      entries.delete(id);
    },
    list: () => [...entries].map(([id, el]) => ({ id, el })),
  };
}

/** One button element: icon, label (or only an aria-label for the arrows), greyed-out state. */
function makeButton({
  id,
  icon,
  labelKey: initialKey,
  onTap,
  disabled = false,
  variant = 'plain',
}) {
  let labelKey = initialKey;
  const iconOnly = variant === 'arrow';
  const label = h('span', { class: 'stable-btn-label' });
  const el = h(
    'button',
    {
      class: `stable-btn stable-btn-${variant}`,
      type: 'button',
      dataset: { stableButton: id },
    },
    icon ? createIcon(icon) : null,
    iconOnly ? null : label,
  );
  const setLabel = () => {
    const text = t(labelKey);
    if (iconOnly) {
      el.setAttribute('aria-label', text);
      el.title = text;
    } else label.textContent = text;
  };
  const setDisabled = (value) => {
    el.setAttribute('aria-disabled', String(Boolean(value)));
    el.classList.toggle('is-disabled', Boolean(value));
  };
  el.addEventListener('click', (event) => {
    // a pointer activation (detail > 0) does not keep the focus: Enter then reaches the screen
    // (opens the close view) instead of pressing this button again
    if (event.detail > 0) el.blur();
    if (el.getAttribute('aria-disabled') !== 'true') onTap?.();
  });
  setLabel();
  setDisabled(disabled);
  const setLabelKey = (key) => {
    labelKey = key;
    setLabel();
  };
  return { el, setDisabled, relabel: setLabel, setLabelKey };
}

/**
 * A place for buttons: `container` is its element, `registry` the list the test hook reads.
 * `add({ id, icon, labelKey, onTap, disabled, variant })` throws without an `id`.
 */
export function createButtonSlot(container, registry) {
  const added = [];
  return {
    el: container,
    add(spec) {
      if (typeof spec?.id !== 'string' || spec.id === '') {
        throw new Error('A stable button needs an id (the test hook lists the buttons by id)');
      }
      const made = makeButton(spec);
      registry.register(spec.id, made.el);
      container.append(made.el);
      const entry = {
        ...made,
        remove() {
          registry.unregister(spec.id);
          made.el.remove();
          added.splice(added.indexOf(entry), 1);
        },
      };
      added.push(entry);
      return entry;
    },
    /**
     * Lists an element that already exists (e.g. a choice button of the editor) in the registry
     * under `id`, so the test hook sees it; `clear()` unregisters it again.
     */
    register(id, el) {
      if (typeof id !== 'string' || id === '') {
        throw new Error('A stable button needs an id (the test hook lists the buttons by id)');
      }
      registry.register(id, el);
      const entry = {
        el,
        remove() {
          registry.unregister(id);
          added.splice(added.indexOf(entry), 1);
        },
        relabel() {},
      };
      added.push(entry);
      return entry;
    },
    clear() {
      for (const entry of [...added]) entry.remove();
    },
    relabel() {
      for (const entry of added) entry.relabel();
    },
  };
}

// --- the HUD ----------------------------------------------------------------------------------------

const BAR_BUTTONS = Object.freeze([
  'back',
  'prev',
  'next',
  'orbitLeft',
  'orbitRight',
  'pastureOpen',
  'bringIn',
]);
const px = (n) => `${Math.round(n)}px`;
function place(el, rect) {
  if (!rect) return;
  el.style.left = px(rect.x);
  el.style.top = px(rect.y);
  el.style.width = px(rect.width);
  el.style.height = px(rect.height);
}

/**
 * The HUD inside `root`: the fixed buttons (back, arrows, seven actions), name and need symbols,
 * the places for the files of later tickets and the frame-rate display. `render` shows what the
 * plan of the view says and positions everything from the layout.
 */
export function createStableHud({ root, onBack, onArrow, onAction, onOrbit = () => {} }) {
  const registry = createButtonRegistry();
  const hud = h('div', { class: 'stable-hud' });
  const own = createButtonSlot(hud, registry);
  const handlers = {
    back: () => onBack(),
    prev: () => onArrow(-1),
    next: () => onArrow(1),
    orbitLeft: () => onOrbit(-1),
    orbitRight: () => onOrbit(1),
  };
  const buttons = new Map();
  const planOf = (selection) =>
    hudPlan({
      state: { view: 'close', box: 1, selection, run: null },
      occupied: [1, 2],
      available: {},
    }).buttons;
  const definitions = [
    ...planOf(null),
    ...planOf('groom').filter((def) => def.id.startsWith('orbit')),
    // the buttons of the aisle that the close view does not have (STA-033b)
    ...hudPlan({
      state: { view: 'aisle', box: 1, run: null },
      occupied: [1, 2],
      outside: [1],
    }).buttons.filter((def) => def.id === 'pastureOpen' || def.id === 'bringIn'),
  ];
  for (const def of definitions) {
    const entry = own.add({
      ...def,
      onTap: handlers[def.id] ?? (() => onAction(def.id)),
    });
    entry.el.hidden = true;
    buttons.set(def.id, entry);
  }

  const nameEl = h('div', { class: 'stable-name', dataset: { field: 'stableName' }, hidden: true });
  const needsEl = h('div', { class: 'stable-needs', hidden: true });
  const fpsEl = h('div', { class: 'stable-fps', dataset: { hud: 'fps' }, hidden: true });
  const slotEl = (name, cls = '') =>
    h('div', { class: `stable-slot ${cls}`.trim(), dataset: { slot: name }, hidden: true });
  const slotEls = {
    help: slotEl('help', 'stable-slot-help'),
    strip: slotEl('strip', 'stable-slot-strip'),
    editor: slotEl('editor', 'stable-slot-editor'),
    text: slotEl('text', 'stable-slot-text'),
    tips: slotEl('tips', 'stable-slot-tips'),
  };
  const slots = Object.fromEntries(
    Object.entries(slotEls).map(([name, el]) => [name, createButtonSlot(el, registry)]),
  );
  hud.append(nameEl, needsEl, fpsEl, ...Object.values(slotEls));
  root.append(hud);

  const fitButtonLabels = () => fitLabels(hud, '.stable-btn-label', { container: '.stable-btn' });

  const SLOT_VIEWS = {
    strip: ['rideChoice', 'selection', 'tackUp', 'leadOut', 'pasture'],
    editor: ['editor'],
    text: ['moveIn'],
    tips: ['help'],
  };

  return {
    el: hud,
    registry,
    slots,
    fps: fpsEl,
    render({
      state,
      occupied,
      available,
      layout,
      outside = [],
      name = '',
      open = [],
      boost = false,
    }) {
      const plan = hudPlan({ state, occupied, available, outside });
      const shown = new Set(plan.buttons.map((b) => b.id));
      for (const def of plan.buttons) {
        const entry = buttons.get(def.id);
        entry.setLabelKey(def.labelKey);
        entry.el.className = `stable-btn stable-btn-${def.variant}`;
        entry.setDisabled(def.disabled);
        entry.el.dataset.view = state.view;
        if (def.id === 'back') entry.el.setAttribute('aria-label', t('common.back'));
      }
      for (const [id, entry] of buttons) entry.el.hidden = !shown.has(id);
      nameEl.hidden = !plan.name;
      // the symbol of the concentrate feed stands beside the name; it is no need (STA-032b)
      nameEl.replaceChildren(
        ...(plan.name ? [name, ...(boost ? [boostIcon(h, t('boost.label'))] : [])] : []),
      );
      needsEl.hidden = !plan.needs;
      needsEl.replaceChildren(
        ...(plan.needs
          ? open.map((need) => {
              const symbol = createIcon(NEED_ICON[need]);
              symbol.dataset.need = need;
              symbol.title = t(`stable.need.${need}`);
              symbol.setAttribute('role', 'img');
              symbol.setAttribute('aria-label', t(`stable.need.${need}`));
              symbol.removeAttribute('aria-hidden');
              return symbol;
            })
          : []),
      );
      slotEls.help.hidden = !plan.helpPlace;
      const layoutView = layoutViewOf(state);
      for (const [slot, views] of Object.entries(SLOT_VIEWS)) {
        slotEls[slot].hidden = !views.includes(layoutView);
      }
      if (!plan.strip) slotEls.strip.hidden = true;
      if (!layout) return;
      for (const [id, entry] of buttons) {
        place(entry.el, BAR_BUTTONS.includes(id) ? layout[id] : layout.actions?.[id]);
      }
      place(nameEl, layout.name);
      place(needsEl, layout.needs);
      place(slotEls.help, layout.help);
      slotEls.strip.dataset.orientation = layout.orientation ?? '';
      place(slotEls.strip, layout.strip);
      place(slotEls.editor, layoutView === 'editor' ? layout.slot : null);
      place(slotEls.text, layoutView === 'moveIn' ? layout.slot : null);
      place(slotEls.tips, layoutView === 'help' ? layout.slot : null);
      place(fpsEl, layout.fps);
    },
    relabel() {
      own.relabel();
      for (const slot of Object.values(slots)) slot.relabel();
      fitButtonLabels();
    },
    /** Shrinks button labels that do not fit (a wide system font); call once the slots are filled. */
    fitLabels: fitButtonLabels,
    dispose() {
      hud.remove();
    },
  };
}
