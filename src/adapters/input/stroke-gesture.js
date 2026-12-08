// The stroke evaluation of the stable (STA-014b; docs/specs/pferdestall/STA-014b-koerperstellen-treffer.md).
// Pure: no three.js, no DOM, no timer, no clock. It turns the messages of the pointer surface
// (pointer-surface.js) into strokes per target, taps, drops and cancels, the same for mouse, finger
// and pen (rules 18, 19, 23).
//
//   createStrokeGesture({ resolve, isFoodPress = () => false })
//     -> { handle(type, message), on(type, fn) -> off, reset() }
//
//   handle takes the messages `down`, `move`, `up` and `cancel` of the surface; it answers with
//   stroke { target, x, y, pointerType, button }       a stroke counted, sent in the very handle call
//                                                      that completes the way
//   tap    { target, x, y, pointerType, button }       released without a stroke (the target may be null)
//   drop   { target, x, y, strokes, pointerType, button }   released after strokes or a dragged food
//   cancel { strokes, pointerType, button }            the device took the pointer away
//
// `resolve(x, y, { dragged })` gives the target under a point (a `Hit` of the scene's pick) or null;
// two targets are the same when kind, spot and box are. `isFoodPress(down)` says once, at the press,
// whether a food is chosen: then no strokes are counted and a press from a button or a way of at
// least `threshold` in the picture makes it dragged. `button` is the id of the button that the drag
// began on (null when it began in the picture).
//
// Way: `down` is the first counted point. A new point counts when it lies SLOP_PX from the last
// counted one (smaller tremble is ignored); the segment then goes to the run of the target when it
// is the same as at the last counted point, and the run restarts at 0 otherwise (the border segment
// counts for no target). A run of `threshold` is a stroke and the rest stays. `up` counts its point
// first, like a move. A press that began on a button and never came into the picture gives nothing.
import { createEmitter } from '../../shared/events.js';

/** Input constant (the touch slop of the platforms, Android 8 dp), not a game value. */
export const SLOP_PX = 6;

const sameTarget = (a, b) =>
  a !== null && b !== null && a.kind === b.kind && a.spot === b.spot && a.box === b.box;

export function createStrokeGesture({ resolve, isFoodPress = () => false }) {
  const emitter = createEmitter();
  let press = null;

  /** Counts the point (x, y) of a move or release; `inside` says whether it lies in the picture. */
  function count(point, inside) {
    const distance = Math.hypot(point.x - press.last.x, point.y - press.last.y);
    if (distance < SLOP_PX) return;
    const target = inside ? resolve(point.x, point.y, { dragged: true }) : null;
    if (press.food) {
      if (inside && press.lastInside) press.pictureTravel += distance;
    } else if (sameTarget(target, press.target)) {
      press.run += distance;
      while (press.run >= press.threshold) {
        press.run -= press.threshold;
        press.strokes += 1;
        emitter.emit('stroke', {
          target,
          x: point.x,
          y: point.y,
          pointerType: point.pointerType,
          button: press.button,
        });
      }
    } else {
      press.run = 0;
    }
    if (inside) press.everInside = true;
    press.last = { x: point.x, y: point.y };
    press.target = target;
    press.lastInside = inside;
  }

  function onDown(message) {
    const food = !!isFoodPress(message);
    const button = message.button ?? null;
    const inside = button === null;
    press = {
      threshold: message.threshold,
      food,
      button,
      last: { x: message.x, y: message.y },
      target: inside && !food ? resolve(message.x, message.y, { dragged: false }) : null,
      lastInside: inside,
      everInside: inside,
      run: 0,
      strokes: 0,
      pictureTravel: 0,
    };
  }

  function onMove(message) {
    if (!press) return;
    count(message, message.inside);
  }

  function onUp(message) {
    if (!press) return;
    count(message, message.inside);
    const done = press;
    press = null;
    if (!done.everInside) return;
    const common = {
      x: message.x,
      y: message.y,
      pointerType: message.pointerType,
      button: done.button,
    };
    const dragged =
      done.strokes > 0 ||
      (done.food && (done.button !== null || done.pictureTravel >= done.threshold));
    if (dragged) {
      const target = message.inside ? resolve(message.x, message.y, { dragged: true }) : null;
      emitter.emit('drop', { target, strokes: done.strokes, ...common });
    } else if (message.inside) {
      emitter.emit('tap', { target: resolve(message.x, message.y, { dragged: false }), ...common });
    }
  }

  function onCancel(message) {
    if (!press) return;
    const done = press;
    press = null;
    emitter.emit('cancel', {
      strokes: done.strokes,
      pointerType: message.pointerType,
      button: done.button,
    });
  }

  const handlers = { down: onDown, move: onMove, up: onUp, cancel: onCancel };
  return {
    handle(type, message) {
      handlers[type]?.(message);
    },
    on: (type, fn) => emitter.on(type, fn),
    reset() {
      press = null;
    },
  };
}
