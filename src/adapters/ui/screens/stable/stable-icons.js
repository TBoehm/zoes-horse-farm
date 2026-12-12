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
const STRAW = '#e6cf8f';
const BRISTLE_LINE = '#9c7424'; // 3:1 against the button backgrounds #fff4e0 and #f3dfba
const BRISTLE_SOFT = '#8a6a4a';
const TOOTH = '#5c6670';
const WOOD_DARK = '#5e3c1a';
const LEATHER = '#a8703a';
const BRISTLE_DARK = '#4a3524';
const RUBBER_DARK = '#2f6a9a';
const METAL = '#7d8791'; // 3:1 against the button backgrounds
const SPONGE_PORE = '#b98a22';

const s = (extra = '', color = 'currentColor', width = 1.8) =>
  `fill="none" stroke="${color}" stroke-width="${width}" ${extra}`;
// `extra` may carry its own `stroke="#rrggbb"`, which replaces the default current colour
const line = (d, extra = '') => {
  const own = /stroke="([^"]+)"/.exec(extra);
  const rest = extra.replace(/stroke="[^"]+"/, '');
  return `<path d="${d}" ${s(`stroke-linecap="round" stroke-linejoin="round" ${rest}`, own ? own[1] : 'currentColor')}/>`;
};
const fill = (d, color, extra = '') => `<path d="${d}" fill="${color}" ${extra}/>`;
const thick = (d, width = 2.6) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
// a stroke with its own colour and width, for strokes that must not follow currentColor
const pen = (d, color, width) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const OUTLINE = 'stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"';
// a ring of short dashes: reads as the rubber teeth of a curry comb
const ring = (cx, cy, r, color) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="1.7" stroke-dasharray="1.1 1.4" stroke-linecap="round"/>`;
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
  // a treat: a round biscuit with a few dark crumbs (the extra "Leckerli"/"Treat", STA-032b)
  treat: [
    fill('M12 4 Q20 4 20 12 Q20 20 12 20 Q4 20 4 12 Q4 4 12 4 Z', SKIN, OUTLINE),
    circle(9, 10, 1.1, WOOD),
    circle(14.5, 9, 1, WOOD),
    circle(12, 14.5, 1.2, WOOD),
    circle(16, 14, 0.9, WOOD),
  ],
  // the three kinds of concentrate feed (STA-032b): oats are the panicle above, muesli a bowl with
  // mixed bits, pellets a bowl with short dark cylinders
  muesli: [
    fill('M3 12 H21 Q20 20 12 20 Q4 20 3 12 Z', WOOD, OUTLINE),
    circle(8, 10.5, 1.5, GOLD),
    circle(12, 9.5, 1.6, ORANGE),
    circle(16, 10.5, 1.5, GOLD),
    circle(10, 7.5, 1.2, LEAF),
    circle(14, 7.2, 1.2, STRAW),
  ],
  pellets: [
    fill('M3 12 H21 Q20 20 12 20 Q4 20 3 12 Z', WOOD, OUTLINE),
    `<ellipse cx="8" cy="10.5" rx="2" ry="1.2" fill="${WOOD_DARK}"/>`,
    `<ellipse cx="12.5" cy="9.5" rx="2" ry="1.2" fill="${WOOD_DARK}"/>`,
    `<ellipse cx="16.5" cy="10.5" rx="2" ry="1.2" fill="${WOOD_DARK}"/>`,
    `<ellipse cx="10" cy="7.6" rx="2" ry="1.2" fill="${WOOD_DARK}"/>`,
    `<ellipse cx="14.5" cy="7.3" rx="2" ry="1.2" fill="${WOOD_DARK}"/>`,
  ],
  // the feeding place (STA-032b): a roofed trough on two posts
  feedStand: [
    fill('M2 8 L12 3 L22 8 Z', WOOD, OUTLINE),
    line('M5 8 V20 M19 8 V20'),
    fill('M4 14 H20 L18.5 19 H5.5 Z', STRAW, OUTLINE),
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
  // Grooming tools: each one has its own silhouette (STA-016a), drawn after the real tool.
  // curry: a round rubber curry comb, concentric rings of short rubber teeth (dashes), a thumb dot
  curry: [
    fill('M12 2.5 A9.5 9.5 0 1 1 11.99 2.5 Z', BLUE),
    ring(12, 12, 7, RUBBER_DARK),
    ring(12, 12, 4, RUBBER_DARK),
    circle(12, 12, 1.2, RUBBER_DARK),
    `<circle cx="12" cy="12" r="9.5" ${s('', 'currentColor', 1.4)}/>`,
  ],
  // dandy: a short wooden back with a handle groove and a wide, dense block of long, stiff bristles
  // (an outlined block, not separate teeth, so it differs from the comb)
  dandy: [
    fill('M3 3 H21 V8.5 H3 Z', WOOD, OUTLINE),
    fill('M7 5 H17 V6.8 H7 Z', WOOD_DARK),
    fill(
      'M2.5 8.5 H21.5 L21 18 L19.5 20 L17.5 18.5 L15.5 20.5 L13.5 18.5 L11.5 20.5 L9.5 18.5 L7.5 20.5 L5.5 18.5 L3.5 20 L3 18 Z',
      STRAW,
      OUTLINE,
    ),
    pen(
      'M5.5 10.5 V17 M8 10.5 V17.5 M10.5 10.5 V18 M13 10.5 V18 M15.5 10.5 V17.5 M18 10.5 V17',
      BRISTLE_LINE,
      1.1,
    ),
  ],
  // body: an oval brush seen from the side: a leather hand strap arching over a wide wooden back
  // and a flat, dense pad of short dark bristles
  body: [
    `<path d="M5.5 8 Q12 -0.5 18.5 8" fill="none" stroke="${LEATHER}" stroke-width="2.6" stroke-linecap="round"/>`,
    fill('M2 8 H22 Q23 11 21.5 12 H2.5 Q1 11 2 8 Z', WOOD, OUTLINE),
    fill('M2.5 12 H21.5 Q22.5 18 18 19 H6 Q1.5 18 2.5 12 Z', BRISTLE_DARK),
    pen(
      'M5 13.5 V17 M7.5 13.5 V18 M10 13.5 V18.5 M12.5 13.5 V18.5 M15 13.5 V18.5 M17.5 13.5 V18 M20 13.5 V17',
      BRISTLE_SOFT,
      1,
    ),
  ],
  // sponge: a yellow, bumpy block full of pores of different sizes, with a drip
  sponge: [
    fill(
      'M4 8 Q4 4 8 5 Q12 3 16 5 Q20 4 20 9 Q22 12 20 15 Q20 19 16 18.5 Q12 20 8 18.5 Q4 19 4 15 Q2 12 4 8 Z',
      GOLD,
      OUTLINE,
    ),
    `<ellipse cx="9" cy="9.5" rx="1.7" ry="1.3" fill="${SPONGE_PORE}"/>`,
    `<ellipse cx="15.5" cy="8.5" rx="1.2" ry="1" fill="${SPONGE_PORE}"/>`,
    `<ellipse cx="13" cy="13" rx="2" ry="1.5" fill="${SPONGE_PORE}"/>`,
    `<ellipse cx="7.5" cy="14.5" rx="1" ry="0.8" fill="${SPONGE_PORE}"/>`,
    `<ellipse cx="17.5" cy="14.5" rx="1.1" ry="0.9" fill="${SPONGE_PORE}"/>`,
    fill('M19 18 Q21 21 21 22 A2 2 0 0 1 17 22 Q17 21 19 18 Z', BLUE),
  ],
  // comb: a mane comb: a green plastic spine and five long, thin, evenly spaced teeth
  comb: [
    fill(
      'M2.5 3 H21.5 Q22.5 3 22.5 4 V8 Q22.5 9 21.5 9 H2.5 Q1.5 9 1.5 8 V4 Q1.5 3 2.5 3 Z',
      GREEN,
      OUTLINE,
    ),
    pen('M4.5 9.5 V21 M8.3 9.5 V21 M12 9.5 V21 M15.7 9.5 V21 M19.5 9.5 V21', TOOTH, 1.9),
  ],
  // hoofPick: a blue rubber grip, a metal shaft and a small hook at the tip, a bristle brush on the grip
  hoofPick: [
    pen('M4.5 19.5 L10 14', 'currentColor', 6.8),
    pen('M4.5 19.5 L10 14', BLUE, 5.2),
    pen('M10 14 L17 7 Q19.5 4.5 21.5 7.5 L19.5 9', 'currentColor', 4.4),
    pen('M10 14 L17 7 Q19.5 4.5 21.5 7.5 L19.5 9', METAL, 2.6),
    fill('M2 21 L1 18 L3 19 L2.5 16.5 L4.5 18.5 Z', BRISTLE_LINE, OUTLINE),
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
  // the pasture (STA-033b): a fence with grass in front of a low hill; no red tone
  'action-toPasture': [
    fill('M2 20 Q8 12 14 14 Q19 15 22 12 V20 Z', LEAF),
    line('M3 10 H21 M3 14.5 H21'),
    line('M6 8 V20 M12 8 V20 M18 8 V20', `stroke="${WOOD}"`),
  ],
  // the button "Pasture" of the aisle: the same fence with a horse head over it
  'pasture-open': [
    fill('M2 20 Q8 14 14 16 Q19 17 22 14 V20 Z', LEAF),
    line('M3 16 H21'),
    line('M6 12 V20 M12 12 V20 M18 12 V20', `stroke="${WOOD}"`),
    fill('M9 11 L10.5 5 Q12 2 15 3 L17 5 L18 7 L17 9 L14 8 L12 11 Z', SKIN),
  ],
  // "Bring in": the door of a box with an arrow into it
  'bring-in': [
    fill('M13 20 V8 L18 5 L22 8 V20 Z', WOOD),
    fill('M16.5 20 V12 H19.5 V20 Z', CREAM),
    line('M2 13 H11 M8 9.5 L11.5 13 L8 16.5'),
  ],
  // a horse is waiting for its turn: an hourglass (the symbol and the word tell it, not the colour)
  waiting: [
    line('M7 4 H17 M7 20 H17'),
    fill('M8 4 H16 Q16 11 12 12 Q8 11 8 4 Z', STRAW),
    fill('M12 12 Q16 13 16 20 H8 Q8 13 12 12 Z', GOLD),
  ],
  // on the sign of an empty box: the horse is on the pasture
  away: [
    fill('M2 20 Q8 12 14 14 Q19 15 22 12 V20 Z', LEAF),
    line('M5 9 H19 M5 13 H19'),
    line('M7 7 V20 M17 7 V20', `stroke="${WOOD}"`),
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
  // walking around the horse (STA-031): a curved turn arrow along the front of a ring (dashed behind),
  // not the straight arrows of the aisle
  orbitLeft: [
    line('M20 11 A8 5.5 0 0 1 4 11', 'stroke-dasharray="1.6 2.6"'),
    thick('M20 12 A8 5.5 0 0 0 5.2 14.2'),
    line('M2.6 10.4 L5.2 14.6 L9.8 13.2'),
  ],
  orbitRight: [
    line('M4 11 A8 5.5 0 0 1 20 11', 'stroke-dasharray="1.6 2.6"'),
    thick('M4 12 A8 5.5 0 0 0 18.8 14.2'),
    line('M21.4 10.4 L18.8 14.6 L14.2 13.2'),
  ],
  // getting ready (STA-030): the halter on a head, and a saddle on a blanket with a girth (no red tone)
  halter: [
    HEAD,
    line('M5 18 L7 9 Q9 4 14 4 L17 7 L20 10 L19 13 L15 12 L12 18 Z'),
    pen('M9 6 L16 12', ORANGE, 2.2),
    pen('M14 5 L11 15', ORANGE, 2.2),
    circle(11, 16, 1.7, GOLD),
  ],
  saddle: [
    fill('M3 14 H21 V17 H3 Z', BLUE),
    fill('M5 14 Q5 8 12 8 Q19 8 19 14 Z', LEATHER),
    line('M5 14 Q5 8 12 8 Q19 8 19 14 Z'),
    pen('M12 14 V20', ORANGE, 2),
  ],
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
