/**
 * Labels that shrink to fit: the layout is sized for common system fonts, but a wider one (e.g. DejaVu
 * Sans on Linux, or a larger font setting) must not cut a word off. The label then gets a smaller
 * font, down to a floor, instead.
 */

/**
 * The largest size from `start` down to `min` (in `step` px) for which `fits(size)` is true, or `min`
 * when none fits. `fits` is asked from the largest size downwards and stops at the first fit, so its
 * last call is always with the returned size (a caller that applies the size inside `fits` keeps it).
 */
export function fittingSize({ start, min, step = 0.5, fits }) {
  if (!(min <= start))
    throw new Error(`fittingSize: min (${min}) must not be above start (${start})`);
  if (!(step > 0)) throw new Error(`fittingSize: step (${step}) must be positive`);
  for (let size = start; size > min; size = Math.round((size - step) * 1000) / 1000) {
    if (fits(size)) return size;
  }
  fits(min);
  return min;
}

/**
 * Shrinks every shown label matching `selector` inside `root` until no word sticks out sideways and
 * it stays inside its `container` (the closest ancestor matching that selector). The floor is
 * `minRatio` of the label's own size from the style sheet.
 */
export function fitLabels(root, selector, { container, minRatio = 0.7 }) {
  for (const label of root.querySelectorAll(selector)) {
    if (label.closest('[hidden]')) continue;
    label.style.fontSize = '';
    const start = parseFloat(getComputedStyle(label).fontSize);
    if (!(start > 0)) continue;
    const box = label.closest(container);
    const fits = (size) => {
      label.style.fontSize = `${size}px`;
      if (label.scrollWidth > label.clientWidth + 1) return false;
      if (!box) return true;
      // the container clips at its padding edge (inside the border)
      const clip = box.getBoundingClientRect().top + box.clientTop + box.clientHeight;
      return label.getBoundingClientRect().bottom <= clip + 1;
    };
    const size = fittingSize({ start, min: Math.round(start * minRatio * 10) / 10, fits });
    if (size === start) label.style.fontSize = '';
  }
}
