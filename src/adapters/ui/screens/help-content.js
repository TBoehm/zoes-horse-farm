// What the controls help shows (rule 56, rule 8, rule 10): plain data, the screen renders it.
// A key is { label } (shown as is) or { labelKey } (a translated text, e.g. the space bar).
// `keys` is a list of alternatives; each alternative is a group of key caps shown side by side.

const key = (label) => ({ label });

export const KEYBOARD_ROWS = [
  { id: 'faster', keys: [[key('W')], [key('↑')]], textKey: 'help.kb.faster' },
  { id: 'slower', keys: [[key('S')], [key('↓')]], textKey: 'help.kb.slower' },
  {
    id: 'steer',
    keys: [
      [key('A'), key('D')],
      [key('←'), key('→')],
    ],
    textKey: 'help.kb.steer',
  },
  { id: 'gallop', keys: [[key('Shift')]], textKey: 'help.kb.gallop' },
  { id: 'jump', keys: [[{ labelKey: 'help.key.space' }]], textKey: 'help.kb.jump' },
  { id: 'camera', keys: [[key('C')]], textKey: 'help.kb.camera' },
  { id: 'pause', keys: [[key('Esc')]], textKey: 'help.kb.pause' },
];

// Glyphs look like the touch controls of the ride: the joystick, "Canter", "Jump", and the small
// camera and pause buttons. `symbol` is a decorative character, `labelKey` the button's label,
// `nameKey` the text a screen reader gets for a symbol that has no label.
export const TOUCH_ROWS = [
  {
    id: 'speed',
    glyphs: [{ kind: 'stick', symbol: '↕', nameKey: 'help.joystick' }],
    textKey: 'help.touch.speed',
  },
  {
    id: 'steer',
    glyphs: [{ kind: 'stick', symbol: '↔', nameKey: 'help.joystick' }],
    textKey: 'help.touch.steer',
  },
  {
    id: 'gallop',
    glyphs: [{ kind: 'gallop', labelKey: 'ride.touch.gallop' }],
    textKey: 'help.touch.gallop',
  },
  {
    id: 'jump',
    glyphs: [{ kind: 'jump', labelKey: 'ride.touch.jump' }],
    textKey: 'help.touch.jump',
  },
  {
    id: 'cameraPause',
    glyphs: [
      { kind: 'small', symbol: '🎥' },
      { kind: 'small', symbol: '❚❚' },
    ],
    textKey: 'help.touch.cameraPause',
  },
];

// The section "Stable" (stable rule 37): one row per topic with the symbols of the stable buttons
// (`icons`, ids of stable-icons.js) and, on the keyboard, key caps in the same form as above.
const STABLE_ICONS = {
  boxes: ['prev', 'next'],
  open: ['action-box'],
  items: ['hay', 'curry'],
  orbit: ['orbitLeft', 'orbitRight'],
  pet: ['action-pet'],
  ride: ['action-ride'],
  tackUp: ['halter', 'saddle'],
  feedStand: ['feedStand'],
  pasture: ['action-toPasture', 'pasture-open'],
  bringIn: ['bring-in'],
  rolling: ['pasture-open'],
};

export const STABLE_KEYBOARD_ROWS = [
  {
    id: 'boxes',
    icons: STABLE_ICONS.boxes,
    keys: [[key('←'), key('→')]],
    textKey: 'help.stable.kb.boxes',
  },
  { id: 'open', icons: STABLE_ICONS.open, keys: [[key('Enter')]], textKey: 'help.stable.kb.open' },
  { id: 'items', icons: STABLE_ICONS.items, textKey: 'help.stable.kb.items' },
  {
    id: 'orbit',
    icons: STABLE_ICONS.orbit,
    keys: [[key('←'), key('→')]],
    textKey: 'help.stable.kb.orbit',
  },
  { id: 'pet', icons: STABLE_ICONS.pet, textKey: 'help.stable.kb.pet' },
  { id: 'ride', icons: STABLE_ICONS.ride, textKey: 'help.stable.ride' },
  { id: 'tackUp', icons: STABLE_ICONS.tackUp, textKey: 'help.stable.kb.tackUp' },
  { id: 'feedStand', icons: STABLE_ICONS.feedStand, textKey: 'help.stable.kb.feedStand' },
  { id: 'pasture', icons: STABLE_ICONS.pasture, textKey: 'help.stable.kb.pasture' },
  { id: 'bringIn', icons: STABLE_ICONS.bringIn, textKey: 'help.stable.kb.bringIn' },
  { id: 'rolling', icons: STABLE_ICONS.rolling, textKey: 'help.stable.kb.rolling' },
];

export const STABLE_TOUCH_ROWS = [
  { id: 'boxes', icons: STABLE_ICONS.boxes, textKey: 'help.stable.touch.boxes' },
  { id: 'open', icons: STABLE_ICONS.open, textKey: 'help.stable.touch.open' },
  { id: 'items', icons: STABLE_ICONS.items, textKey: 'help.stable.touch.items' },
  { id: 'orbit', icons: STABLE_ICONS.orbit, textKey: 'help.stable.touch.orbit' },
  { id: 'pet', icons: STABLE_ICONS.pet, textKey: 'help.stable.touch.pet' },
  { id: 'ride', icons: STABLE_ICONS.ride, textKey: 'help.stable.ride' },
  { id: 'tackUp', icons: STABLE_ICONS.tackUp, textKey: 'help.stable.touch.tackUp' },
  { id: 'feedStand', icons: STABLE_ICONS.feedStand, textKey: 'help.stable.touch.feedStand' },
  { id: 'pasture', icons: STABLE_ICONS.pasture, textKey: 'help.stable.touch.pasture' },
  { id: 'bringIn', icons: STABLE_ICONS.bringIn, textKey: 'help.stable.touch.bringIn' },
  { id: 'rolling', icons: STABLE_ICONS.rolling, textKey: 'help.stable.touch.rolling' },
];

export const HELP_MODES = ['keyboard', 'touch'];

/** The mode shown first: the one that matches the current input (rule 56). */
export const defaultHelpMode = (touch) => (touch ? 'touch' : 'keyboard');

export const rowsFor = (mode, section = 'ride') => {
  const touch = mode === 'touch';
  if (section === 'stable') return touch ? STABLE_TOUCH_ROWS : STABLE_KEYBOARD_ROWS;
  return touch ? TOUCH_ROWS : KEYBOARD_ROWS;
};
