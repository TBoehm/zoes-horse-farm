// The note over the stable when the 3D picture is lost, or when loading or leaving the stable
// fails (STA-016a, rule 10): it says the picture is back soon, optionally hints to pick a lower
// graphics level, and after the watchdog asks for a reload with a button. The texts are those of
// the pause menu of the ride (`pause.*`, `ride.graphicsContextLost`). It covers the whole stable;
// only the stable uses it (the ride screen keeps its own note).
import { h } from './dom.js';
import { t } from './i18n.js';

/**
 * @param {{ layer: HTMLElement, onReload?: () => void }} options
 */
export function createGraphicsLostOverlay({ layer, onReload = () => location.reload() }) {
  let shown = false;
  let reload = false;
  let hint = false;
  const note = h('p', {
    class: 'stable-lost-note',
    role: 'status',
    dataset: { note: 'graphics-lost' },
  });
  const hintEl = h('p', {
    class: 'stable-lost-hint',
    role: 'status',
    dataset: { note: 'graphics-hint' },
    hidden: true,
  });
  const reloadBtn = h('button', {
    class: 'btn btn-menu',
    type: 'button',
    hidden: true,
    dataset: { action: 'reload' },
    onclick: () => onReload(),
  });
  const el = h(
    'div',
    { class: 'stable-lost', hidden: true, dataset: { overlay: 'stable-lost' } },
    h('section', { class: 'panel panel-pause' }, note, hintEl, reloadBtn),
  );
  layer.append(el);

  function render() {
    el.hidden = !shown;
    note.textContent = t(reload ? 'pause.graphicsReload' : 'pause.graphicsLost');
    hintEl.textContent = t('ride.graphicsContextLost');
    hintEl.hidden = !hint || reload;
    reloadBtn.textContent = t('pause.reload');
    reloadBtn.hidden = !reload;
  }
  render();

  return {
    el,
    get shown() {
      return shown;
    },
    /** The picture is gone for a moment; `hint`: also tell to pick a lower graphics level. */
    show({ hint: withHint = false } = {}) {
      shown = true;
      hint = withHint;
      render();
    },
    /** The picture did not come back (or the stable could not be built): ask for a reload. */
    showReload() {
      shown = true;
      reload = true;
      render();
      reloadBtn.focus?.({ preventScroll: true });
    },
    hide() {
      shown = false;
      reload = false;
      hint = false;
      render();
    },
    relabel: render,
    dispose() {
      el.remove();
    },
  };
}
