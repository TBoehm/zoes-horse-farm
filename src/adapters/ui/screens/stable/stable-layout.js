// Pure layout of the stable screen (STA-016a; docs/specs/pferdestall/STA-016a-stall-bildschirm.md).
// From the window size and the view it computes where every button, the name, the need symbols,
// the place of the ?-button, the frame-rate display and the free area for the 3D picture are.
// No DOM, no three.js. All rects are { x, y, width, height } in CSS pixels from the top left.
//
//   stableLayout({ width, height, view, orbit, outside })   `orbit`: the selection has the two turn buttons
//                                                    (orbitLeft, orbitRight; STA-031); `outside`: the horse of the
//                                                    box in front is on the pasture (STA-033b: the aisle shows "bring in")
//     view: 'aisle' | 'close' | 'selection' | 'editor' | 'rideChoice' | 'tackUp' | 'leadOut' | 'moveIn' | 'help' | 'pasture'
//     → { view, width, height, orientation, bar, back, name, needs, prev, next, help, strip,
//         actions, cells, slot, fps, free, buttons, pastureOpen, bringIn }
//
// `free` is the free area for the picture (what the close shot of the camera fits the horse into,
// with viewWidth/viewHeight of the whole window); the top bar lies above it. The seven buttons of
// the close view stand in a strip at the bottom (rows) or at the right (columns), whichever leaves
// the larger free area; "Ride" is the biggest button (two cells). In the aisle "Pasture" (`pastureOpen`, 44 px
// high) stands left of the arrows and, in front of the empty box of a horse that is outside, "Bring in"
// (`bringIn`, a cell high) at the bottom. The view `pasture` (STA-033b) has "back" and the "?" button at
// the top and the name buttons of the horses outside in `cells` (at most PASTURE_CELLS, one or two rows
// at the bottom, `strip` is their rect and the place of the hint), the whole window above is free. `selection` (an open selection)
// is only computed: six cells in the same strip, no arrows and no ?-button.

export const BUTTON = 64; // the seven buttons and the cells of a selection (smallest size)
export const BUTTON_LARGE = 80; // the same on a tablet or larger (window large enough, see LARGE_SHORT)
// From a window with its shorter side at least LARGE_SHORT and its longer side at least LARGE_LONG
// the large cells apply (stable.css too). A landscape iPad in a browser with its bars shows about
// 670 to 700 px of height, so the limit is on the shorter side.
export const LARGE_SHORT = 650;
export const LARGE_LONG = 900;
export const SMALL = 44; // back, arrows, place of the ?-button
export const GAP = 8;
export const MARGIN = 8;
export const BAR_HEIGHT = 44;
export const ACTION_IDS = Object.freeze([
  'feed',
  'groom',
  'pet',
  'box',
  'afterRide',
  'toPasture',
  'looks',
  'ride',
]);
export const PASTURE_CELLS = 8; // the name buttons of the pasture view: one per box
const PASTURE_BUTTON_WIDTH = 100; // "Pasture" in the aisle (shrinks to what the bar leaves, never below SMALL)
const BRING_IN_WIDTH = 160; // "Bring in" in front of the empty box
export const SELECTION_CELLS = 6;
export const TACK_CELLS = 2; // halter and saddle (STA-030)
const BACK_WIDTH = 112; // icon and label "Zurück" / "Back"
const FPS_SIZE = Object.freeze({ width: 176, height: 22 });
const EDITOR_PANEL = Object.freeze({ share: 0.4, min: 240, max: 420 });
const TEXT_SLOT = Object.freeze({ width: 480, height: 88 });

const NEEDS_HEIGHT = 22; // the row of need symbols in the bar (28 on a wide window: bigger symbols)
const NEEDS_HEIGHT_WIDE = 28;
const WIDE_WINDOW = 800; // from this width the need symbols are 26 px (stable.css, same limit)

const rect = (x, y, width, height) => ({ x, y, width, height });

/** The side of the seven buttons and of the selection cells: larger on a tablet, same limits as CSS. */
export const cellSize = ({ width, height }) =>
  Math.min(width, height) >= LARGE_SHORT && Math.max(width, height) >= LARGE_LONG
    ? BUTTON_LARGE
    : BUTTON;
const freeRect = (x, y, width, height, window) => ({
  x,
  y,
  width: Math.max(0, width),
  height: Math.max(0, height),
  viewWidth: window.width,
  viewHeight: window.height,
});

/** Do two rects share area? Touching edges do not count. */
export function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** The distance between two rects (0 when they touch or overlap). */
export function distance(a, b) {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)));
  return Math.hypot(dx, dy);
}

// --- the strip of cells ------------------------------------------------------------------------

/** Size of a grid of cols x rows cells. */
const gridSize = (cols, rows, cell) =>
  rect(0, 0, cols * cell + (cols - 1) * GAP, rows * cell + (rows - 1) * GAP);

