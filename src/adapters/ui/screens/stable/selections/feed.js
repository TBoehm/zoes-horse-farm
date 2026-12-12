// Selection "feeding and watering" of the close view (STA-018). The interface is fixed:
// `createSelection(deps)` is called once per opened stable screen (see docs/specs/pferdestall/
// architecture.md, "Feste Schnittstellen"). It puts the buttons hay, water, treat, carrot and apple
// into the strip, marks the chosen one, and turns taps and drops of the pointer gestures into
// actions of the care path (`deps.care.run`): hay or an extra on the horse (tap; the symbol then
// strokes at the mouth, rule 23) or at its mouth (drop), water at the trough. The filters (which
// part of the picture counts as a target) are chosen by `stable-pointer.js`; the reaction, sound
// and score come from the care path.
// `notify(msg)` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }, also while closed.
import { SELECTION_ITEMS } from '../../../../../application/stable-flow.js';

const SELECTION = 'feed';
const ITEMS = SELECTION_ITEMS.feed;
const FOODS = ITEMS.filter((item) => item !== 'water');
/** Strokes the symbol performs on a tap (one way there and one back); a presentation value. */
const TAP_STROKES = 2;

/**
 * The care action a gesture means with `held` chosen, or null (a miss does nothing).
 * @param {string} held the chosen item
 * @param {'tap' | 'stroke' | 'drop' | 'cancel'} type
 * @param {{ kind: string, point?: object } | null | undefined} target
 */
export function feedAction(held, type, target) {
  if (!target?.point || !ITEMS.includes(held)) return null;
  if (held === 'water') {
    return (type === 'tap' || type === 'drop') && target.kind === 'trough'
      ? { type: 'water' }
      : null;
  }
  if (!FOODS.includes(held)) return null;
  if (type === 'tap' && target.kind === 'horse') return { type: 'feed', food: held };
  if (type === 'drop' && target.kind === 'mouth') return { type: 'feed', food: held };
  return null;
}

/** @param {object} deps see the header */
export function createSelection(deps) {
  let entries = []; // { item, el }
  let offs = [];

  function mark() {
    const { held } = deps.flow.state();
    for (const { item, el } of entries) el.setAttribute('aria-pressed', String(item === held));
  }

  function onGesture(type, event) {
    const state = deps.flow.state();
    if (state.selection === SELECTION && state.run === null) {
      const target = event?.target;
      const action = feedAction(state.held, type, target);
      if (action) {
        // food is taken at the mouth: a tap anywhere on the horse sends the symbol there (rule 23)
        const point =
          action.type === 'feed' && type === 'tap'
            ? (deps.scene.anchors(deps.box())?.mouth ?? target.point)
            : target.point;
        if (type === 'tap') {
          deps.ghost.stroke(() => deps.scene.project(point), { strokes: TAP_STROKES });
        }
        deps.care.run(action, deps.box(), point);
      }
    }
    mark();
  }

  function close() {
    for (const off of offs) off?.();
    offs = [];
    entries = [];
  }

  return {
    available: true,
    open(slot) {
      close();
      for (const item of ITEMS) {
        const entry = slot.add({
          id: item,
          icon: item,
          labelKey: `stable.item.${item}`,
          onTap: () => {
            deps.flow.send({ type: 'pick', item });
            mark();
          },
        });
        entries.push({ item, el: entry.el });
        offs.push(deps.pointer.registerDragStart(entry.el, item));
      }
      for (const type of ['tap', 'stroke', 'drop', 'cancel']) {
        offs.push(deps.gesture.on(type, (event) => onGesture(type, event)));
      }
      offs.push(deps.pointer.on('down', mark));
      mark();
    },
    close,
    notify(msg) {
      if (msg?.type === 'reconciled' || msg?.type === 'restored') mark();
    },
    dispose: close,
  };
}
