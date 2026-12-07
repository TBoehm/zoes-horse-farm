// Front view of the horse's head as an inline SVG (STA-017): shows the chosen coat and head
// marking (star, blaze, snip) at once while the look is edited. The stable horses stand in profile,
// so the markings on the forehead cannot be seen on the 3D horse (architecture R11); this picture
// makes them visible in every box. Pure markup, no rule lives here; the colours come from the
// coat table of the 3D horse.
//
//   headPreviewMarkup({ coat, marking, size })   the <svg> markup (decorative)
//   markingShapeIds(marking)                     ids of the drawn marking shapes
//   toHex([r, g, b])                             '#rrggbb' from 0..1 channels
import { coatParams } from '../../../view3d/horse/coats.js';

const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);

export function toHex([r, g, b]) {
  return `#${[r, g, b].map((v) => byte(v).toString(16).padStart(2, '0')).join('')}`;
}

const SHAPES = { star: ['star'], blaze: ['blaze'], snip: ['snip'] };

export function markingShapeIds(marking) {
  return SHAPES[marking] ? [...SHAPES[marking]] : [];
}

// A pony head is drawn a little smaller than a horse head
const SCALE = { horse: 1, pony: 0.82 };

const MARKING_PATHS = {
  star: '<ellipse cx="50" cy="38" rx="5" ry="6"',
  blaze: '<path d="M46 28 Q50 24 54 28 L56 86 Q50 92 44 86 Z"',
  snip: '<ellipse cx="50" cy="96" rx="5.5" ry="4"',
};

export function headPreviewMarkup({ coat, marking, size }) {
  const params = coatParams(coat);
  const face = toHex(params.base);
  const mane = toHex(params.hair);
  const muzzle = toHex(params.muzzle);
  const scale = SCALE[size] ?? SCALE.horse;
  const shapes = markingShapeIds(marking)
    .map((id) => `${MARKING_PATHS[id]} fill="#fbf8f0" data-marking-shape="${id}"/>`)
    .join('');
  const pinto =
    coat === 'pinto' ? '<ellipse cx="68" cy="52" rx="12" ry="16" fill="#fbf8f0" />' : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="100%" height="100%" ` +
    `class="head-preview-svg" aria-hidden="true" focusable="false" data-coat="${coat}" ` +
    `data-marking="${marking}" data-size="${size}">` +
    `<g data-part="head" data-scale="${scale}" transform="translate(50 60) scale(${scale}) translate(-50 -60)">` +
    `<path d="M30 30 L24 6 L40 20 Z M70 30 L76 6 L60 20 Z" fill="${face}"/>` +
    `<path d="M36 14 Q50 4 64 14 L60 30 Q50 24 40 30 Z" fill="${mane}"/>` +
    `<path d="M32 28 Q50 20 68 28 L66 70 Q64 100 58 108 Q50 114 42 108 Q36 100 34 70 Z" ` +
    `fill="${face}" data-part="face"/>` +
    pinto +
    `<path d="M40 98 Q50 118 60 98 Q50 106 40 98 Z" fill="${muzzle}" data-part="muzzle"/>` +
    `<circle cx="45" cy="104" r="1.8" fill="#2a1f1a"/><circle cx="55" cy="104" r="1.8" fill="#2a1f1a"/>` +
    `<circle cx="41" cy="46" r="3" fill="#2a1f1a"/><circle cx="59" cy="46" r="3" fill="#2a1f1a"/>` +
    shapes +
    `</g></svg>`
  );
}
