// Selection "the box (mucking out and bedding)" of the close view (STA-020; docs/specs/pferdestall/
// STA-020-box-nach-dem-ritt.md). Two buttons: the fork and the straw. A tap or a drag from a button
// chooses the item (marked with `aria-pressed`); a tap or a drag over the bedding of the box then
// acts through the care path (`deps.care.run`), never on the service directly. The straw is greyed
// out while the read model says the box cannot be bedded down yet (R21); its drag is registered at
// the pointer surface only while it can be chosen (the screen sends `pick` at once for a
// registered button).
// The interface is fixed: `createSelection(deps)` → { available, open(slot), close(), notify(msg),
// dispose() }; `notify(msg)` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }.

/** Strokes of the symbol on a tap (a fork there and back, like the hand): a display value. */
export const BEDDING_TAP_STROKES = 2;

const ACTIONS = Object.freeze({ fork: { type: 'muckOut' }, straw: { type: 'bedDown' } });

/**
 * The buttons of the selection for the read model of the horse and the held item.
 * @returns {{ id: string, icon: string, labelKey: string, disabled: boolean, pressed: boolean }[]}
 */
export function boxButtons(horse, held) {
  const make = (id, disabled) => ({
    id,
    icon: id,
    labelKey: `stable.item.${id}`,
    disabled,
    pressed: held === id,
  });
  return [make('fork', false), make('straw', horse?.canBedDown !== true)];
}

/** @param {object} deps see the header */
export function createSelection(deps) {
  let entries = new Map(); // id → { entry, off (drag registration or null) }
  let gestureOffs = [];
  let slotEl = null;
  let lost = false;
  let pressActed = false; // the press that is going already acted (a drag acts once)

  const buttons = () => boxButtons(deps.horse(), deps.flow.state().held);

  /** Brings the buttons up to date without removing any: state, mark, drag registration. */
  function sync() {
    for (const def of buttons()) {
      const item = entries.get(def.id);
      if (!item) continue;
      item.entry.setDisabled(def.disabled);
      item.entry.el.setAttribute('aria-pressed', String(def.pressed));
      if (def.disabled && item.off) {
        item.off();
        item.off = null;
      } else if (!def.disabled && !item.off && deps.pointer) {
        item.off = deps.pointer.registerDragStart(item.entry.el, def.id);
      }
    }
  }

  function act(type, event) {
    if (lost) return;
    const target = event?.target;
    const action = ACTIONS[deps.flow.state().held];
    if (!action || target?.kind !== 'bedding' || !target.point || target.box !== deps.box()) {
      return;
    }
    if (type === 'tap') {
      deps.ghost.stroke(() => deps.scene.project(target.point), { strokes: BEDDING_TAP_STROKES });
      deps.care.run(action, deps.box(), target.point);
    } else if (type === 'stroke' && !pressActed) {
      pressActed = true;
      deps.care.run(action, deps.box(), target.point);
    }
  }

  const gestureHandler = (type) => (event) => {
    act(type, event);
    if (type !== 'stroke') pressActed = false;
  };

  return {
    available: true,
    open(slot) {
      entries = new Map();
      for (const def of buttons()) {
        const entry = slot.add({
          id: def.id,
          icon: def.icon,
          labelKey: def.labelKey,
          disabled: def.disabled,
          onTap: () => {
            if (lost) return;
            deps.flow.send({ type: 'pick', item: def.id });
            sync();
          },
        });
        entries.set(def.id, { entry, off: null });
      }
      // The screen picks on `pointerdown` of a registered button. The event bubbles to the slot after
      // every listener of the button ran, so the mark sees the pick whatever the listener order was.
      slotEl = slot.el;
      slotEl.addEventListener('pointerdown', sync);
      sync();
      gestureOffs = ['tap', 'stroke', 'drop', 'cancel'].map((type) =>
        deps.gesture.on(type, gestureHandler(type)),
      );
    },
    close() {
      for (const off of gestureOffs) off?.();
      gestureOffs = [];
      slotEl?.removeEventListener('pointerdown', sync);
      slotEl = null;
      for (const item of entries.values()) item.off?.();
      entries = new Map();
      pressActed = false;
    },
    notify(msg) {
      if (msg.type === 'lost') lost = true;
      else if (msg.type === 'restored') {
        lost = false;
        sync();
      } else if (msg.type === 'reconciled') sync();
    },
    dispose() {
      this.close();
    },
  };
}
