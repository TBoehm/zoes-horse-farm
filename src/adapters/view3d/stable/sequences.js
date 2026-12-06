// The sequences of the stable (STA-013a): the timeline of the saddling and the runner that drives it
// (pure: no three.js, no DOM, no clock; the scene calls update(dt)). Trockenführen, Abspritzen and
// Einzug come with STA-013b; `play` refuses them (and everything else) without changing anything.
//
//   createSequences({ horse })   horse(box) → the stable horse of the box (needs setTack) or null
//     .play('saddleUp', box)     → { done: Promise<{ cancelled }>, cancel() }; setTack(t > 0) at once
//     .update(dt)                advances the running sequence
//     .playing                   true from the start until the end or cancel
//     .settle()                  ends a running sequence at once with its target state
//     .abortFor(box)             cancels the run of that box (its horse leaves)
import { checkBox } from './layout.js';

/** Seconds that saddle and bridle take to appear (a presentation value). */
export const SADDLE_UP_S = 1.2;
const MIN_TACK = 1e-3;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep01 = (x) => x * x * (3 - 2 * x);

/** How much of saddle and bridle is there `s` seconds after the start: above 0 from the start, 1 at the end. */
export function saddleTack(s) {
  return clamp(smoothstep01(clamp(s / SADDLE_UP_S, 0, 1)), MIN_TACK, 1);
}

export function createSequences({ horse }) {
  let run = null; // { kind, box, s, resolve }
  let lastBox = null; // the horse that was saddled last: `cancel` works after the end as well

  function finish(cancelled) {
    const current = run;
    run = null;
    current.resolve({ cancelled });
  }

  function cancelRun(box) {
    horse(box)?.setTack(0);
    if (run?.box === box) finish(true);
  }

  return {
    get playing() {
      return run !== null;
    },
    play(kind, box) {
      if (kind !== 'saddleUp') throw new Error(`Unknown sequence "${String(kind)}"`);
      checkBox(box);
      if (!horse(box)) throw new Error(`Box ${box} has no horse`);
      if (run) throw new Error('Another sequence is playing');
      let resolve;
      const done = new Promise((r) => {
        resolve = r;
      });
      run = { kind, box, s: 0, resolve };
      lastBox = box;
      horse(box).setTack(saddleTack(0));
      return {
        done,
        cancel() {
          cancelRun(box);
        },
      };
    },
    update(dt) {
      if (!run) return;
      run.s += Math.max(0, dt);
      const stable = horse(run.box);
      if (run.s >= SADDLE_UP_S) {
        stable?.setTack(1);
        finish(false);
      } else {
        stable?.setTack(saddleTack(run.s));
      }
    },
    settle() {
      if (!run) return;
      horse(run.box)?.setTack(1);
      finish(false);
    },
    abortFor(box) {
      if (run?.box === box) cancelRun(box);
    },
    /** The box that was saddled last (for the debug state); null before any run. */
    get lastBox() {
      return lastBox;
    },
  };
}
