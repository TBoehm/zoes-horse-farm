// The symbol at the pointer (STA-016a, first version): shows the hand and performs one stroke at a
// place itself, so that the game "pets" without the finger (rule 20, 23). It does not follow the
// pointer yet (STA-016b) and takes no pointer events. A new call starts over at once, nothing is
// queued. `busy` is true while the movement runs (the test hook then reports "not settled").
import { TUNING } from '../../../../domain/sim/tuning.js';
import { h } from '../../dom.js';
import { createIcon } from './stable-icons.js';

/** The way of a stroke as a share of the shorter side of the window (each side of the point). */
const AMPLITUDE_SHARE = 0.06;

const smooth = (u) => u * u * (3 - 2 * u);

/** Total time of `strokes` strokes (a stroke = one way there and one back). */
export const strokeTotalS = ({ legS, strokes }) => 2 * strokes * legS;

/** The offset (-amplitude..amplitude) after `seconds` of a stroke; clamped outside the time. */
export function strokeOffset(seconds, { legS, strokes, amplitude }) {
  const s = Math.min(Math.max(seconds, 0), strokeTotalS({ legS, strokes }));
  const leg = Math.min(Math.floor(s / legS), 2 * strokes - 1);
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
  el.append(createIcon('hand'));
  root.append(el);
  let run = null; // { point, strokes, elapsed }

  function draw() {
    if (!run) return;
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
    el.style.left = `${Math.round(p.x + offset)}px`;
    el.style.top = `${Math.round(p.y)}px`;
  }

  return {
    el,
    get busy() {
      return run !== null;
    },
    /** One or more strokes over the point that `point()` gives each frame; starts over at once. */
    stroke(point, { strokes = 1 } = {}) {
      run = { point, strokes, elapsed: 0 };
      el.hidden = false;
      draw();
    },
    /** Moves on by `dt` seconds (call once per frame). */
    update(dt) {
      if (!run) return;
      run.elapsed += dt;
      if (run.elapsed >= strokeTotalS({ legS: TUNING.stable.autoStrokeS, strokes: run.strokes })) {
        run = null;
        el.hidden = true;
        return;
      }
      draw();
    },
    cancel() {
      run = null;
      el.hidden = true;
    },
    dispose() {
      run = null;
      el.remove();
    },
  };
}
