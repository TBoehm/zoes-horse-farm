// Pure layout of the stable screen (STA-016a; docs/specs/pferdestall/STA-016a-stall-bildschirm.md).
// From the window size and the view it computes where every button, the name, the need symbols,
// the place of the ?-button, the frame-rate display and the free area for the 3D picture are.
// No DOM, no three.js. All rects are { x, y, width, height } in CSS pixels from the top left.
//
//   stableLayout({ width, height, view, orbit })   `orbit`: the selection has the two turn buttons
//                                                    (orbitLeft, orbitRight; STA-031)
//     view: 'aisle' | 'close' | 'selection' | 'editor' | 'rideChoice' | 'tackUp' | 'leadOut' | 'moveIn' | 'help'
//     → { view, width, height, orientation, bar, back, name, needs, prev, next, help, strip,
//         actions, cells, slot, fps, free, buttons }
//
// `free` is the free area for the picture (what the close shot of the camera fits the horse into,
// with viewWidth/viewHeight of the whole window); the top bar lies above it. The seven buttons of
// the close view stand in a strip at the bottom (rows) or at the right (columns), whichever leaves
// the larger free area; "Ride" is the biggest button (two cells). `selection` (an open selection)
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
  'looks',
  'ride',
]);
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
  for (const cols of [1, 2]) {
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
function topBar(limit, { arrows, wide = false }) {
  const y = MARGIN;
  const back = rect(MARGIN, y, BACK_WIDTH, SMALL);
  const bar = rect(MARGIN, y, limit - MARGIN, BAR_HEIGHT);
  let right = limit;
  let help = null;
  let prev = null;
  let next = null;
  if (arrows) {
    help = rect(right - SMALL, y, SMALL, SMALL);
    next = rect(help.x - GAP - SMALL, y, SMALL, SMALL);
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
 * @param {{ width: number, height: number, view: string, orbit?: boolean }} input `orbit`: an open
 *   selection shows the two buttons that turn the view round the horse (STA-031) at the places of
 *   the arrows of the close view
 */
export function stableLayout({ width, height, view, orbit = false }) {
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
  };
  let out;
  switch (view) {
    case 'aisle': {
      const bar = topBar(width - MARGIN, { arrows: true, wide });
      const top = MARGIN + BAR_HEIGHT + MARGIN;
      out = { ...base, ...bar, free: freeRect(0, top, width, height - top, window) };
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
      const pick = bestStrip(window, ACTION_IDS.length + 1);
      const ids = Array.from({ length: SELECTION_CELLS }, (_, i) => `cell${i}`);
      const cells = placeCells(ids, {
        cols: pick.cols,
        cell: pick.cell,
        origin: { x: pick.strip.x, y: pick.strip.y },
      });
      const bar = topBar(pick.barRight, { arrows: orbit && view === 'selection', wide });
      // the turn buttons take the places of the arrows; the place of the ?-button stays empty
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
