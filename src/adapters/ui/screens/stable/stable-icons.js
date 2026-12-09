// Inline SVG symbols of the stable (STA-016a): feed, tools, actions, needs, arrows, ride choice and
// move-in conditions. No files (the asset rule), no animation, no red tone (rule 15). Strokes use
// `currentColor`, so a greyed-out button shows a pale symbol. Later tickets only use these ids.
//
//   ICON_IDS            every id
//   iconMarkup(id)      the <svg> markup (throws for an unknown id)
//   createIcon(id)      a <span class="stable-icon"> holding the markup (aria-hidden)
//   iconColors(id)      the fixed colours of an icon, '#rrggbb' (for the colour tests)
//   hueOf('#rrggbb')    { hue (degrees), saturation, value }

const SKIN = '#d9a066';
const WOOD = '#8a5a2b';
const GOLD = '#e0b43c';
const GREEN = '#5fa64a';
const BLUE = '#4a90c8';
const GREY = '#9aa3ad';
const CREAM = '#f6ecd6';
const ORANGE = '#e8892b';
const LEAF = '#4f9a3a';
const SAND = '#d8c08a';

const s = (extra = '') => `fill="none" stroke="currentColor" stroke-width="1.8" ${extra}`;
const line = (d, extra = '') =>
  `<path d="${d}" ${s(`stroke-linecap="round" stroke-linejoin="round" ${extra}`)}/>`;
const fill = (d, color, extra = '') => `<path d="${d}" fill="${color}" ${extra}/>`;
const thick = (d, width = 2.6) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circle = (cx, cy, r, color) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;

// A horse head in side view, used by several action icons
const HEAD = fill('M5 18 L7 9 Q9 4 14 4 L17 7 L20 10 L19 13 L15 12 L12 18 Z', SKIN);

