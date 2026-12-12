// The symbol of the concentrate feed (stable concept R46 to R48): an ear of grain in a cream ring,
// inline SVG (no files, the asset rule), no red tone (rule 15). It stands next to the horse's name
// in the main menu, the ride display and the parcours selection, and in the announcement of the
// riding arena. Without a label it is decoration (the text next to it says it); with a label it is
// an image for assistive tech.
import { h } from './dom.js';

const ICON_NS = 'http://www.w3.org/2000/svg';
const RING = '#f6ecd6';
const GRAIN = '#e0b43c';
const OUTLINE = '#8a5a2b';
const STEM = '#4f9a3a';

const grain = (cx, cy, tilt) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="2.1" ry="3.1" transform="rotate(${tilt} ${cx} ${cy})" fill="${GRAIN}" stroke="${OUTLINE}" stroke-width="0.9"/>`;

/**
 * @param {typeof h} [make] element factory
 * @param {string|null} [label] text for assistive tech; without it the icon is hidden from them
 * @returns {HTMLElement} `<span class="announce-icon boost-icon">` with the SVG
 */
export function boostIcon(make = h, label = null) {
  const props = { class: 'announce-icon boost-icon' };
  if (label) Object.assign(props, { role: 'img', 'aria-label': label });
  else props['aria-hidden'] = 'true';
  const el = make('span', props);
  el.innerHTML =
    `<svg xmlns="${ICON_NS}" viewBox="0 0 24 24" width="100%" height="100%" focusable="false">` +
    `<circle cx="12" cy="12" r="11" fill="${RING}"/>` +
    `<path d="M12 21 V8" fill="none" stroke="${STEM}" stroke-width="1.8" stroke-linecap="round"/>` +
    grain(9.2, 16, -28) +
    grain(14.8, 16, 28) +
    grain(9.2, 11.6, -28) +
    grain(14.8, 11.6, 28) +
    `<ellipse cx="12" cy="6.2" rx="2.1" ry="3.3" fill="${GRAIN}" stroke="${OUTLINE}" stroke-width="0.9"/>` +
    `</svg>`;
  return el;
}