/**
 * The cell rects of `ids` in a grid (row by row, left to right); the item `double` takes two cells
 * in a row (two rows in a single column). `origin` is the top left of the grid.
 */
function placeCells(ids, { cols, origin, cell, double = null }) {
  const out = {};
  let col = 0;
  let row = 0;
  const at = (c, r, w, h) =>
    rect(
      origin.x + c * (cell + GAP),
      origin.y + r * (cell + GAP),
      w * cell + (w - 1) * GAP,
      h * cell + (h - 1) * GAP,
    );
  for (const id of ids) {
    const wide = id === double;
    const across = wide && cols >= 2;
    const span = wide ? 2 : 1;
    if (across && col + 2 > cols) {
      col = 0;
      row += 1;
    }
    out[id] = at(col, row, across ? 2 : 1, wide && !across ? 2 : 1);
    if (cols === 1) row += span;
    else {
      col += across ? 2 : 1;
      if (col >= cols) {
        col = 0;
        row += 1;
      }
    }
  }
  return out;
}

/** How many rows a list of `cells` cells needs in `cols` columns. */
const rowsFor = (cells, cols) => Math.ceil(cells / cols);

/**
 * The strip candidates for `cells` cells: one or two rows at the bottom, one or two columns at the
 * right. Each gives its strip rect, the free rect and the cols (grid) of its cells.
 */
function candidates(window, cells) {
  const out = [];
  const cell = cellSize(window);
  const topY = MARGIN + BAR_HEIGHT + MARGIN;
  for (const rows of [1, 2]) {
    const cols = rowsFor(cells, rows);
    const size = gridSize(cols, rows, cell);
    if (size.width > window.width - 2 * MARGIN) continue;
    const y = window.height - MARGIN - size.height;
    out.push({
      orientation: 'rows',
      cell,
      cols,
      strip: rect(Math.round((window.width - size.width) / 2), y, size.width, size.height),
      free: freeRect(0, topY, window.width, y - GAP - topY, window),
      barRight: window.width - MARGIN,
    });
  }
  // three columns only help a window that is too short for two (nine cells of the close view, a phone)
  for (const cols of [1, 2, 3]) {
    const rows = rowsFor(cells, cols);
    const size = gridSize(cols, rows, cell);
    if (size.height > window.height - 2 * MARGIN) continue;
    const x = window.width - MARGIN - size.width;
    out.push({
      orientation: 'columns',
      cell,
      cols,
      strip: rect(x, Math.round((window.height - size.height) / 2), size.width, size.height),
      free: freeRect(0, topY, x - MARGIN, window.height - topY, window),
      barRight: x - GAP - MARGIN,
    });
  }
  return out;
}

/** The score of a free area: how large a 3:2 picture fits in (the larger the better). */
const fit = (free) => Math.min(free.width / 1.5, free.height);

function bestStrip(window, cells) {
  const list = candidates(window, cells);
  if (list.length === 0)
    throw new Error(`No room for ${cells} buttons in ${window.width}x${window.height}`);
  return list.reduce((best, c) => (fit(c.free) > fit(best.free) ? c : best));
}

// --- the top bar ---------------------------------------------------------------------------------

/**
 * Back on the left, the arrows and the place of the ?-button on the right (not in a selection),
 * name above need symbols in between. `limit` is the right end of the bar.
 */
function topBar(limit, { arrows, wide = false, helpOnly = false, withHelp = true }) {
  const y = MARGIN;
  const back = rect(MARGIN, y, BACK_WIDTH, SMALL);
  const bar = rect(MARGIN, y, limit - MARGIN, BAR_HEIGHT);
  let right = limit;
  let help = null;
  let prev = null;
  let next = null;
  if (helpOnly) {
    help = rect(right - SMALL, y, SMALL, SMALL);
    right = help.x - GAP;
  }
  if (arrows) {
    // a selection has no "?" button: its turn buttons stand at the right end of the bar (STA-033b: the bar is
    // narrower where the strip has three columns)
    if (withHelp) help = rect(right - SMALL, y, SMALL, SMALL);
    next = rect(help ? help.x - GAP - SMALL : right - SMALL, y, SMALL, SMALL);
    prev = rect(next.x - GAP - SMALL, y, SMALL, SMALL);
    right = prev.x - GAP;
  }
  const left = back.x + back.width + GAP;
  const nameWidth = Math.max(0, right - left);
  const name = rect(left, y, nameWidth, 22);
  const needs = rect(left, y + 22, nameWidth, wide ? NEEDS_HEIGHT_WIDE : NEEDS_HEIGHT);
  return { bar, back, prev, next, help, name, needs };
}