const BODIES = {
  // food and water
  hay: [
    fill('M4 18 L6 9 L10 14 L12 6 L15 14 L19 8 L20 18 Z', GOLD),
    line('M4 18 H20'),
    line('M8 18 L9 11 M13 18 L12 10 M17 18 L16 11'),
  ],
  water: [
    fill('M12 3 Q18 11 18 15 A6 6 0 0 1 6 15 Q6 11 12 3 Z', BLUE),
    line('M9 15 Q9 18 12 18', 'stroke="#ffffff"'),
  ],
  // a panicle: a thick stem and six fat grains on both sides
  oats: [
    thick('M12 22 V8'),
    fill('M12 3 Q8 3 8 7 Q12 8 12 3 Z', GOLD),
    fill('M12 3 Q16 3 16 7 Q12 8 12 3 Z', GOLD),
    fill('M12 9 Q7 8 6 13 Q11 14 12 9 Z', GOLD),
    fill('M12 9 Q17 8 18 13 Q13 14 12 9 Z', GOLD),
    fill('M12 15 Q7 14 6 19 Q11 20 12 15 Z', GOLD),
    fill('M12 15 Q17 14 18 19 Q13 20 12 15 Z', GOLD),
  ],
  carrot: [
    fill('M7 9 Q14 6 18 10 L6 20 Q4 14 7 9 Z', ORANGE),
    fill('M16 9 L19 4 L21 8 Z', GREEN),
    fill('M16 9 L22 6 L20 11 Z', LEAF),
  ],
  // a green apple: no red anywhere
  apple: [
    fill('M12 8 Q6 5 5 12 Q5 20 10 20 Q12 19 14 20 Q19 20 19 12 Q18 5 12 8 Z', '#8cc152'),
    line('M12 8 Q12 5 14 3'),
    fill('M14 4 Q18 3 18 6 Q15 7 14 4 Z', LEAF),
  ],
  // grooming tools
  curry: [circle(12, 12, 8, WOOD), circle(12, 12, 5.5, SAND), line('M9 12 H15 M12 9 V15')],
  dandy: [
    fill('M4 10 H20 V15 H4 Z', WOOD),
    line('M6 15 V19 M9 15 V19 M12 15 V19 M15 15 V19 M18 15 V19'),
  ],
  body: [
    fill('M3 9 Q12 5 21 9 V15 Q12 19 3 15 Z', WOOD),
    line('M6 11 Q12 9 18 11 M6 14 Q12 12 18 14', 'stroke="#f6ecd6"'),
  ],
  sponge: [
    fill('M5 9 Q8 5 12 7 Q17 4 19 10 Q21 15 17 18 Q12 20 7 18 Q3 14 5 9 Z', GOLD),
    circle(9, 11, 1, CREAM),
    circle(14, 10, 1.2, CREAM),
    circle(12, 15, 1, CREAM),
  ],
  comb: [
    fill('M4 7 H20 V12 H4 Z', WOOD),
    line('M6 12 V18 M9 12 V18 M12 12 V18 M15 12 V18 M18 12 V18'),
  ],
  hoofPick: [
    line('M5 20 L13 9'),
    fill('M13 9 Q17 3 21 7 Q18 7 17 10 Z', GREY),
    fill('M3 19 L7 22 L9 19 L5 17 Z', WOOD),
  ],
  hand: [
    fill(
      'M7 21 Q4 16 6 12 L8 8 L10 10 L10 5 L12.5 5 L12.5 10 L14.5 6 L17 7 L15.5 12 L19 11 Q20 15 17 21 Z',
      SKIN,
    ),
    line(
      'M7 21 Q4 16 6 12 L8 8 L10 10 L10 5 L12.5 5 L12.5 10 L14.5 6 L17 7 L15.5 12 L19 11 Q20 15 17 21 Z',
    ),
  ],
  fork: [line('M12 21 V10'), line('M7 4 V9 Q7 11 12 11 Q17 11 17 9 V4 M12 4 V11')],
  straw: [
    fill('M3 19 L8 8 L10 8 L7 19 Z', GOLD),
    fill('M8 19 L12 6 L14 6 L12 19 Z', GOLD),
    fill('M13 19 L17 8 L19 9 L16 19 Z', GOLD),
    line('M3 19 H21'),
  ],
  dryWalk: [
    circle(8, 6, 2.5, SKIN),
    line('M8 9 V15 L5 21 M8 15 L11 21 M8 11 L13 13'),
    line('M13 13 H20 Q21 16 18 17', 'stroke="#8a5a2b"'),
  ],
  wash: [
    fill('M4 7 H13 V11 H4 Z', GREY),
    line('M13 9 H18'),
    fill('M15 12 Q16 15 15 17 Q13 15 15 12 Z', BLUE),
    fill('M19 13 Q20 16 19 18 Q17 16 19 13 Z', BLUE),
    fill('M11 15 Q12 18 11 20 Q9 18 11 15 Z', BLUE),
  ],
  blanketOn: [
    fill('M4 8 Q12 4 20 8 L19 17 Q12 20 5 17 Z', BLUE),
    line('M7 11 Q12 9 17 11 M7 14 Q12 12 17 14', 'stroke="#f6ecd6"'),
  ],
  // the blanket lifted off the back: tilted up on one side, in the blanket colour of the scene
  blanketOff: [
    fill('M4 14 Q10 8 17 9 L20 19 Q12 21 6 19 Z', BLUE),
    line('M7 13 Q12 12 17 14', 'stroke="#f6ecd6"'),
    line('M3 7 Q6 3 10 4'),
  ],
  // the four needs: calm colours, no exclamation mark, no alarm sign
  // hunger: a bale of hay with two straps and a few stalks on top (not a crown)
  'need-hunger': [
    fill('M4 10 H20 V20 H4 Z', GOLD),
    line('M4 10 H20 V20 H4 Z'),
    line('M9 10 V20 M15 10 V20'),
    line('M7 10 L6 5 M12 10 V4 M17 10 L18 5'),
  ],
  // thirst: an empty-looking bucket with a wave of water in it
  'need-thirst': [
    fill('M5 9 H19 L17 21 H7 Z', GREY),
    fill('M5.6 12 Q8.5 9.5 12 12 Q15.5 14.5 18.4 12 L17.8 15 Q15 17 12 15 Q9 13 6 15 Z', BLUE),
    line('M5 9 H19 L17 21 H7 Z'),
  ],
  'need-grooming': [
    fill('M3 9 Q12 5 21 9 V15 Q12 19 3 15 Z', WOOD),
    line('M6 12 H18', 'stroke="#f6ecd6"'),
  ],
  // sweaty: a horse head with beads of sweat
  'need-sweaty': [
    HEAD,
    line('M5 18 L7 9 Q9 4 14 4 L17 7 L20 10 L19 13 L15 12 L12 18 Z'),
    fill('M3 3 Q5 6 5 7 A2 2 0 0 1 1 7 Q1 6 3 3 Z', BLUE),
    fill('M21 15 Q23 18 23 19 A2 2 0 0 1 19 19 Q19 18 21 15 Z', BLUE),
    fill('M14 16 Q16 19 16 20 A2 2 0 0 1 12 20 Q12 19 14 16 Z', BLUE),
  ],
  // the seven actions of the close view
  'action-feed': [
    fill('M3 12 H21 L19 20 H5 Z', WOOD),
    fill('M5 12 L7 6 L10 10 L12 4 L15 10 L18 6 L19 12 Z', GOLD),
  ],
  'action-groom': [
    fill('M3 10 Q12 6 21 10 V15 Q12 19 3 15 Z', WOOD),
    line('M7 12 Q12 10 17 12', 'stroke="#f6ecd6"'),
  ],
  'action-pet': [
    fill(
      'M6 20 Q3 15 5 11 L7 7 L9 9 L9 4 L11.5 4 L11.5 9 L13.5 5 L16 6 L14.5 11 L18 10 Q19 14 16 20 Z',
      SKIN,
    ),
    line('M19 4 Q21 6 19 8 M21 2 Q24 6 21 10'),
  ],
  'action-box': [fill('M3 20 V10 L12 4 L21 10 V20 Z', WOOD), fill('M9 20 V13 H15 V20 Z', CREAM)],
  'action-afterRide': [
    fill('M4 8 Q12 4 20 8 L19 17 Q12 20 5 17 Z', GREEN),
    fill('M15 3 Q17 6 16 8 Q13 6 15 3 Z', BLUE),
  ],
  'action-looks': [
    HEAD,
    line('M5 18 L7 9 Q9 4 14 4 L17 7 L20 10 L19 13 L15 12 L12 18 Z'),
    circle(14, 8, 1, '#2b1d12'),
  ],
  'action-ride': [
    HEAD,
    fill('M6 17 Q12 12 18 17 L18 19 H6 Z', GREEN),
    line('M5 18 L7 9 Q9 4 14 4 L17 7 L20 10 L19 13 L15 12 L12 18 Z'),
  ],
  // the three arrows are drawn alike: a head and a shaft
  back: [line('M15 5 L8 12 L15 19'), line('M8 12 H21')],
  prev: [line('M15 5 L8 12 L15 19'), line('M8 12 H21')],
  next: [line('M9 5 L16 12 L9 19'), line('M16 12 H3')],
  rideFree: [fill('M3 19 Q12 8 21 19 Z', GREEN), circle(17, 7, 3, GOLD)],
  rideCourse: [line('M5 21 V4'), fill('M5 4 H17 L14 8 L17 12 H5 Z', GREEN), line('M3 21 H21')],
  // the three move-in conditions (a free box): a pole, a rosette and a care brush
  'free-course': [
    line('M4 19 H20'),
    fill('M5 19 L7 10 H9 L11 19 Z', WOOD),
    fill('M13 19 L15 10 H17 L19 19 Z', WOOD),
    fill('M6 11 H18 V13 H6 Z', GOLD),
  ],
  'free-badges': [
    circle(12, 10, 6, GOLD),
    circle(12, 10, 3, CREAM),
    fill('M8 15 L6 22 L12 19 L18 22 L16 15 Z', BLUE),
  ],
  'free-cared': [
    HEAD,
    line('M5 18 L7 9 Q9 4 14 4 L17 7 L20 10 L19 13 L15 12 L12 18 Z'),
    fill('M16 14 Q19 14 19 17 Q16 19 14 17 Z', GREEN),
  ],
};

export const ICON_IDS = Object.freeze(Object.keys(BODIES));

export function iconMarkup(id) {
  const body = BODIES[id];
  if (!body) throw new Error(`Unknown stable icon "${String(id)}"`);
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="100%" height="100%" ' +
    `aria-hidden="true" focusable="false">${body.join('')}</svg>`
  );
}

/** A span with the icon; it never takes part in pointer events (see stable.css). */
export function createIcon(id) {
  const el = document.createElement('span');
  el.className = `stable-icon stable-icon-${id}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = iconMarkup(id); // static markup of this file, never user text
  return el;
}

/** The fixed colours of an icon (lower case '#rrggbb'). */
export function iconColors(id) {
  return [...new Set((iconMarkup(id).match(/#[0-9a-fA-F]{6}/g) ?? []).map((c) => c.toLowerCase()))];
}

/** Hue in degrees (0..360), saturation and value (0..1) of '#rrggbb'. */
export function hueOf(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta > 0) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue = (hue * 60 + 360) % 360;
  }
  return { hue, saturation: max === 0 ? 0 : delta / max, value: max };
}
