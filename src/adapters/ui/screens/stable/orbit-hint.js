// The hint after "this spot is already clean" (STA-031; docs/specs/pferdestall/STA-031-rundum-putzen.md):
// a ring round the open spot, or a glow on the turn button that leads toward it. It is shown for
// `TUNING.stable.orbit.hintS` seconds and goes at once when the view is turned by hand. Display only:
// what it points at is decided by `orbit.js` (orbitHint) and the groom selection.
//
//   createOrbitHint({ root, project, button, seconds }) -> { show, clear, frame(dt), shown }
//     show({ spot, point }) | show({ dir })   the ring at the screen place of `point` / the glow on
//                                             the left (-1) or right (1) turn button
//     frame(dt)                               time passes (a ring follows its point)
import { TUNING } from '../../../../domain/sim/tuning.js';
import { h } from '../../dom.js';

const BUTTONS = Object.freeze({ '-1': 'orbitLeft', 1: 'orbitRight' });

export function createOrbitHint({ root, project, button, seconds = TUNING.stable.orbit.hintS }) {
  const ring = h('div', { class: 'stable-hint', 'aria-hidden': 'true', hidden: true });
  root.append(ring);
  let current = null; // { point, glow, remaining }

  function placeRing() {
    const at = current?.point ? project(current.point) : null;
    ring.hidden = !at?.visible;
    if (at?.visible) {
      ring.style.left = `${Math.round(at.x)}px`;
      ring.style.top = `${Math.round(at.y)}px`;
    }
  }

  function clear() {
    if (current?.glow) button(current.glow)?.removeAttribute('data-hint');
    current = null;
    ring.hidden = true;
  }

  return {
    show(hint) {
      clear();
      current = { point: null, glow: null, remaining: seconds };
      if (hint?.point) current.point = hint.point;
      else if (hint?.dir === -1 || hint?.dir === 1) {
        current.glow = BUTTONS[hint.dir];
        button(current.glow)?.setAttribute('data-hint', 'true');
      } else current = null;
      placeRing();
    },
    clear,
    frame(dt) {
      if (!current) return;
      current.remaining -= dt;
      if (current.remaining <= 0) clear();
      else placeRing();
    },
    get shown() {
      return current !== null;
    },
    dispose() {
      clear();
      ring.remove();
    },
  };
}