/**
 * The place of the two choice buttons after "Ride" (STA-021): the largest part of the strip that
 * keeps a gap to the old "Ride" button of the close view, so that a second tap on the same spot
 * cannot start a mode by mistake. The part is a rect at the top, bottom, left or right of "Ride".
 */
function rideChoiceSlot(pick) {
  const { strip } = pick;
  const ride = placeCells(ACTION_IDS, {
    cols: pick.cols,
    cell: pick.cell,
    origin: { x: strip.x, y: strip.y },
    double: 'ride',
  }).ride;
  const right = (r) => r.x + r.width;
  const bottom = (r) => r.y + r.height;
  const parts = [
    rect(strip.x, strip.y, strip.width, ride.y - GAP - strip.y),
    rect(strip.x, bottom(ride) + GAP, strip.width, bottom(strip) - bottom(ride) - GAP),
    rect(strip.x, strip.y, ride.x - GAP - strip.x, strip.height),
    rect(right(ride) + GAP, strip.y, right(strip) - right(ride) - GAP, strip.height),
  ].filter((r) => r.width >= pick.cell && r.height >= pick.cell);
  if (parts.length === 0) throw new Error('No room for the ride choice next to "Ride"');
  return parts.reduce((best, r) => (r.width * r.height > best.width * best.height ? r : best));
}

const fpsRect = (free) =>
  rect(
    free.x + MARGIN,
    free.y + free.height - MARGIN - FPS_SIZE.height,
    FPS_SIZE.width,
    FPS_SIZE.height,
  );

function buttonList(parts) {
  const list = [];
  if (parts.back) list.push({ id: 'back', rect: parts.back });
  if (parts.pastureOpen) list.push({ id: 'pastureOpen', rect: parts.pastureOpen });
  if (parts.bringIn) list.push({ id: 'bringIn', rect: parts.bringIn });
  if (parts.prev) list.push({ id: 'prev', rect: parts.prev });
  if (parts.next) list.push({ id: 'next', rect: parts.next });
  if (parts.orbitLeft) list.push({ id: 'orbitLeft', rect: parts.orbitLeft });
  if (parts.orbitRight) list.push({ id: 'orbitRight', rect: parts.orbitRight });
  if (parts.actions) {
    for (const id of ACTION_IDS) list.push({ id, rect: parts.actions[id] });
  }
  return list;
}

/**
 * The view of the pasture (STA-033b): the cells of the name buttons in one row when they fit with a
 * gap of GAP (or 4 px), else in two rows of four, at the bottom centre; the whole window above is free.
 */
function pastureLayout(window, wide) {
  const cell = cellSize(window);
  const room = window.width - 2 * MARGIN;
  const gap = [GAP, 4].find((g) => PASTURE_CELLS * cell + (PASTURE_CELLS - 1) * g <= room) ?? null;
  const rows = gap === null ? 2 : 1;
  const cols = Math.ceil(PASTURE_CELLS / rows);
  const between = gap ?? GAP;
  const stripWidth = cols * cell + (cols - 1) * between;
  const stripHeight = rows * cell + (rows - 1) * between;
  if (stripWidth > room) {
    throw new Error(`No room for ${PASTURE_CELLS} horses in ${window.width}x${window.height}`);
  }
  const x0 = Math.round((window.width - stripWidth) / 2);
  const y0 = window.height - MARGIN - stripHeight;
  const cells = Array.from({ length: PASTURE_CELLS }, (_, i) =>
    rect(
      x0 + (i % cols) * (cell + between),
      y0 + Math.floor(i / cols) * (cell + between),
      cell,
      cell,
    ),
  );
  const top = MARGIN + BAR_HEIGHT + MARGIN;
  const bar = topBar(window.width - MARGIN, { arrows: false, helpOnly: true, wide });
  return {
    ...bar,
    orientation: 'rows',
    strip: rect(x0, y0, stripWidth, stripHeight),
    cells,
    free: freeRect(0, top, window.width, y0 - GAP - top, window),
  };
}

/**
 * @param {{ width: number, height: number, view: string, orbit?: boolean }} input `orbit`: an open
 *   selection shows the two buttons that turn the view round the horse (STA-031) at the places of
 *   the arrows of the close view
 */
