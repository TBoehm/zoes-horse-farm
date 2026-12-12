// Selection "feeding and watering" of the close view (STA-018). The interface is fixed:
// `createSelection(deps)` is called once per opened stable screen (see docs/specs/pferdestall/
// architecture.md, "Feste Schnittstellen"). It puts the buttons hay, water, treat, carrot and apple
// into the strip, marks the chosen one, and turns taps and drops of the pointer gestures into
// actions of the care path (`deps.care.run`): hay or an extra on the horse (tap; the symbol then
// strokes at the mouth, rule 23) or at its mouth (drop), water at the trough. The filters (which
// part of the picture counts as a target) are chosen by `stable-pointer.js`; the reaction, sound
// and score come from the care path.
// The sixth button "To the feeding place" (STA-032b, rule 46) starts the walk of the scene
// (flow `feedStand` → `scene.play('feedWalk')`; the strip is then hidden). It carries a tick while
// the horse has an unused portion; a tap then only shows the friendly reaction. At the trough
// (`state.feed === 'choice'`, announced by `sync`) the strip shows the three kinds of concentrate
// feed and a short sentence; a tap sends `feedPick`, the flow answers with the effect `concentrate`
// (arrives as `notify({ type: 'feedEffect' })`): the care path gives the portion, the scene shows it.
// `notify(msg)` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' | 'feedEffect' },
// also while closed.
import { SELECTION_ITEMS } from '../../../../../application/stable-flow.js';
import { CONCENTRATES } from '../../../../../domain/stable/feed.js';
import { h } from '../../../dom.js';
import { fitLabels } from '../../../fit-text.js';
import { t } from '../../../i18n.js';

const SELECTION = 'feed';
const ITEMS = SELECTION_ITEMS.feed;
const FOODS = ITEMS.filter((item) => item !== 'water');
const STAND = 'feedStand';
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
  let slot = null;
  let entries = []; // { item, el }
  let standEntry = null;
  let hintEl = null;
  let choiceShown = false;
  let offs = [];
  let lost = false;
  let disposed = false;
  let walk = null; // { handle } of the walk this file started

  const flowState = () => deps.flow.state();

  function mark() {
    const { held } = flowState();
    for (const { item, el } of entries) el.setAttribute('aria-pressed', String(item === held));
    if (standEntry) {
      const done = deps.horse?.()?.boost === true;
      standEntry.el.dataset.done = String(done);
      // the tick is a picture: say the same in words
      if (done) standEntry.el.setAttribute('aria-description', t('stable.feedStand.done'));
      else standEntry.el.removeAttribute('aria-description');
    }
  }

  function onGesture(type, event) {
    const state = flowState();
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

  function finishWalk() {
    if (disposed) return;
    walk = null;
    if (flowState().run === 'feedWalk') deps.flow.send({ type: 'runEnd' });
  }

  /** "To the feeding place": the flow decides (a walk, or only the reaction of a full horse). */
  function startWalk() {
    const state = flowState();
    if (lost || walk || state.run !== null || state.selection !== SELECTION) return;
    deps.flow.send({ type: 'feedStand' });
    if (flowState().run !== 'feedWalk') return;
    let handle;
    try {
      handle = deps.scene.play('feedWalk', deps.box());
    } catch (error) {
      console.error('The walk to the feeding place could not start', error);
      deps.flow.send({ type: 'runEnd' });
      return;
    }
    walk = { handle };
    handle.onArrive?.(() => deps.flow.send({ type: 'feedArrived' }));
    handle.onEaten?.(() => deps.flow.send({ type: 'feedEaten' }));
    handle.done.then(finishWalk);
  }

  function removeChoice() {
    hintEl?.remove();
    hintEl = null;
    choiceShown = false;
    slot?.el.removeAttribute('role');
    slot?.el.removeAttribute('aria-label');
  }

  /** The strip at the trough: the three kinds of concentrate feed and a short sentence. */
  function showChoice() {
    slot.clear();
    entries = [];
    standEntry = null;
    for (const kind of CONCENTRATES) {
      slot.add({
        id: kind,
        icon: kind,
        labelKey: `stable.concentrate.${kind}`,
        onTap: () => deps.flow.send({ type: 'feedPick', kind }),
      });
    }
    hintEl = h(
      'p',
      { class: 'stable-feed-hint', dataset: { field: 'feedHint' } },
      t('stable.feedChoice.hint'),
    );
    slot.el.append(hintEl);
    slot.el.setAttribute('role', 'group');
    slot.el.setAttribute('aria-label', t('stable.feedChoice.group'));
    choiceShown = true;
    fitLabels(slot.el, '.stable-btn-label', { container: '.stable-btn' });
  }

  function close() {
    for (const off of offs) off?.();
    offs = [];
    entries = [];
    standEntry = null;
    removeChoice();
  }

  return {
    available: true,
    open(place) {
      close();
      slot = place;
      for (const item of ITEMS) {
        const entry = place.add({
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
      standEntry = place.add({
        id: STAND,
        icon: STAND,
        labelKey: `stable.item.${STAND}`,
        onTap: startWalk,
      });
      for (const type of ['tap', 'stroke', 'drop', 'cancel']) {
        offs.push(deps.gesture.on(type, (event) => onGesture(type, event)));
      }
      offs.push(deps.pointer.on('down', mark));
      mark();
    },
    close,
    /** The frame tells every state: the choice at the trough shows exactly while the flow is there. */
    sync(state) {
      if (!slot) return;
      const wanted = state?.run === 'feedWalk' && state.feed === 'choice';
      if (wanted && !choiceShown) showChoice();
      else if (!wanted && choiceShown) removeChoice();
    },
    notify(msg) {
      if (msg?.type === 'reconciled' || msg?.type === 'restored') mark();
      if (msg?.type === 'lost') {
        lost = true;
        if (walk && flowState().run === 'feedWalk') deps.flow.send({ type: 'back' });
      } else if (msg?.type === 'restored') {
        lost = false;
      } else if (msg?.type === 'cancelRun') {
        walk?.handle.cancel();
      } else if (msg?.type === 'feedEffect') {
        const { effect } = msg;
        if (effect?.type === 'concentrate') {
          deps.care.run({ type: 'concentrate', kind: effect.kind }, deps.box(), null);
          walk?.handle.choose?.(effect.kind);
        } else if (effect?.type === 'feedHas') {
          // the horse has its portion: only the friendly reaction shows, the care rule is not called
          deps.care.run({ type: 'feedHas' }, deps.box(), null, {
            outcome: { reaction: 'alreadyBoosted' },
          });
        }
      }
    },
    dispose() {
      disposed = true;
      close();
      walk?.handle.cancel();
    },
  };
}
