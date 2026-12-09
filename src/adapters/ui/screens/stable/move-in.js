// The move-in step (fixed file from STA-016a, content of STA-022a and STA-022b).
// Release 3: the screen asks it for the pending move-ins (facts of the flow) and calls
// `run(box, { textSlot, done })` in the view `moveIn`. The step plays the walk of the new horse
// into its box (`scene.play('moveIn')` with the look of the box), shows the welcome text, brings
// the roster up to date (`reconcile`) and shows the satisfied reaction of the care path. Only then
// it ends with `done()`, exactly once; if the 3D picture is lost it ends at once. Saving the move-in
// and `moveInDone` stay with the screen (architecture "Einzug und setRoster"): between the service
// `moveIn` and `play` nothing calls `reconcile`, and `setSupplies` is never called here.
// It also announces new horses that the care path reports in the stable (rule 24) in the toast
// layer, placed in the free area of the current view.
// `notify(msg)` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }.
import { setToastArea, showNewHorseToast } from '../../announce-toast.js';
import { onLangChange } from '../../i18n.js';
import { layoutViewOf } from './stable-hud.js';
import { stableLayout } from './stable-layout.js';

const TOAST_MARGIN = 8;

/**
 * Where the toasts go in a layout (viewport px): the middle of the free area, as wide as it is,
 * and the distance from its bottom edge to the bottom of the window.
 * @param {{
 *   view: string,
 *   height: number,
 *   free: { x: number, y: number, width: number, height: number },
 *   slot?: { x: number, y: number, width: number, height: number } | null,
 * }} layout `view` and `slot` (the text card of the view `moveIn`) lift the toast above that card
 */
export function toastArea(layout) {
  const { free } = layout;
  // during the move-in the welcome text sits at the bottom: the toast stays above its card
  const aboveSlot =
    layout.view === 'moveIn' && layout.slot ? layout.height - layout.slot.y + TOAST_MARGIN : 0;
  return {
    x: free.x + free.width / 2,
    maxWidth: Math.max(0, free.width - 2 * TOAST_MARGIN),
    bottom: Math.max(0, layout.height - (free.y + free.height), aboveSlot),
  };
}

/**
 * @param {object} deps `stableView`, `scene.play`, `reconcile`, `care.content`,
 *   `care.onNewHorses`, `flow.state`, `app.layers.overlay`, `t`, `h`
 */
export function createMoveIn(deps) {
  const overlay = deps.app.layers.overlay;
  let current = null; // { handle, textEl, offLang, ended, finish, phase: 'walk' | 'reaction' }
  let lost = false;

  const freeArea = () => {
    const state = deps.flow.state();
    if (!state) return null;
    return toastArea(
      stableLayout({
        width: window.innerWidth,
        height: window.innerHeight,
        view: layoutViewOf(state),
      }),
    );
  };
  setToastArea(overlay, freeArea);
  const offNewHorses = deps.care.onNewHorses((boxes) => {
    for (let i = 0; i < boxes.length; i++) showNewHorseToast(overlay);
  });

  /** Removes the text and the language hook of a run (no `done`). */
  function drop(run) {
    run.ended = true;
    run.offLang();
    run.textEl.remove();
    if (current === run) current = null;
  }

  /** Drops the running step without its `done`: a new run, the end of the screen. */
  function abandon() {
    const run = current;
    if (!run) return;
    drop(run);
    run.handle?.cancel();
  }

  function begin({ textSlot, done }) {
    const textEl = deps.h(
      'p',
      { class: 'stable-move-in-text', role: 'status' },
      deps.t('stable.moveIn'),
    );
    const run = {
      handle: null,
      textEl,
      ended: false,
      phase: 'walk',
      offLang: onLangChange(() => {
        textEl.textContent = deps.t('stable.moveIn');
      }),
      /** The one end of the step: `done` is called once, then the text goes. */
      finish: () => {
        if (run.ended) return;
        // `done` shows the next view first; the text goes after it, so that no frame shows the
        // view "move-in" without its text
        run.ended = true;
        try {
          done();
        } finally {
          drop(run);
        }
      },
    };
    current = run;
    textSlot.el.append(textEl);
    return run;
  }

  function lookOf(box) {
    const horse = deps.stableView().boxes[box - 1]?.horse;
    if (!horse) return null;
    return { size: horse.size, coat: horse.coat, marking: horse.marking };
  }

  return {
    /** Boxes with a met condition and no horse yet, ascending; read fresh on every call. */
    pendingMoveIns: () => deps.stableView().pending,
    run(box, textAndDone) {
      abandon();
      if (lost) {
        // the picture is gone: the horse stands in its box, nothing to play
        deps.reconcile();
        textAndDone.done();
        return;
      }
      const appearance = lookOf(box);
      if (!appearance) {
        console.error(`The move-in of box ${box} has no horse to show`);
        textAndDone.done();
        return;
      }
      // a toast that is still shown moves from the place of the last view to the one of this view
      setToastArea(overlay, freeArea);
      const run = begin(textAndDone);
      const { finish } = run;
      try {
        run.handle = deps.scene.play('moveIn', box, { appearance });
      } catch (error) {
        console.error('The move-in could not start', error);
        deps.reconcile();
        finish();
        return;
      }
      run.handle.done.then((result) => {
        if (run.ended) return;
        deps.reconcile();
        if (result?.cancelled) {
          finish();
          return;
        }
        run.phase = 'reaction';
        deps.care.content(box, { done: finish });
      });
    },
    notify(msg) {
      if (msg?.type === 'restored') {
        lost = false;
        return;
      }
      if (msg?.type !== 'lost') return;
      lost = true;
      const run = current;
      if (!run || run.ended) return;
      if (run.phase === 'walk') {
        run.handle?.cancel();
        deps.reconcile();
      }
      run.finish();
    },
    dispose() {
      abandon();
      offNewHorses();
      setToastArea(overlay, null);
    },
  };
}
