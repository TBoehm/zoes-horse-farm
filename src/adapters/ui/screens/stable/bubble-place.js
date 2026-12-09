// Where the speech bubble of a reaction goes on the screen (STA-018 open point, STA-022b, STA-016a):
// above the head of the horse, never over the head, the mouth or the trough, otherwise at the side.
// Pure geometry in CSS pixels; the screen projects the anchors of the scene and calls these.

/** Distance in px between the bubble and what it points at. */
const GAP = 12;
/** The distance of the screen border the bubble keeps. */
const MARGIN = 4;
/** Share of the mouth-to-neck distance that the head rectangle reaches beyond both points. */
const HEAD_PAD_SHARE = 0.5;
/** Half of the trough rectangle as a share of the mouth-to-neck distance. */
const TROUGH_HALF_SHARE = 0.6;

const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * The rectangle of the head on the screen from the projected mouth and neck points: their bounding
 * box, widened by a share of their distance (the ears and the jaw are not anchors).
 * @param {{ x: number, y: number }} mouth
 * @param {{ x: number, y: number }} neck
 */
export function headRect(mouth, neck) {
  const pad = Math.hypot(mouth.x - neck.x, mouth.y - neck.y) * HEAD_PAD_SHARE;
  const x = Math.min(mouth.x, neck.x) - pad;
  const y = Math.min(mouth.y, neck.y) - pad;
  return {
    x,
    y,
    width: Math.abs(mouth.x - neck.x) + 2 * pad,
    height: Math.abs(mouth.y - neck.y) + 2 * pad,
  };
}

/** The rectangle of the trough around its projected point; `scale` is a length that fits the horse. */
export function troughRect(point, scale) {
  const half = scale * TROUGH_HALF_SHARE;
  return { x: point.x - half, y: point.y - half, width: 2 * half, height: 2 * half };
}

/**
 * The place of the bubble: `{ x, y }` with x the centre and y the bottom edge (the CSS draws the
 * bubble with `translate(-50%, -100%)`). Tries: above the head, left of it, right of it, below it;
 * the first that stays inside `free` and clear of every `avoid` rectangle wins, otherwise the one
 * above the head, pushed into `free`.
 * @param {{
 *   point: { x: number, y: number },
 *   head?: { x: number, y: number, width: number, height: number } | null,
 *   avoid?: { x: number, y: number, width: number, height: number }[],
 *   free: { x: number, y: number, width: number, height: number },
 *   size: { width: number, height: number },
 * }} input
 */
export function bubblePlace({ point, head = null, avoid = [], free, size }) {
  const { width: w, height: h } = size;
  const around = head ?? { x: point.x, y: point.y, width: 0, height: 0 };
  const obstacles = head ? [head, ...avoid] : avoid;
  const clampX = (cx) =>
    Math.min(Math.max(cx, free.x + w / 2 + MARGIN), free.x + free.width - w / 2 - MARGIN);
  const clampBottom = (bottom) =>
    Math.min(Math.max(bottom, free.y + h + MARGIN), free.y + free.height - MARGIN);
  const midY = around.y + around.height / 2 + h / 2;
  const candidates = [
    { x: point.x, y: Math.min(point.y - GAP, around.y - GAP) },
    { x: around.x - GAP - w / 2, y: midY },
    { x: around.x + around.width + GAP + w / 2, y: midY },
    { x: point.x, y: Math.max(point.y, around.y + around.height) + GAP + h },
  ].map((c) => ({ x: clampX(c.x), y: clampBottom(c.y) }));
  const rectOf = (c) => ({ x: c.x - w / 2, y: c.y - h, width: w, height: h });
  return candidates.find((c) => !obstacles.some((o) => overlaps(rectOf(c), o))) ?? candidates[0];
}
