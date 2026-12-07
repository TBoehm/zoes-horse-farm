// The one way for every care action (STA-016a: petting; STA-016b adds the satisfied reaction, the
// run deferral, the registry for new horses and water on/off): call the care rule exactly once,
// bring the scene and the display up to date from the save game, then show the reaction (movement,
// sound, short text). While the movement of the reaction lasts, `busy` is true (the test hook then
// says "not settled", the duration comes from `emote`, 0 until STA-011).
import { reactionView } from './reactions.js';

/**
 * @param {{
 *   careFor: (box: number, action: object) => { reaction: string|null },
 *   reconcile: () => void,
 *   horse: (box: number) => { emote: (kind: string) => number }|null,
 *   playSfx: (name: string) => void,
 *   showBubble: (bubble: { key: string, box: number, point: object }) => void,
 * }} deps
 */
export function createCareRunner({ careFor, reconcile, horse, playSfx, showBubble }) {
  let remaining = 0;

  return {
    get busy() {
      return remaining > 0;
    },
    /**
     * One care action on the horse of `box`; `point` is where it happens (a point of the world).
     * @returns the outcome of the care
     */
    run(action, box, point) {
      const outcome = careFor(box, action);
      reconcile();
      const view = reactionView(outcome?.reaction);
      if (!view) return outcome;
      const seconds = horse(box)?.emote(view.emote) ?? 0;
      remaining = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
      for (const name of view.sfx) playSfx(name);
      showBubble({ key: view.bubbleKey, box, point });
      return outcome;
    },
    /** Moves on by `dt` seconds (once per frame). */
    update(dt) {
      if (remaining > 0) remaining = Math.max(0, remaining - dt);
    },
    cancel() {
      remaining = 0;
    },
  };
}