export function stableLayout({ width, height, view, orbit = false, outside = false }) {
  const window = { width, height };
  const wide = width >= WIDE_WINDOW;
  const base = {
    view,
    width,
    height,
    orientation: null,
    bar: null,
    back: null,
    name: null,
    needs: null,
    prev: null,
    next: null,
    orbitLeft: null,
    orbitRight: null,
    help: null,
    strip: null,
    actions: null,
    cells: [],
    slot: null,
    pastureOpen: null,
    bringIn: null,
  };
  let out;
  switch (view) {
    case 'aisle': {
      const bar = topBar(width - MARGIN, { arrows: true, wide });
      const top = MARGIN + BAR_HEIGHT + MARGIN;
      // "Pasture" left of the arrows, as wide as the bar leaves room for
      const room = bar.prev.x - GAP - (bar.back.x + bar.back.width + GAP);
      const pastureWidth = Math.max(SMALL, Math.min(PASTURE_BUTTON_WIDTH, room));
      const pastureOpen = rect(bar.prev.x - GAP - pastureWidth, MARGIN, pastureWidth, SMALL);
      const cell = cellSize(window);
      const bringWidth = Math.min(BRING_IN_WIDTH, width - 2 * MARGIN);
      const bringIn = outside
        ? rect(Math.round((width - bringWidth) / 2), height - MARGIN - cell, bringWidth, cell)
        : null;
      out = {
        ...base,
        ...bar,
        pastureOpen,
        bringIn,
        free: freeRect(0, top, width, height - top, window),
      };
      break;
    }
    case 'pasture': {
      out = { ...base, ...pastureLayout(window, wide) };
      break;
    }
    case 'close': {
      const pick = bestStrip(window, ACTION_IDS.length + 1);
      const actions = placeCells(ACTION_IDS, {
        cols: pick.cols,
        cell: pick.cell,
        origin: { x: pick.strip.x, y: pick.strip.y },
        double: 'ride',
      });
      out = {
        ...base,
        ...topBar(pick.barRight, { arrows: true, wide }),
        orientation: pick.orientation,
        strip: pick.strip,
        actions,
        free: pick.free,
      };
      break;
    }
    case 'selection':
    case 'rideChoice': {
      const closePick = bestStrip(window, ACTION_IDS.length + 1);
      // the strip of the selection is the strip of the close view, so the camera does not move when it opens.
      // Only where the close view needs three columns (a phone, STA-033b), the selection keeps the strip of
      // seven buttons: its six cells do not need the third column and the horse keeps its room (orbit camera)
      const pick =
        view === 'selection' && closePick.cols === 3
          ? bestStrip(window, ACTION_IDS.length)
          : closePick;
      const ids = Array.from({ length: SELECTION_CELLS }, (_, i) => `cell${i}`);
      const cells = placeCells(ids, {
        cols: pick.cols,
        cell: pick.cell,
        origin: { x: pick.strip.x, y: pick.strip.y },
      });
      const bar = topBar(pick.barRight, {
        arrows: orbit && view === 'selection',
        withHelp: false,
        wide,
      });
      // the turn buttons stand where the arrows are, at the right end of the bar (no ?-button here)
      const turn = bar.prev ? { orbitLeft: bar.prev, orbitRight: bar.next } : {};
      out = {
        ...base,
        ...bar,
        prev: null,
        next: null,
        help: null,
        ...turn,
        orientation: pick.orientation,
        strip: view === 'rideChoice' ? rideChoiceSlot(pick) : pick.strip,
        cells: view === 'selection' ? ids.map((id) => cells[id]) : [],
        slot: view === 'rideChoice' ? rideChoiceSlot(pick) : null,
        free: pick.free,
      };
      break;
    }
    case 'tackUp':
    case 'leadOut': {
      // halter and saddle (two cells) or "Next" (one cell): the smallest strip, so that the whole horse is free
      const pick = bestStrip(window, view === 'tackUp' ? TACK_CELLS : 1);
      out = {
        ...base,
        ...topBar(pick.barRight, { arrows: false, wide }),
        orientation: pick.orientation,
        strip: pick.strip,
        free: pick.free,
      };
      break;
    }
    case 'editor': {
      const panelWidth = Math.min(
        EDITOR_PANEL.max,
        Math.max(EDITOR_PANEL.min, Math.round(width * EDITOR_PANEL.share)),
      );
      const panel = rect(
        MARGIN,
        MARGIN,
        Math.min(panelWidth, width - 2 * MARGIN),
        height - 2 * MARGIN,
      );
      const left = panel.x + panel.width + MARGIN;
      out = {
        ...base,
        slot: panel,
        free: freeRect(left, 0, width - left - MARGIN, height, window),
      };
      break;
    }
    case 'moveIn': {
      const slotWidth = Math.min(TEXT_SLOT.width, width - 2 * MARGIN);
      out = {
        ...base,
        slot: rect(
          Math.round((width - slotWidth) / 2),
          height - MARGIN - TEXT_SLOT.height,
          slotWidth,
          TEXT_SLOT.height,
        ),
        free: freeRect(0, 0, width, height, window),
      };
      break;
    }
    case 'help':
      out = {
        ...base,
        slot: rect(0, 0, width, height),
        free: freeRect(0, 0, width, height, window),
      };
      break;
    default:
      throw new Error(`Unknown stable view "${String(view)}"`);
  }
  out.fps = fpsRect(out.free);
  out.buttons = buttonList(out);
  return out;
}
