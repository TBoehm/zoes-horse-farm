// The frame of the four selections of the close view (STA-016b; docs/specs/pferdestall/
// architecture.md, "Festlegungen zu Streicheln mit der Hand und Pflege-Rahmen"). It creates the
// files of the selections once, opens exactly the one of the state (a close view with `selection`)
// into the place of the strip and closes it again, hands the messages of the screen to all of
// them and puts the buttons of the open one into the cells of the layout.
//
// The place a file gets wraps the real slot: the n-th button it creates stands in `layout.cells[n]`
// (inline position inside the strip; the CSS of the section STA-016b makes the buttons of a strip
// with `data-selection` absolute), so `stable-layout.js` and `stable-hud.js` stay as they are.
// More than six buttons throw; every button needs an id (the slot demands it).
import { SELECTION_CELLS } from './stable-layout.js';

const px = (n) => `${Math.round(n)}px`;

/**
 * @param {{
 *   factories: Record<string, (deps: object) => object>,
 *   deps: object,
 *   slot: { el: HTMLElement, add: Function, register: Function, clear: () => void },
 * }} parts `slot` is the place `strip` of the HUD
 */
export function createSelectionsFrame({ factories, deps, slot }) {
  const files = Object.fromEntries(
    Object.entries(factories).map(([name, make]) => [name, make(deps)]),
  );
  let openName = null;
  let placed = []; // { el } in the order the buttons were made
  let lastLayout = null;

  const nextIndex = () => {
    if (placed.length >= SELECTION_CELLS) {
      throw new Error(`A selection has at most ${SELECTION_CELLS} buttons (six cells)`);
    }
    return placed.length;
  };

  /** The place of the open file: the real slot, with the position of each button added. */
  const place = {
    el: slot.el,
    add(spec) {
      nextIndex();
      const entry = slot.add(spec);
      placed.push(entry.el);
      position();
      return entry;
    },
    register(id, el) {
      nextIndex();
      const entry = slot.register(id, el);
      placed.push(el);
      position();
      return entry;
    },
    clear() {
      slot.clear();
      placed = [];
    },
  };

  function position() {
    const cells = lastLayout?.cells ?? [];
    const strip = lastLayout?.strip;
    if (!strip) return;
    placed.forEach((el, i) => {
      const cell = cells[i];
      if (!cell) return;
      el.style.left = px(cell.x - strip.x);
      el.style.top = px(cell.y - strip.y);
      el.style.width = px(cell.width);
      el.style.height = px(cell.height);
    });
  }

  function closeOpen() {
    if (openName === null) return;
    const name = openName;
    openName = null;
    files[name].close();
    slot.clear();
    placed = [];
    delete slot.el.dataset.selection;
  }

  function open(name) {
    openName = name;
    slot.el.dataset.selection = name;
    files[name].open(place);
  }

  return {
    /** Does the selection report content (`available` of its file)? */
    available: (name) => Object.hasOwn(files, name) && files[name].available === true,
    /** The name of the selection that is open right now, or null. */
    get openName() {
      return openName;
    },
    /** Opens and closes the file as the state says and puts its buttons into the cells. */
    show(state, layout) {
      lastLayout = layout;
      const want =
        state?.view === 'close' && Object.hasOwn(files, state.selection) ? state.selection : null;
      if (want !== openName) {
        closeOpen();
        if (want !== null) open(want);
      }
      if (openName !== null) files[openName].sync?.(state); // e.g. the choice at the feeding place
      position();
    },
    /** A message of the screen reaches every file, open or not. */
    notify(msg) {
      for (const file of Object.values(files)) file.notify(msg);
    },
    /** The run of the selection is to end (effect `cancelRun`): only the file that had it. */
    cancelRun(name) {
      files[name]?.notify({ type: 'cancelRun' });
    },
    /** Swaps the file of a selection (the test content); an open one is closed and opened again. */
    replace(name, make) {
      if (!Object.hasOwn(files, name)) throw new Error(`Unknown selection "${String(name)}"`);
      const next = make(deps); // a make that throws leaves everything as it was
      const wasOpen = openName === name;
      if (wasOpen) closeOpen();
      files[name].dispose();
      files[name] = next;
      if (wasOpen) {
        open(name);
        position();
      }
    },
    dispose() {
      closeOpen();
      for (const file of Object.values(files)) file.dispose();
    },
  };
}
