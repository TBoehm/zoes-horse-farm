// Short toast for announcements without interrupting what the child does: an instantly awarded
// badge (rule 49, `profile/badge-toast.js`) and "a new horse is moving in" (rule 26, STA-022b).
// Small and at the bottom centre, so that it does not cover the course HUD (top left). In touch
// mode it sits in the free gap between the joystick and the Gallop/Jump buttons instead; a screen
// with its own free area (the stable) sets it with `setToastArea`.
import { t } from './i18n.js';
import { h } from './dom.js';

const MAX_VISIBLE = 3;
const MAX_VISIBLE_LOW_SCREEN = 2;
const LOW_SCREEN_HEIGHT = 520;

/**
 * Stack positions of the toasts that are waiting or showing (oldest first).
 * @returns {{ index: number, visible: boolean }[]}
 */
export function toastSlots(count, maxVisible) {
  return Array.from({ length: count }, (_, index) => ({ index, visible: index < maxVisible }));
}

const STACK_GAP = 6;
const GAP_MARGIN = 8;
const GAP_MIN_WIDTH = 120;

/** Bottom offsets (px) of stacked toasts from `base`: each one sits above the previous ones. */
export function stackOffsets(heights, gap = STACK_GAP, base = 0) {
  const offsets = [];
  let offset = base;
  for (const height of heights) {
    offsets.push(offset);
    offset += height + gap;
  }
  return offsets;
}

/**
 * Horizontal placement inside the free gap between two touch-control groups (viewport px).
 * @param {number} leftEdge right edge of the left group
 * @param {number} rightEdge left edge of the right group
 * @returns {{ x: number, maxWidth: number }} centre of the gap and the widest allowed toast
 */
export function toastGap(
  leftEdge,
  rightEdge,
  { margin = GAP_MARGIN, minWidth = GAP_MIN_WIDTH } = {},
) {
  return {
    x: (leftEdge + rightEdge) / 2,
    maxWidth: Math.max(minWidth, rightEdge - leftEdge - margin * 2),
  };
}

// The touch controls only exist while a ride with touch input is running
function touchGap() {
  const left = document.querySelector('.touch-left')?.getBoundingClientRect();
  const right = document.querySelector('.touch-right')?.getBoundingClientRect();
  if (!left || !right || !left.width || !right.width) return null;
  return toastGap(left.right, right.left);
}

// A screen with its own free area tells where the toasts of its layer go: `fn()` returns
// { x, maxWidth, bottom } (viewport px) or null
const areas = new WeakMap();

/** Sets (or, with `null`, removes) the area function of `layer`; the toasts are placed again. */
export function setToastArea(layer, fn) {
  if (typeof fn === 'function') areas.set(layer, fn);
  else areas.delete(layer);
  layout(layer);
}

// A toast that is waiting for a free slot starts its timer only when it becomes visible
const starters = new WeakMap();

function layout(layer) {
  const max = window.innerHeight <= LOW_SCREEN_HEIGHT ? MAX_VISIBLE_LOW_SCREEN : MAX_VISIBLE;
  const active = [...layer.querySelectorAll('.badge-toast:not(.is-leaving)')];
  const area = areas.get(layer)?.() ?? null;
  const gap = area ?? touchGap();
  const slots = toastSlots(active.length, max);
  slots.forEach((slot, i) => {
    const el = active[i];
    el.hidden = !slot.visible;
    if (gap) {
      el.style.setProperty('--toast-x', `${gap.x}px`);
      el.style.setProperty('--toast-max-w', `${gap.maxWidth}px`);
    } else {
      el.style.removeProperty('--toast-x');
      el.style.removeProperty('--toast-max-w');
    }
  });
  // Heights are measured after the width limit is set: a narrow toast may wrap to two lines
  const shown = active.filter((_, i) => slots[i].visible);
  stackOffsets(
    shown.map((el) => el.offsetHeight),
    STACK_GAP,
    area?.bottom ?? 0,
  ).forEach((offset, i) => {
    shown[i].style.setProperty('--toast-bottom', `${offset}px`);
    starters.get(shown[i])?.();
  });
}

// Turning the device or resizing the window moves the touch controls: place the toasts again
const layers = new Set();
let watchingResize = false;
function watchResize() {
  if (watchingResize) return;
  watchingResize = true;
  window.addEventListener('resize', () => layers.forEach(layout));
}

const ICON_NS = 'http://www.w3.org/2000/svg';
const HEAD_COLOR = '#d9a066';
const STAR_COLOR = '#e0b43c';
const RING_COLOR = '#f6ecd6';

/** Symbol "new horse": a horse head with a star (inline SVG, no red). */
export function newHorseIcon(make = h) {
  const el = make('span', { class: 'announce-icon', 'aria-hidden': 'true' });
  el.innerHTML =
    `<svg xmlns="${ICON_NS}" viewBox="0 0 24 24" width="100%" height="100%" focusable="false">` +
    `<circle cx="12" cy="12" r="11" fill="${RING_COLOR}"/>` +
    `<path d="M5 19 L7 10 Q9 5 14 5 L17 8 L20 11 L19 14 L15 13 L12 19 Z" fill="${HEAD_COLOR}"/>` +
    `<path d="M18 2 L19.2 4.6 L22 5 L20 7 L20.5 9.8 L18 8.5 L15.5 9.8 L16 7 L14 5 L16.8 4.6 Z" fill="${STAR_COLOR}"/>` +
    `</svg>`;
  return el;
}

/**
 * Shows one toast in `layer`. `icon` is a node (or null), `id` goes to `data-toast`.
 * @returns {HTMLElement}
 */
export function showAnnounceToast(layer, { id, icon, text }, durationMs = 3200) {
  const el = h(
    'div',
    { class: 'badge-toast', role: 'status', dataset: { toast: id } },
    icon,
    h('span', {}, text),
  );
  let started = false;
  starters.set(el, () => {
    if (started) return;
    started = true;
    setTimeout(() => {
      el.classList.add('is-leaving');
      layout(layer); // the others move down right away
    }, durationMs - 400);
    setTimeout(() => {
      el.remove();
      layout(layer);
    }, durationMs);
  });
  layer.append(el);
  layers.add(layer);
  watchResize();
  layout(layer);
  return el;
}

/** "A new horse is moving into your stable!" (rule 26), without a name or a box. */
export function showNewHorseToast(layer) {
  return showAnnounceToast(layer, {
    id: 'newHorse',
    icon: newHorseIcon(h),
    text: t('stable.announce'),
  });
}
