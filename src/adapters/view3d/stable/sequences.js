// The sequences of the stable (STA-013a): the timeline of the saddling and the runner that drives it
// (pure: no three.js, no DOM, no clock; the scene calls update(dt)). dryWalk, wash and moveIn come
// with STA-013b; `play` refuses them (and everything else) without changing anything.
//
//   createSequences({ horse })   horse(box) → the stable horse of the box (needs setTack) or null
//     .play('saddleUp', box)     → { done: Promise<{ cancelled }>, cancel() }; setTack(t > 0) at once
//     .update(dt)                advances the running sequence
//     .playing                   true from the start until the end or cancel
//     .settle()                  ends a running sequence at once with its target state
//     .abortFor(box)             cancels the run of that box (its horse leaves)
import { TACK_FADE } from '../horse/care-look.js';
import { checkBox } from './layout.js';

/** Seconds that saddle and bridle take to appear (a presentation value). */
export const SADDLE_UP_S = 1.2;
const MIN_TACK = 1e-3;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * How much of saddle and bridle is there `s` seconds after the start: a linear ramp from the start
 * of the gear fade (TACK_FADE[0], so the gear starts to appear in the first frame and the pony is
 * not bare after the blanket is gone) to 1 at the end. A linear ramp keeps the dither at most
 * 1/20 of the gear pixels per frame (horse/care-look.js).
 */
export function saddleTack(s) {
  const u = clamp(s / SADDLE_UP_S, 0, 1);
  return clamp(TACK_FADE[0] + (1 - TACK_FADE[0]) * u, MIN_TACK, 1);
}

export function createSequences({ horse }) {
  let run = null; // { kind, box, s, resolve }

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
  };
}
