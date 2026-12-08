// The symbol at the pointer (STA-016a: the hand, STA-016b: every item). It shows the chosen item
// (the hand, a food, a tool, the fork, the straw) in two ways and takes no pointer events:
//  - `follow(x, y)` / `unfollow()`: it follows the pointer;
//  - `stroke(point, { strokes })`: the game performs strokes with it at a place itself (a tap),
//    one stroke = one way of `TUNING.stable.autoStrokeS`, back and forth; the stroke has priority
//    over following, afterwards the symbol goes back to the pointer (or hides).
// A new `stroke` starts over at once, nothing is queued. `busy` is true while a stroke runs (the
// test hook then reports "not settled"); following alone never is.
import { TUNING } from '../../../../domain/sim/tuning.js';
import { h } from '../../dom.js';
import { createIcon, ICON_IDS } from './stable-icons.js';

/** The way of a stroke as a share of the shorter side of the window (each side of the point). */
const AMPLITUDE_SHARE = 0.06;
const HAND = 'hand';

const smooth = (u) => u * u * (3 - 2 * u);

/** Total time of `strokes` strokes (a stroke = one way of `legS`). */
export const strokeTotalS = ({ legS, strokes }) => strokes * legS;

/** The offset (-amplitude..amplitude) after `seconds` of a stroke; clamped outside the time. */
export function strokeOffset(seconds, { legS, strokes, amplitude }) {
  const s = Math.min(Math.max(seconds, 0), strokeTotalS({ legS, strokes }));
  const leg = Math.min(Math.floor(s / legS), strokes - 1);
  const u = smooth(Math.min(1, (s - leg * legS) / legS));
  const from = leg % 2 === 0 ? -amplitude : amplitude;
  return from + -2 * from * u;
}

/**
 * @param {{ root: HTMLElement, size?: () => { width: number, height: number } }} options
 */
export function createDragGhost({
  root,
  size = () => ({ width: window.innerWidth, height: window.innerHeight }),
}) {
  const el = h('div', { class: 'stable-ghost', 'aria-hidden': 'true', hidden: true });
  el.style.pointerEvents = 'none';
  root.append(el);
  let run = null; // { point, strokes, elapsed }
  let pointer = null; // { x, y } while following

  function hold(item) {
    const id = ICON_IDS.includes(item) ? item : HAND;
    if (el.dataset.item === id) return;
    el.dataset.item = id;
    el.replaceChildren(createIcon(id));
  }
  hold(HAND);

  const put = (x, y) => {
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
  };

  function draw() {
    if (run) {
      const { width, height } = size();
      const amplitude = AMPLITUDE_SHARE * Math.min(width, height);
      const p = run.point();
      el.hidden = !p?.visible;
      if (!p?.visible) return;
      const offset = strokeOffset(run.elapsed, {
        legS: TUNING.stable.autoStrokeS,
        strokes: run.strokes,
        amplitude,
      });
      put(p.x + offset, p.y);
    } else if (pointer) {
      el.hidden = false;
      put(pointer.x, pointer.y);
    } else {
      el.hidden = true;
    }
  }

  return {
    el,
    get busy() {
      return run !== null;
    },
    /** The item the symbol shows (a stable-icons id; anything else shows the hand). */
    hold,
    /** The symbol goes to the pointer position (CSS px of the window) and stays there. */
    follow(x, y) {
      pointer = { x, y };
      draw();
    },
    /** The symbol no longer follows (a running stroke ends first, then it hides). */
    unfollow() {
      pointer = null;
      draw();
    },
    /** One or more strokes over the point that `point()` gives each frame; starts over at once. */
    stroke(point, { strokes = 1 } = {}) {
      run = { point, strokes: Math.max(1, strokes), elapsed: 0 };
      el.hidden = false;
      draw();
    },
    /** Moves on by `dt` seconds (call once per frame). */
    update(dt) {
      if (!run) return;
      run.elapsed += dt;
      if (run.elapsed >= strokeTotalS({ legS: TUNING.stable.autoStrokeS, strokes: run.strokes })) {
        run = null;
      }
      draw();
    },
    /** Ends a running stroke; the symbol keeps following the pointer when it does. */
    cancel() {
      run = null;
      draw();
    },
    dispose() {
      run = null;
      pointer = null;
      el.remove();
    },
  };
}
