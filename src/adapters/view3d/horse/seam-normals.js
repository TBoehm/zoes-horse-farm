// Shading of the junction of two overlapping skinned parts (thigh and torso): the target
// vertices close to the other surface take over its normal, so that the line where the parts
// cut through each other does not show up as a seam in the shading.
import { smoothstep } from './math.js';

/**
 * Turns the normals of `targets` (vertex ids) towards the normal of the nearest vertex of
 * `anchors`: fully within `near`, not at all beyond `far`, smoothly in between; the optional
 * `fade(vertexId)` (0..1) scales the effect per vertex.
 * Mutates `normals` (flat xyz array); `positions` is flat xyz as well.
 */
export function blendSeamNormals(
  positions,
  normals,
  targets,
  anchors,
  { near, far, fade = () => 1 },
) {
  const p = positions;
  const n = normals;
  const out = [];
  for (const t of targets) {
    let best = Infinity;
    let hit = -1;
    for (const a of anchors) {
      const d =
        (p[a * 3] - p[t * 3]) ** 2 +
        (p[a * 3 + 1] - p[t * 3 + 1]) ** 2 +
        (p[a * 3 + 2] - p[t * 3 + 2]) ** 2;
      if (d < best) {
        best = d;
        hit = a;
      }
    }
    if (hit < 0) continue;
    const w = (1 - smoothstep(near, far, Math.sqrt(best))) * fade(t);
    if (w <= 0) continue;
    const x = n[t * 3] + (n[hit * 3] - n[t * 3]) * w;
    const y = n[t * 3 + 1] + (n[hit * 3 + 1] - n[t * 3 + 1]) * w;
    const z = n[t * 3 + 2] + (n[hit * 3 + 2] - n[t * 3 + 2]) * w;
    const l = Math.hypot(x, y, z) || 1;
    out.push([t, x / l, y / l, z / l]);
  }
  // apply after the loop so that all targets read the original normals
  for (const [t, x, y, z] of out) {
    n[t * 3] = x;
    n[t * 3 + 1] = y;
    n[t * 3 + 2] = z;
  }
}
