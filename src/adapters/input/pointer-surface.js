// The pointer surface of the stable stage (STA-014a; docs/specs/pferdestall/STA-014a-zeiger-box-treffer.md).
// Turns the Pointer Events of one element into a few plain messages for mouse, finger and pen alike:
//
//   createPointerSurface(element, { minTravel = TUNING.stable.strokeMinTravel })
//     -> { on(type, fn) -> off, dispose() }
//
//   down    { x, y, travel: 0, threshold, pointerType }   a pointer was pressed on the element
//   move    { x, y, travel, pointerType }                 the pressed pointer moved
//   up      { x, y, travel, inside, pointerType }         the pressed pointer was released
//   tap     { x, y, pointerType }                         right after `up`, when `inside` and the
//                                                         travel is below the threshold
//   cancel  { x, y, travel, pointerType }                 the device took the pointer away (system
//                                                         gesture, lost capture); no up, no tap
//
// x and y are CSS pixels from the top left of the element; `travel` is the length of the way since
// the press (the sum of the segments, the release point included); `threshold` is `minTravel` times
// the shorter side of the element at the press (of the window when the element has no size).
// Only the first pressed pointer counts (the mouse only with its main button); every other pointer
// stays silent, also after the first one has ended, until it is pressed anew. A release over
// another element (a HUD button) or outside of the rectangle is `inside: false`.
//
// The messages are sent synchronously from the browser handler: no timer, no queue, and no knowledge
// of the state of the game (rule 23, a new tap acts at once). The surface never stops the
// propagation: the unlock of the audio and the input mode listen for `pointerdown` and `pointerup`
// at the window. It sets `touch-action: none` and the user-select properties inline and gives the
// old values back on `dispose`, and it prevents the default of the events that would scroll, zoom,
// select or drag (rules 23, 36).
import { TUNING } from '../../domain/sim/tuning.js';
import { createEmitter } from '../../shared/events.js';

const STYLES = ['touch-action', 'user-select', '-webkit-user-select', '-webkit-touch-callout'];
const NOT_PASSIVE = { passive: false };
const PREVENTED = ['selectstart', 'dragstart', 'contextmenu', 'gesturestart', 'gesturechange'];

export function createPointerSurface(element, { minTravel = TUNING.stable.strokeMinTravel } = {}) {
  const emitter = createEmitter();
  const win = element.ownerDocument.defaultView;
  const doc = element.ownerDocument;
  let active = null; // { id, last: { x, y }, travel, threshold }
  let disposed = false;

  const previous = STYLES.map((name) => [name, element.style.getPropertyValue(name)]);
  for (const name of STYLES) element.style.setProperty(name, 'none');

  const local = (event) => {
    const rect = element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  function insideAt(event) {
    const rect = element.getBoundingClientRect();
    const { x, y } = local(event);
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return false;
    if (typeof doc.elementFromPoint !== 'function') return true;
    const found = doc.elementFromPoint(event.clientX, event.clientY);
    return !!found && element.contains(found);
  }

  function thresholdNow() {
    const rect = element.getBoundingClientRect();
    const short =
      rect.width > 0 && rect.height > 0
        ? Math.min(rect.width, rect.height)
        : Math.min(win.innerWidth, win.innerHeight);
    return minTravel * short;
  }

  /** Adds the segment up to the event and returns the point. */
  function advance(event) {
    const point = local(event);
    active.travel += Math.hypot(point.x - active.last.x, point.y - active.last.y);
    active.last = point;
    return point;
  }

  function onDown(event) {
    event.preventDefault();
    if (active) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = local(event);
    active = { id: event.pointerId, last: point, travel: 0, threshold: thresholdNow() };
    try {
      element.setPointerCapture?.(event.pointerId);
    } catch {
      // capture is only a help: without it the window hears the move and the release
    }
    emitter.emit('down', {
      x: point.x,
      y: point.y,
      travel: 0,
      threshold: active.threshold,
      pointerType: event.pointerType,
    });
  }

  function onMove(event) {
    if (!active || event.pointerId !== active.id) return;
    event.preventDefault();
    const point = advance(event);
    emitter.emit('move', {
      x: point.x,
      y: point.y,
      travel: active.travel,
      pointerType: event.pointerType,
    });
  }

  function onUp(event) {
    if (!active || event.pointerId !== active.id) return;
    const point = advance(event);
    const { travel, threshold } = active;
    active = null;
    const inside = insideAt(event);
    const { pointerType } = event;
    emitter.emit('up', { x: point.x, y: point.y, travel, inside, pointerType });
    if (inside && travel < threshold) emitter.emit('tap', { x: point.x, y: point.y, pointerType });
  }

  function onCancel(event) {
    if (!active || event.pointerId !== active.id) return;
    const point = advance(event);
    const { travel } = active;
    active = null;
    emitter.emit('cancel', { x: point.x, y: point.y, travel, pointerType: event.pointerType });
  }

  const prevent = (event) => event.preventDefault();
  const onWheel = (event) => {
    if (event.ctrlKey) event.preventDefault();
  };

  const bindings = [
    [element, 'pointerdown', onDown],
    [win, 'pointermove', onMove],
    [win, 'pointerup', onUp],
    [win, 'pointercancel', onCancel],
    [win, 'lostpointercapture', onCancel],
    [element, 'wheel', onWheel],
    ...PREVENTED.map((type) => [element, type, prevent]),
  ];
  for (const [target, type, fn] of bindings) target.addEventListener(type, fn, NOT_PASSIVE);

  return {
    on: (type, fn) => emitter.on(type, fn),
    dispose() {
      if (disposed) return;
      disposed = true;
      active = null;
      for (const [target, type, fn] of bindings) target.removeEventListener(type, fn, NOT_PASSIVE);
      for (const [name, value] of previous) {
        if (value) element.style.setProperty(name, value);
        else element.style.removeProperty(name);
      }
    },
  };
}
